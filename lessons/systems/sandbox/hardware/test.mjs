import test from 'node:test';
import assert from 'node:assert/strict';
import { attentionCounts, cost, layout, stage } from './roofline.ts';
import {
  capacity,
  minimumPool,
  generate,
  serve,
  quantile,
  objectives,
} from './server.ts';

const server = {
  model: 'Compact',
  weights: 2,
  tflops: 80,
  bandwidth: 1,
  width: 8,
  prefill: 'Chunked',
  budget: 256,
  pool: 512,
  allocation: 'Grow',
  reuse: false,
  admission: 'FIFO',
};
const load = {
  count: 3,
  rate: 40,
  prompt: 512,
  output: 16,
  shared: 0,
  arrivals: 'Random',
  varied: true,
  seed: 42,
};
const job = (prompt, output = 1, arrival = 0) => ({ prompt, output, arrival });
const token = { context: 0, tokens: 1, decode: false, emit: true };
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' != ' + b);

test('matrix count, KV width and units agree with the example architectures', () => {
  // 45,088,768 matrix weights per layer, plus one tied vocabulary matrix.
  assert.deepEqual(layout(server), {
    parameters: 786956288,
    weightBytes: 1573912576,
    k: 512,
    kvBytes: 32768,
  });
  assert.equal(capacity(server), 1024);
  const large = { ...server, model: 'Large' };
  assert.equal(layout(large).kvBytes, 131072);
  assert.equal(capacity(large), 256);
  assert.equal(minimumPool([job(16, 1), job(16, 2)], large), 4);
  assert.equal(layout({ ...large, weights: 1 }).kvBytes, 131072);
});

test('one input streams each matrix once, KV write is counted just once', () => {
  const one = cost([token], server);
  // 100352 non-KV bytes per layer, 68096 for the output projection.
  assert.equal(one.activations, 16 * 100352 + 68096);
  assert.equal(one.kvRead, 32768);
  assert.equal(one.kvWrite, 32768);
  assert.equal(one.bytes, 1575651840);
  close(one.ms, 0.05 + 1575651840 / 1e9);
  close(one.doubleBandwidth, 0.05 + 1575651840 / 2e9);
  close(one.doubleCompute, one.ms);
  const batch = cost([token, token], server);
  assert.equal(batch.weights, one.weights);
  assert.equal(batch.bytes - one.weights, 2 * (one.bytes - one.weights));
  const low = cost([token], { ...server, weights: 1 });
  assert.equal(one.bytes - low.bytes, 786956288);
  assert.deepEqual(
    low.stages.map((x) => x.flops),
    one.stages.map((x) => x.flops),
  );
});

test('useful causal pairs and tile reads include the partial final tile', () => {
  assert.deepEqual(attentionCounts(10, 65), {
    pairs: 650 + 2145,
    reads: 74 + 75,
  });
  assert.deepEqual(attentionCounts(10, 128), {
    pairs: 1280 + 8256,
    reads: 74 + 138,
  });
  assert.deepEqual(attentionCounts(512, 1), { pairs: 513, reads: 513 });
  const mixed = cost(
    [
      { ...token, context: 10, tokens: 65, emit: false },
      { ...token, decode: true, context: 512 },
    ],
    server,
  );
  assert.equal(mixed.kvRead, (74 + 75 + 513) * 32768);
  assert.equal(mixed.kvWrite, 66 * 32768);
  assert.equal(mixed.stages[1].flops, 4 * 2048 * 16 * 2795);
  assert.equal(mixed.stages[2].flops, 4 * 2048 * 16 * 513);
  assert.equal(mixed.stages.at(-1).flops, 2 * 2048 * 32000);
  const first = cost([{ ...token, tokens: 256, emit: false }], server);
  assert.equal(first.weights, 1573912576 - 2 * 2048 * 32000);
  assert.ok(first.doubleCompute < first.doubleBandwidth);
  assert.ok(mixed.doubleBandwidth < mixed.doubleCompute);
});

test('roofline overlaps work within each stage and serializes distinct stages', () => {
  assert.equal(stage('compute', 160e9, 1e9, server).ms, 2);
  assert.equal(stage('memory', 80e9, 2e9, server).ms, 2);
  const input = [{ ...token, tokens: 256 }];
  const r = cost(input, server);
  const sum = (f) => r.stages.reduce((t, s) => t + f(s), 0);
  assert.ok(
    r.ms >
      0.05 +
        Math.max(
          sum((s) => s.math),
          sum((s) => s.memory),
        ),
  );
  close(r.ms, 0.05 + sum((s) => Math.max(s.flops / 80e9, s.bytes / 1e9)));
  close(r.doubleCompute, cost(input, { ...server, tflops: 160 }).ms);
  close(r.doubleBandwidth, cost(input, { ...server, bandwidth: 2 }).ms);
});

