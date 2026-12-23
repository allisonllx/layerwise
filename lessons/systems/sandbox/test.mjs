import './hardware/test.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate, explain, blocksFor } from './model.ts';

const policy = {
  admission: 'FIFO',
  prefill: 'Chunked',
  budget: 4,
  width: 2,
  blocks: 4,
};
const job = (arrival, prompt, output) => ({ arrival, prompt, output });

test('a partial prefill does not emit, a final sample never occupies KV', () => {
  const r = simulate([job(7, 5, 4)], policy);
  assert.deepEqual(r.requests[0].times, [20, 25, 30, 35]);
  assert.deepEqual(
    r.calls.map((c) => c.positions),
    [4, 5, 6, 7, 8],
  );
  assert.equal(r.duration, 28);
  assert.equal(r.rate, 4000 / 28);
  assert.equal(r.peak, 2);
  assert.deepEqual(r.calls.at(-1).released, [0]);
});

test('arrivals inside a call, idle jumps and one-token replies', () => {
  const r = simulate([job(50, 1, 1), job(1, 4, 1), job(0, 2, 1)], policy);
  assert.deepEqual(
    r.requests.map((x) => x.times),
    [[55], [14], [6]],
  );
  assert.equal(r.requests[1].queue, 5);
  assert.equal(r.worstStart, 13);
  assert.equal(r.worstGap, null);
  assert.equal(r.duration, 55);
  assert.equal(r.idle, 36);
  assert.equal(r.promptTokens, 7);
  assert.equal(explain(r, 1, 0).firstCall, 0);
  assert.equal(explain(r, 1, 0).finalCall, 1);
  assert.equal(blocksFor(job(1, 4, 1)), 1);
});

test('one whole prompt blocks A, sharing the budget reduces the gap but delays B', () => {
  const trace = [job(0, 1, 3), job(5, 5, 1)];
  const whole = simulate(trace, { ...policy, prefill: 'Whole' });
  const mixed = simulate(trace, policy);
  assert.deepEqual(
    whole.requests.map((x) => x.times),
    [[5, 19, 24], [14]],
  );
  assert.deepEqual(
    mixed.requests.map((x) => x.times),
    [[5, 13, 20], [20]],
  );
  assert.equal(whole.worstGap, 14);
  assert.equal(mixed.worstGap, 8);
  assert.equal(mixed.rate, 200);
  assert.equal(explain(whole, 0, 1).overhead, 8);
  assert.equal(explain(whole, 0, 1).prompt, 5);
  assert.equal(explain(whole, 0, 1).decode, 1);
});

test('admitted requests may wait for budget. Static batches wait for the last release', () => {
  const jobs = [job(0, 1, 3), job(0, 1, 1), job(1, 1, 1)];
  const serial = simulate(jobs, { ...policy, budget: 1 });
  assert.deepEqual(
    serial.requests.map((r) => r.times),
    [[5, 10, 15], [20], [25]],
  );
  assert.equal(serial.requests[1].queue, 0);
  assert.equal(simulate(jobs, policy).requests[2].finish, 12);
  const batch = simulate(jobs, { ...policy, admission: 'Static' });
  assert.equal(batch.requests[2].finish, 21);
  assert.equal(batch.calls[1].waiting[0].reason, 'batch');
});

test('backfilling uses stranded blocks, sacrificing FIFO order', () => {
  const jobs = [job(0, 4, 2), job(0, 5, 1), job(0, 1, 1)];
  const server = { ...policy, width: 3, blocks: 3, budget: 8 };
  const fifo = simulate(jobs, server);
  const fill = simulate(jobs, { ...server, admission: 'Backfill' });
  assert.deepEqual(fifo.calls[0].waiting, [
    { id: 1, reason: 'memory' },
    { id: 2, reason: 'order' },
  ]);
  assert.deepEqual(
    fill.requests.map((r) => r.times),
    [[9, 14], [23], [9]],
  );
  assert.equal(fifo.requests[1].admitted, 13);
  assert.equal(fill.peak, 3);
  assert.deepEqual(
    fill.calls.map((c) => c.reserved),
    [3, 2, 2],
  );
  assert.equal(fill.requests[1].admitted, 14);
});

