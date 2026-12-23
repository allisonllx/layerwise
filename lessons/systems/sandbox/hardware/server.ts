import { planCall, type Job, type Policy } from '../model.ts';
import { cost, layout, pageSize, MiB, type Device } from './roofline.ts';

export type Settings = Device &
  Pick<Policy, 'width' | 'admission' | 'prefill' | 'budget'> & {
    pool: number; // MiB after loading the model
    allocation: 'Reserve' | 'Grow';
    reuse: boolean;
  };
export type Load = {
  seed: number;
  count: number;
  rate: number;
  arrivals: 'Together' | 'Steady' | 'Random';
  prompt: number;
  output: number;
  varied: boolean;
  shared: number;
};

export function generate(load: Load): Job[] {
  if (
    !Number.isInteger(load.count) ||
    load.count < 1 ||
    load.count > 128 ||
    !Number.isFinite(load.rate) ||
    load.rate <= 0 ||
    ![load.prompt, load.output].every(
      (n) => Number.isSafeInteger(n) && n > 0,
    ) ||
    !Number.isSafeInteger(load.seed)
  )
    throw new RangeError('Invalid load');
  let state = load.seed >>> 0;
  function random() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return (state + 0.5) / 2 ** 32;
  }
  let now = 0;
  return Array.from({ length: load.count }, (_, id) => {
    // Consume three draws even for constant lengths and regular arrivals.
    // Changing just the arrival process preserves each request's sizes.
    const u = random();
    const lengths = [load.prompt, load.output].map((max) => {
      const x = random();
      return load.varied
        ? Math.ceil(max / 2) + Math.floor(x * (Math.floor(max / 2) + 1))
        : max;
    });
    if (id)
      now +=
        (1000 / load.rate) *
        (load.arrivals === 'Together'
          ? 0
          : load.arrivals === 'Steady'
            ? 1
            : -Math.log(u));
    return { arrival: now, prompt: lengths[0], output: lengths[1] };
  });
}

export const pages = (tokens: number) => Math.ceil(tokens / pageSize);
export function capacity(s: Settings) {
  return Math.floor((s.pool * MiB) / (pageSize * layout(s).kvBytes));
}
export function minimumPool(jobs: Job[], s: Settings) {
  return Math.ceil(
    (Math.max(...jobs.map((j) => pages(j.prompt + j.output - 1))) *
      pageSize *
      layout(s).kvBytes) /
      MiB,
  );
}
function init(j: Job, id: number) {
  return {
    ...j,
    id,
    cursor: 0,
    target: j.prompt,
    shared: false,
    times: [] as number[],
    admitted: -1,
    preemptions: 0,
    highWater: 0,
  };
}
type Row = ReturnType<typeof init>;
type Batch = {
  start: number;
  end: number;
  prompt: number;
  decode: number;
  recovered: number;
  inputs: {
    id: number;
    context: number;
    tokens: number;
    decode: boolean;
    emit: boolean;
  }[];
  evicted: number[];
  finished: number[];
  waiting: number;
  prefixRefs: number;
  cached: boolean;
  used: number;
  live: number;
  freeTail: number;
  blocked: boolean;
  hit: number;
  drop: boolean;
};