test('arrivals within calls wait, the virtual clock skips idle time, samples land at call end', () => {
  const r = serve([job(1, 1, 20), job(1, 2), job(1, 1, 1)], server, 0);
  assert.equal(r.results[2].admitted, r.calls[0].end);
  assert.equal(r.calls[1].decode, 1);
  assert.equal(r.calls[1].prompt, 1);
  assert.equal(r.results[2].times[0], r.results[1].times[1]);
  close(r.idle, 20 - r.calls[1].end);
  close(r.duration, 20 + 1.62565184);
  close(r.rate, 4000 / r.duration);
  assert.equal(r.results[0].gaps.length, 0);
});

test('growing across a page boundary preempts, rebuilds and preserves previous outputs', () => {
  const jobs = [job(16, 2), job(16, 2)];
  const r = serve(jobs, { ...server, pool: 1 }, 0);
  assert.deepEqual(
    r.calls.map((c) => [c.prompt, c.decode, c.used, c.recovered]),
    [
      [32, 0, 2, 0],
      [0, 1, 2, 0],
      [17, 0, 2, 16],
    ],
  );
  assert.deepEqual(r.calls[1].evicted, [1]);
  assert.deepEqual(r.results[1].times, [r.calls[0].end, r.calls[2].end]);
  const reserved = serve(
    jobs,
    { ...server, pool: 1, allocation: 'Reserve' },
    0,
  );
  assert.equal(reserved.preemptions, 0);
  assert.deepEqual(
    reserved.calls.map((c) => c.waiting),
    [1, 1, 0, 0],
  );
  assert.equal(reserved.tokens, r.tokens);
  const partial = serve(
    [job(17, 2), job(17)],
    { ...server, pool: 1.5, budget: 32 },
    0,
  );
  assert.equal(partial.calls.at(-1).recovered, 15);
});

test('static slots waiting for a first turn have no private KV to evict', () => {
  const s = { ...server, model: 'Large', pool: 80, admission: 'Static' };
  const r = serve(
    Array.from({ length: 8 }, () => job(512, 16)),
    s,
    0,
  );
  assert.equal(r.calls[0].live, 8);
  assert.equal(r.calls[0].used, 16);
  assert.equal(r.preemptions, 0);
  assert.equal(r.calls.length, 136);
  assert.equal(r.tokens, 8 * 16);
  // Static cohorts that start warm can keep sharing the canonical blocks.
  const warm = serve(
    [job(17), job(17, 2, 10), job(17, 2, 10)],
    { ...s, pool: 4, reuse: true },
    16,
  );
  assert.equal(warm.peak, 2);
  assert.equal(warm.preemptions, 0);
});

test('only a ready shared prefix saves work, private tails are released independently', () => {
  const s = { ...server, reuse: true, pool: 2 };
  const jobs = [job(17, 2), job(17, 2, 1), job(17, 2, 1)];
  const r = serve(jobs, s, 16);
  assert.deepEqual(
    r.calls.map((c) => [c.used, c.hit, c.prefixRefs]),
    [
      [2, 0, 1],
      [4, 32, 3],
      [3, 0, 2],
    ],
  );
  assert.equal(r.calls[1].prompt, 2);
  assert.equal(r.calls[1].inputs[1].context, 16);
  const simultaneous = serve([job(17), job(17), job(17)], s, 16);
  assert.deepEqual(
    simultaneous.calls.map((c) => [c.prompt, c.used, c.hit]),
    [
      [34, 4, 0],
      [1, 2, 16],
    ],
  );
  assert.equal(serve(jobs, { ...s, reuse: false }, 16).hits, 0);
});

test('backfill bypasses a blocked reservation and static admission leaves a hole', () => {
  const jobs = [job(17, 3), job(17), job(1)];
  const s = { ...server, pool: 1.5, allocation: 'Reserve' };
  const fifo = serve(jobs, s, 0);
  const back = serve(jobs, { ...s, admission: 'Backfill' }, 0);
  assert.deepEqual(
    fifo.calls[0].inputs.map((w) => w.id),
    [0],
  );
  assert.deepEqual(
    back.calls[0].inputs.map((w) => w.id),
    [0, 2],
  );
  const closed = serve(
    [job(1, 3), job(1), job(1)],
    { ...server, admission: 'Static', width: 2 },
    0,
  );
  assert.deepEqual(
    closed.calls.map((c) => c.live),
    [2, 1, 1, 1],
  );
});

