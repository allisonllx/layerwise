// One token of work costs 1 ms in a shared call with a fixed 4 ms overhead.
// The trace is a scheduling experiment. No measurements or random arrivals.
export const overhead = 4;
export const blockSize = 4;
export type Job = { arrival: number; prompt: number; output: number };
export type Policy = {
  width: number;
  blocks: number;
  admission: 'Static' | 'FIFO' | 'Backfill';
  prefill: 'Whole' | 'Chunked';
  budget: number;
};
export type Work = {
  id: number;
  prompt: number;
  decode: boolean;
  emit: boolean;
};
export type Hold = {
  id: number;
  reason: 'batch' | 'slots' | 'memory' | 'order';
};
export type Call = {
  start: number;
  end: number;
  work: Work[];
  waiting: Hold[];
  reserved: number;
  positions: number;
  released: number[];
};
export function blocksFor(job: Job) {
  // Prefill samples token 1. The final sample is never a subsequent input.
  return Math.ceil((job.prompt + job.output - 1) / blockSize);
}
// Both clocks schedule from a snapshot. The allocator can retry this plan
// before committing any work if the next call would exceed capacity.
export function planCall(
  active: { id: number; read: number; prompt: number }[],
  policy: Pick<Policy, 'width' | 'budget' | 'prefill'>,
) {
  // Whole prompts run alone. Chunking serves decoders in admission order
  // first, then spends the remaining input-token budget on prompts.
  const { width, prefill, budget } = policy;
  const whole = prefill === 'Whole' && active.some((r) => r.read < r.prompt);
  let left = whole ? Infinity : prefill === 'Chunked' ? budget : width;
  const work: Work[] = active.map(({ id }) => ({
    id,
    prompt: 0,
    decode: false,
    emit: false,
  }));
  if (!whole)
    for (const [i, item] of work.entries()) {
      const row = active[i];
      if (row.read === row.prompt && left > 0) {
        item.decode = true;
        item.emit = true;
        left--;
      }
    }
  for (const [i, item] of work.entries()) {
    const row = active[i];
    if (!left || row.read === row.prompt) continue;
    item.prompt = Math.min(row.prompt - row.read, left);

    item.emit = row.read + item.prompt === row.prompt;
    left -= item.prompt;
    if (whole) break;
  }
  return work;
}

export function simulate(jobs: Job[], policy: Policy) {
  const { width, blocks, admission, budget } = policy;
  const inRange = (n: number, min: number, max: number) =>
    Number.isInteger(n) && n >= min && n <= max;
  if (
    !inRange(jobs.length, 1, 8) ||
    !inRange(width, 1, 8) ||
    !inRange(blocks, 1, 64) ||
    !inRange(budget, 1, 64) ||
    jobs.some(
      (j) =>
        !inRange(j.arrival, 0, 500) ||
        !inRange(j.prompt, 1, 64) ||
        !inRange(j.output, 1, 32) ||
        blocksFor(j) > blocks,
    )
  )
    throw new RangeError('Check request sizes and server limits');
  const rows = jobs.map((job, id) => ({
    ...job,
    id,
    blocks: blocksFor(job),
    admitted: -1,
    read: 0,
    times: [] as number[],
  }));
  const pending = [...rows].sort((a, b) => a.arrival - b.arrival);
  let active: typeof rows = [];
  const calls: Call[] = [];
  let now = pending[0].arrival;
  let peak = 0;
  while (pending.length || active.length) {
    if (!active.length) now = Math.max(now, pending[0].arrival);
    let reserved = active.reduce((sum, r) => sum + r.blocks, 0);
    const closed = admission === 'Static' && active.length > 0;
    const waiting: Hold[] = [];
    for (let i = 0; i < pending.length && pending[i].arrival <= now;) {
      const job = pending[i];
      const reason = closed
        ? 'batch'
        : active.length === width
          ? 'slots'
          : waiting.length && admission !== 'Backfill'
            ? 'order'
            : reserved + job.blocks > blocks
              ? 'memory'
              : null;
      if (reason) {
        waiting.push({ id: job.id, reason });
        i++;
      } else {
        job.admitted = now;
        active.push(...pending.splice(i, 1));
        reserved += job.blocks;
      }
    }
    peak = Math.max(peak, reserved);
    const work = planCall(active, policy);
    for (const w of work) rows[w.id].read += w.prompt;
    const end =
      now +
      overhead +
      work.reduce((s, w) => s + w.prompt + Number(w.decode), 0);
    for (const w of work) if (w.emit) rows[w.id].times.push(end);
    const released = active
      .filter((r) => r.times.length === r.output)
      .map((r) => r.id);
    // Live KV immediately after computation, before returning finished blocks.
    const positions = active.reduce(
      (s, r) => s + r.read + Math.max(0, r.times.length - 1),
      0,
    );
    calls.push({
      start: now,
      end,
      work,
      waiting,
      reserved,
      positions,
      released,
    });
    active = active.filter((r) => !released.includes(r.id));
    now = end;
  }
  const requests = rows.map((r) => {
    const gaps = r.times.slice(1).map((time, i) => time - r.times[i]);
    return {
      ...r,
      queue: r.admitted - r.arrival,
      ttft: r.times[0] - r.arrival,
      finish: r.times[r.times.length - 1],
      gaps,
    };
  });
  const gaps = requests.flatMap((r) => r.gaps);
  const duration = now - calls[0].start;
  const tokens = rows.reduce((s, r) => s + r.times.length, 0);
  return {
    calls,
    requests,
    peak,
    tokens,
    duration,
    idle: duration - calls.reduce((sum, c) => sum + c.end - c.start, 0),
    promptTokens: rows.reduce((sum, r) => sum + r.read, 0),
    rate: (1000 * tokens) / duration,
    worstStart: Math.max(...requests.map((r) => r.ttft)),
    worstGap: gaps.length ? Math.max(...gaps) : null,
  };
}
export type Run = ReturnType<typeof simulate>;
export type RequestTrace = Run['requests'][number];

// Inspect the exact interval preceding a sample, including calls that
// started before arrival. Queue time ends on admission, even if service waits.
export function explain(run: Run, id: number, token: number) {
  const row = run.requests[id];
  const start = token ? row.times[token - 1] : row.arrival;
  const end = row.times[token];
  const queue = token ? 0 : row.queue;
  const calls = run.calls.filter(
    (c) => c.start >= start + queue && c.end <= end,
  );
  const work = calls.flatMap((c) => c.work);
  const prompt = work.reduce((n, w) => n + w.prompt, 0);
  const decode = work.filter((w) => w.decode).length;
  return {
    start,
    end,
    firstCall: run.calls.findIndex((c) => c.end > start),
    finalCall: run.calls.indexOf(calls[calls.length - 1]),
    queue,
    overhead: overhead * calls.length,
    prompt,
    decode,
    calls,
  };
}