test('impossible jobs and empty traces are rejected', () => {
  for (const trace of [
    [],
    [job(-1, 2, 3)],
    [job(0, 0, 1)],
    [job(2, 1, 0)],
    [job(2, 4.5, 3)],
    [job(0, 16, 2)],
  ]) {
    assert.throws(() => simulate(trace, policy), RangeError);
  }
  for (const key of Object.keys(policy).filter(
    (k) => typeof policy[k] === 'number',
  )) {
    assert.throws(
      () => simulate([job(0, 1, 1)], { ...policy, [key]: 0 }),
      RangeError,
    );
  }
});

test('lifecycle, reservation, timing and work conservation across mixed loads', () => {
  const loads = [
    [job(0, 3, 8), job(10, 21, 3), job(18, 3, 4), job(28, 1, 2)],
    [job(12, 1, 1), job(9, 7, 7), job(33, 2, 2), job(9, 2, 6), job(11, 13, 1)],
    Array.from({ length: 8 }, (_, i) => job(i % 2 ? 0 : 500, 64, 32)),
  ];
  for (const jobs of loads)
    for (const width of [1, 3, 8])
      for (const budget of [1, 6, 64])
        for (const blocks of [Math.max(...jobs.map(blocksFor)), 64])
          for (const admission of ['Static', 'FIFO', 'Backfill'])
            for (const prefill of ['Whole', 'Chunked']) {
              const config = { width, budget, blocks, admission, prefill };
              const r = simulate(jobs, config);
              const live = new Set();
              const count = jobs.map(() => 0);
              const emitted = jobs.map(() => []);
              let end = 0;
              for (const c of r.calls) {
                assert.ok(c.start >= end && c.end > c.start);
                if (c.start > end)
                  assert.ok(
                    jobs.every(
                      (j, i) =>
                        j.arrival >= c.start || emitted[i].length === j.output,
                    ),
                  );
                end = c.end;
                assert.ok(c.work.length <= width);
                const used = c.work.reduce(
                  (n, w) => n + w.prompt + Number(w.decode),
                  0,
                );
                assert.equal(c.end - c.start, 4 + used);
                assert.ok(used > 0 && (prefill === 'Whole' || used <= budget));
                for (const w of c.work) {
                  const i = w.id;
                  assert.ok(
                    c.start >= jobs[i].arrival &&
                      emitted[i].length < jobs[i].output,
                  );
                  if (!live.has(i))
                    assert.equal(r.requests[i].admitted, c.start);
                  live.add(i);
                  if (w.decode) assert.ok(emitted[i].length);
                  count[i] += w.prompt + Number(w.decode);
                  if (w.emit) {
                    assert.equal(count[i], jobs[i].prompt + emitted[i].length);
                    emitted[i].push(c.end);
                  }
                }
                assert.equal(live.size, c.work.length);
                assert.equal(
                  c.positions,
                  [...live].reduce((a, i) => a + count[i], 0),
                );
                assert.equal(
                  c.reserved,
                  [...live].reduce(
                    (a, i) =>
                      a + Math.ceil((jobs[i].prompt + jobs[i].output - 1) / 4),
                    0,
                  ),
                );
                assert.ok(
                  c.positions <= 4 * c.reserved && c.reserved <= blocks,
                );
                for (const i of c.released) {
                  assert.equal(emitted[i].length, jobs[i].output);
                  assert.ok(live.delete(i));
                }
              }
              assert.equal(live.size, 0);
              for (const [i, j] of jobs.entries()) {
                assert.equal(count[i], j.prompt + j.output - 1);
                assert.equal(emitted[i].length, j.output);
                assert.deepEqual(r.requests[i].times, emitted[i]);
                for (let t = 0; t < j.output; t++) {
                  const e = explain(r, i, t);
                  assert.equal(
                    e.end - e.start,
                    e.queue + e.overhead + e.prompt + e.decode,
                  );
                }
              }
            }
});