test('seeded arrivals preserve sizes across changes to the arrival process', () => {
  const a = generate(load);
  assert.deepEqual(a, generate(load));
  assert.notDeepEqual(a, generate({ ...load, seed: 43 }));
  const regular = generate({ ...load, arrivals: 'Steady' });
  assert.deepEqual(regular, [job(278, 13), job(352, 8, 25), job(286, 15, 50)]);
  assert.deepEqual(
    a.map((j, i) => ({ ...j, arrival: 25 * i })),
    regular,
  );
  assert.deepEqual(
    generate({ ...load, varied: false }).map((j) => j.arrival),
    a.map((j) => j.arrival),
  );
  assert.deepEqual(
    generate({ ...load, arrivals: 'Together' }).map((j) => j.arrival),
    [0, 0, 0],
  );
});

test('nearest ranks and request goodput include equal deadlines and one-token replies', () => {
  assert.equal(quantile([], 0.95), null);
  assert.equal(quantile([6, 1, 3, 2], 0.5), 2);
  assert.equal(
    quantile(
      Array.from({ length: 20 }, (_, i) => 20 - i),
      0.95,
    ),
    19,
  );
  const r = {
    duration: 500,
    results: [
      { ttft: 10, maxGap: 0 },
      { ttft: 10, maxGap: 2 },
      { ttft: 12, maxGap: 1 },
      { ttft: 9, maxGap: 3 },
    ],
  };
  assert.deepEqual(objectives(r, 10, 2), { met: 2, goodput: 4 });
  assert.deepEqual(objectives(r, 1, 5), { met: 0, goodput: 0 });
});

test('policy sweep conserves work, memory, time and output identity through retries', () => {
  for (const admission of ['Static', 'FIFO', 'Backfill'])
    for (const allocation of ['Grow', 'Reserve'])
      for (const prefill of ['Chunked', 'Whole'])
        for (const reuse of [true, false])
          for (const seed of [1, 2, 3, 4]) {
            const jobs = generate({
              ...load,
              count: 12,
              prompt: 96,
              output: 8,
              arrivals: seed % 2 ? 'Random' : 'Together',
              rate: 500,
              seed,
            });
            const s = {
              ...server,
              budget: seed * 16,
              pool: 5,
              width: 5,
              admission,
              allocation,
              prefill,
              reuse,
            };
            const r = serve(jobs, s, 32);
            let work = r.idle;
            for (const c of r.calls) {
              assert.ok(c.used <= 10 && c.used > 0 && c.freeTail >= 0);
              assert.ok(c.live > 0 && c.live <= s.width);
              assert.ok(c.end > c.start);
              close(c.end - c.start, cost(c.inputs, s).ms);
              work += c.end - c.start;
              if (prefill === 'Chunked')
                assert.ok(c.prompt + c.decode <= s.budget);
              else if (c.prompt) assert.equal(c.inputs.length, 1);
              for (const i of c.inputs)
                assert.ok(c.start >= jobs[i.id].arrival);
            }
            close(work, r.duration);
            if (allocation === 'Reserve') assert.equal(r.preemptions, 0);
            for (const row of r.results) {
              assert.equal(row.times.length, row.output);
              assert.ok(row.gaps.every((g) => g > 0));
              assert.equal(row.cursor, row.prompt + row.output - 1);
              assert.deepEqual(
                row.times,
                r.calls
                  .filter((c) =>
                    c.inputs.some((w) => w.id === row.id && w.emit),
                  )
                  .map((c) => c.end),
              );
            }
            assert.equal(
              r.calls.flatMap((c) => c.finished).length,
              jobs.length,
            );
          }
});

test('invalid inputs fail before simulation', () => {
  assert.throws(() => serve([job(16)], server, 16), RangeError);
  assert.throws(() => serve([job(16)], server, 1), RangeError);
  assert.throws(
    () => serve([job(17, 1)], { ...server, pool: 0.5 }, 0),
    RangeError,
  );
  assert.throws(() => serve([job(1)], { ...server, budget: 0 }, 0), RangeError);
  assert.throws(() => generate({ ...load, count: 0 }), RangeError);
  assert.throws(() => cost([token], { ...server, bandwidth: 0 }), RangeError);
  assert.throws(() => cost([{ ...token, context: -1 }], server), RangeError);
  assert.throws(() => cost([], server), RangeError);
});