export function serve(jobs: Job[], s: Settings, common: number) {
  const limit = capacity(s);
  if (
    !jobs.length ||
    jobs.length > 128 ||
    ![s.width, s.budget, limit].every(
      (v) => Number.isSafeInteger(v) && v >= 1,
    ) ||
    !Number.isSafeInteger(common) ||
    common < 0 ||
    common % pageSize ||
    jobs.some(
      (j) =>
        !Number.isInteger(j.prompt) ||
        j.prompt <= common ||
        !Number.isInteger(j.output) ||
        j.output < 1 ||
        !Number.isFinite(j.arrival) ||
        j.arrival < 0 ||
        pages(j.prompt + j.output - 1) > limit,
    )
  ) {
    throw new RangeError(
      'Every request must fit by itself with at least one uncached prompt token.',
    );
  }
  const prefix = s.reuse ? common : 0;
  const rows = jobs.map(init);
  const queue = [...rows].sort((a, b) => a.arrival - b.arrival);
  let live: Row[] = [];
  let warm = false;
  let now = queue[0].arrival;
  const calls: Batch[] = [];
  let idle = 0;
  function plan(batch: Row[]) {
    const work = planCall(
      batch.map((r) => ({
        id: r.id,
        prompt: r.target,
        read: Math.min(r.cursor, r.target),
      })),
      s,
    );
    // One canonical, full shared prefix. Concurrent misses own private copies.
    const references = batch.filter((r) => r.shared).length;
    let required = references ? pages(prefix) : 0;
    const inputs = [];
    let tail = 0;
    for (const w of work) {
      const r = rows[w.id];
      const n = w.prompt + Number(w.decode);
      const next = r.cursor + n;
      const allocation =
        s.allocation === 'Grow' ? next : r.prompt + r.output - 1;
      required += pages(allocation) - (r.shared ? pages(prefix) : 0);
      tail += pages(next) * pageSize - next;
      if (n)
        inputs.push({
          id: r.id,
          context: r.cursor,
          tokens: n,
          decode: w.decode,
          emit: w.emit,
        });
    }
    return { required, inputs, tail, references };
  }
  while (live.length || queue.length) {
    if (!live.length && queue[0].arrival > now) {
      idle += queue[0].arrival - now;
      now = queue[0].arrival;
    }
    const closed = s.admission === 'Static' && live.length > 0;
    const evicted: number[] = [];
    const deferred: Row[] = [];
    let next = plan(live);
    // Give existing streams first claim on growth. The newest resident
    // yields first. Keep its outputs and replay its context on readmission.
    while (next.required > limit) {
      const victim = live.pop()!;
      // Static cohorts may include requests that have yet to run. Skip
      // their proposed work without evicting KV they never wrote. A warm
      // static cohort shares one prefix, also referenced by its first row.
      if (closed && victim.cursor === (victim.shared ? prefix : 0)) {
        deferred.unshift(victim);
        next = plan(live);
        continue;
      }
      evicted.push(victim.id);
      victim.preemptions++;
      victim.cursor = 0;
      victim.shared = false;
      queue.unshift(victim);
      next = plan(live);
    }
    live.push(...deferred);
    let blocked = !!(evicted.length || deferred.length);
    let hit = 0;
    if (!closed && !blocked) {
      for (
        let i = 0;
        live.length < s.width && i < queue.length && queue[i].arrival <= now;
      ) {
        const candidate = queue[i];
        candidate.shared = warm;
        candidate.cursor = warm ? prefix : 0;
        candidate.target = candidate.prompt + candidate.times.length;
        const attempt = plan([...live, candidate]);
        // A static cohort closes immediately. For continuous batching,
        // defer admission until the candidate can actually take a turn.
        if (
          !attempt.inputs.some((w) => w.id === candidate.id) &&
          s.admission !== 'Static'
        ) {
          candidate.shared = false;
          candidate.cursor = 0;
          break;
        }
        if (attempt.required > limit) {
          candidate.shared = false;
          candidate.cursor = 0;
          blocked = true;
          if (s.admission !== 'Backfill') break;
          i++;
          continue;
        }
        if (candidate.admitted < 0) candidate.admitted = now;
        if (warm) hit += prefix;
        live.push(...queue.splice(i, 1));
        next = attempt;
      }
    }
    const { inputs, required, references, tail } = next;
    if (!inputs.length) throw new Error('No progress');
    const drop = warm && !references && required + pages(prefix) > limit;
    if (drop) warm = false;
    const used = required + (warm && !references ? pages(prefix) : 0);
    const end = now + cost(inputs, s).ms;
    const finished: number[] = [];
    let prompt = 0,
      decode = 0,
      recovered = 0;
    for (const w of inputs) {
      const r = rows[w.id];
      if (w.decode) decode++;
      else {
        prompt += w.tokens;
        recovered += Math.min(w.tokens, Math.max(0, r.highWater - r.cursor));
      }
      r.cursor += w.tokens;
      r.highWater = Math.max(r.highWater, r.cursor);
      if (!warm && prefix > 0 && r.cursor >= prefix) {
        warm = true;
        r.shared = true;
      }
      if (w.emit) r.times.push(end);
      if (r.times.length === r.output) finished.push(r.id);
    }
    calls.push({
      start: now,
      end,
      inputs,
      prompt,
      decode,
      recovered,
      evicted,
      finished,
      waiting: queue.filter((q) => q.arrival <= now).length,
      prefixRefs: live.filter((r) => r.shared).length,
      cached: warm,
      used,
      live: live.length,
      freeTail: tail,
      blocked,
      hit,
      drop,
    });
    live = live.filter((r) => r.times.length < r.output);
    now = end;
  }
  const duration = now - calls[0].start;
  const results = rows.map((r) => {
    const gaps = r.times.slice(1).map((t, i) => t - r.times[i]);
    return {
      ...r,
      wait: r.admitted - r.arrival,
      ttft: r.times[0] - r.arrival,
      latency: r.times[r.times.length - 1] - r.arrival,
      gaps,
      maxGap: Math.max(0, ...gaps),
    };
  });
  const tokens = results.reduce((total, r) => total + r.times.length, 0);
  return {
    calls,
    results,
    duration,
    limit,
    idle,
    tokens,
    rate: (tokens * 1000) / duration,
    peak: calls.reduce((peak, c) => Math.max(peak, c.used), 0),
    hits: calls.reduce((a, c) => a + c.hit, 0),
    preemptions: calls.reduce((a, c) => a + c.evicted.length, 0),
  };
}
export type Trace = ReturnType<typeof serve>;
export function quantile(values: number[], p: number) {
  if (!values.length) return null;
  return [...values].sort((a, b) => a - b)[Math.ceil(p * values.length) - 1];
}
export function objectives(trace: Trace, first: number, gap: number) {
  const met = trace.results.filter(
    (r) => r.ttft <= first && r.maxGap <= gap,
  ).length;
  return { met, goodput: (met * 1000) / trace.duration };
}
