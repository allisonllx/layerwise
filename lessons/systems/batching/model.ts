export type Job = {
  id: string;
  tokens: number;
  arrival: number;
  memory: number;
};
export type Policy = 'Static' | 'Continuous' | 'Backfill';
type Step = {
  lanes: (string | null)[];
  queue: string[];
  free: number;
  ending: string[];
};

// FIFO ties use input order. The trace records the state just after admission.
export function schedule(jobs: Job[], policy: Policy, capacity = 4) {
  const pending = jobs
    .map((j) => ({ ...j }))
    .sort((a, b) => a.arrival - b.arrival);
  if (
    pending.some(
      (j) =>
        j.memory > capacity ||
        j.memory < 1 ||
        !Number.isInteger(j.tokens) ||
        j.tokens <= 0,
    )
  )
    throw new RangeError('Impossible request');
  const lanes: (Job | null)[] = [null, null];
  const steps: Step[] = [];
  const start: Record<string, number> = {};
  const finish: Record<string, number> = {};
  let idle = 0;
  while (pending.length || lanes.some(Boolean)) {
    const time = steps.length;
    let free = capacity - lanes.reduce((sum, l) => sum + (l?.memory ?? 0), 0);
    if (policy !== 'Static' || lanes.every((l) => !l)) {
      for (const [slot, active] of lanes.entries()) {
        if (active) continue;
        const i =
          policy === 'Backfill'
            ? pending.findIndex((j) => j.arrival <= time && j.memory <= free)
            : 0;
        const next = pending[i];
        if (!next || next.arrival > time || next.memory > free) break;
        lanes[slot] = pending.splice(i, 1)[0];
        start[next.id] = time;
        free -= next.memory;
      }
    }
    const ending: string[] = [];
    steps.push({
      lanes: lanes.map((l) => l?.id ?? null),
      queue: pending.filter((j) => j.arrival <= time).map((j) => j.id),
      free,
      ending,
    });
    for (const [slot, j] of lanes.entries()) {
      if (!j) {
        idle++;
        continue;
      }
      if (--j.tokens === 0) {
        lanes[slot] = null;
        ending.push(j.id);
        finish[j.id] = time + 1;
      }
    }
  }
  return { steps, start, finish, idle };
}
export function workload(length: number, arrival: number): Job[] {
  return ['A', 'B', 'C', 'D'].map((id, i) => ({
    id,
    tokens: [length, 2, 3, 2][i],
    arrival: i < 2 ? 0 : arrival,
    memory: 1,
  }));
}
export function line(length: number): Job[] {
  return ['A', 'B', 'C'].map((id, i) => ({
    id,
    tokens: [3, 2, length][i],
    arrival: 0,
    memory: [2, 3, 2][i],
  }));
}
export function pace(active: number) {
  const gap = 4 + active;
  return { gap, rate: (1000 * active) / gap };
}
