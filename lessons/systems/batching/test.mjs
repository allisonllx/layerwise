import assert from 'node:assert/strict';
import test from 'node:test';
import { schedule, workload, line, pace } from './model.ts';
test('static barriers and lane refill on the same arrivals', () => {
  const jobs = workload(6, 2);
  const a = schedule(jobs, 'Static'),
    b = schedule(jobs, 'Continuous');
  assert.deepEqual(a.finish, { A: 6, B: 2, C: 9, D: 8 });
  assert.deepEqual(b.finish, { A: 6, B: 2, C: 5, D: 7 });
  assert.deepEqual(a.steps[2].queue, ['C', 'D']);
  assert.equal(a.idle, 5);
  assert.equal(b.idle, 1);
  assert.deepEqual(schedule(workload(2, 6), 'Continuous').start, {
    A: 0,
    B: 0,
    C: 6,
    D: 6,
  });
});
test('bypass helps C but can hurt B', () => {
  assert.deepEqual(schedule(line(5), 'Continuous').start, { A: 0, B: 3, C: 5 });
  assert.deepEqual(schedule(line(5), 'Backfill').start, { A: 0, B: 5, C: 0 });
  assert.deepEqual(schedule(line(2), 'Backfill').start, { A: 0, B: 3, C: 0 });
  assert.throws(() => schedule(line(2), 'Backfill', 2), RangeError);
});
test('each decode iteration conserves requests, memory and work', () => {
  for (let n = 1; n <= 8; n++)
    for (let t = 0; t <= 6; t++)
      for (const jobs of [workload(n, t), line(n)])
        for (const mode of ['Static', 'Continuous', 'Backfill']) {
          const { steps, finish, start, idle } = schedule(jobs, mode);
          assert.equal(
            steps.length * 2 - idle,
            jobs.reduce((s, j) => s + j.tokens, 0),
          );
          for (const j of jobs) {
            assert.ok(start[j.id] >= j.arrival);
            assert.equal(finish[j.id] - start[j.id], j.tokens);
          }
          steps.forEach(({ lanes, free, queue, ending }, i) => {
            const active = jobs.filter(
              (j) => start[j.id] <= i && finish[j.id] > i,
            );
            assert.deepEqual(
              lanes.filter(Boolean).sort((a, b) => a.localeCompare(b)),
              active.map((j) => j.id),
            );
            assert.equal(free, 4 - active.reduce((s, j) => s + j.memory, 0));
            assert.ok(free >= 0);
            assert.deepEqual(
              queue.slice().sort((a, b) => a.localeCompare(b)),
              jobs
                .filter((j) => j.arrival <= i && start[j.id] > i)
                .map((j) => j.id),
            );
            assert.deepEqual(
              ending.slice().sort((a, b) => a.localeCompare(b)),
              active.filter((j) => finish[j.id] === i + 1).map((j) => j.id),
            );
          });
        }
});
test('saturated throughput counts one token per active stream', () => {
  assert.deepEqual(pace(1), { gap: 5, rate: 200 });
  assert.deepEqual(pace(4), { gap: 8, rate: 500 });
});
