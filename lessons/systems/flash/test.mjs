import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stream, reference, traffic, tilePlan } from './model.ts';

test('raising the maximum rescales both totals', () => {
  const [first, last] = stream([0, Math.log(3)], [1, 5], 1);
  assert.equal(first.result, 1);
  assert.ok(Math.abs(last.scale - 1 / 3) < 1e-12);
  assert.ok(Math.abs(last.result - 4) < 1e-12);
  assert.equal(stream([9, 9], [3, 7], 2)[0].result, 5);
});

test('each prefix agrees with ordinary softmax even with extreme scores and partial tiles', () => {
  for (const tail of [-1000, -2, 0, 2, 10, 1000])
    for (const k of [1, 2, 3, 4, 6]) {
      const values = [2, 4, 1, 3, 8, 9],
        scores = [1, 0, 2, -1, 0, tail];
      const steps = stream(scores, values, k);
      assert.equal(steps.at(-1).end, 6);
      for (const { end, mass, result, max } of steps) {
        assert.ok(mass >= 1 && mass <= end);
        assert.equal(max, Math.max(...scores.slice(0, end)));
        assert.ok(
          Math.abs(
            result - reference(scores.slice(0, end), values.slice(0, end)),
          ) < 1e-12,
        );
      }
    }
});

test('baseline comprises four vector arrays and four matrix transfers', () => {
  const small = traffic(1024, 16),
    large = traffic(1024, 128);
  assert.equal(small.vector, 131072);
  assert.equal(small.matrix, 2097152);
  assert.equal(small.baseline, 8912896);
  assert.equal(small.fused, 17039360);
  assert.equal(large.fused, 2359296);
  assert.equal(small.baseline, large.baseline);
  assert.equal(traffic(513, 128).groups, 5);
});

test('one 64 × 64 tile fills exactly 56.5 KiB of shared teaching space', () => {
  // Four simultaneous buffers: Q 8 KiB, KV 16, score 16, totals 16 + 0.5.
  const tile = tilePlan(1024, 64, 64, 56.5);
  assert.equal(tile.queries, 8192);
  assert.equal(tile.keyValues, 16384);
  assert.equal(tile.scores, 16384);
  assert.equal(tile.totals, 16896);
  assert.equal(tile.bytes, 57856);
  assert.equal(tile.fits, true);
  assert.equal(tilePlan(1024, 64, 64, 56.5 - 1 / 1024).fits, false);
});

test('128 queries fit 64 KiB only with the narrowest offered key tile', () => {
  const plans = [16, 32, 64].map((k) => tilePlan(1024, 128, k, 64));
  assert.deepEqual(
    plans.map((p) => p.bytes / 1024),
    [61, 73, 97],
  );
  assert.deepEqual(
    plans.map((p) => p.fits),
    [true, false, false],
  );
  assert.deepEqual(
    plans.map((p) => p.updates),
    [64, 32, 16],
  );
  for (const plan of plans) {
    assert.equal(plan.groups, 8);
    assert.equal(plan.fused, 2359296); // 256 KiB Q + output, 8 × 256 KiB KV.
  }
});

test('tail tiles reserve full space but load only valid tokens', () => {
  const plan = tilePlan(129, 128, 64, 96);
  assert.equal(plan.groups, 2);
  assert.equal(plan.updates, 3);
  assert.equal(plan.fused, 129 * 128 * 6);
  assert.equal(plan.bytes, 97 * 1024);
  assert.equal(plan.fits, false);
  assert.equal(tilePlan(1, 16, 16, 0).fits, false);
  for (const bad of [0, -1, 1.5, NaN, Infinity]) {
    assert.throws(() => tilePlan(512, bad, 32, 32), RangeError);
    assert.throws(() => tilePlan(512, 32, bad, 32), RangeError);
  }
});
