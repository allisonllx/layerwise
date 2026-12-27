import test from 'node:test';
import assert from 'node:assert/strict';
import { readMira, clueRoute } from './cache-model.ts';
import { encodeKV, mask, reach, sparse, earliestRoute } from './model.ts';

test('Mira vs waits, scaled logits 6/√3 vs 3/√3 give logistic(√3)', () => {
  const r = readMira(2, -1);
  assert.deepEqual(r.q, [1, -1, 2]);
  assert.deepEqual(r.scores, [6, 3]);
  const p = 1 / (1 + Math.exp(-Math.sqrt(3)));
  assert.ok(Math.abs(r.weights[0] - p) < 1e-12);
  [p, p - 1, 2].forEach((v, i) => assert.ok(Math.abs(r.output[i] - v) < 1e-12));
});

test('only the sum survives our deliberately factored matrices', () => {
  for (let x = -2; x <= 2; x++)
    for (let y = -2; y <= 2; y++) {
      const r = readMira(x, y);
      const latent = readMira(x, y, true);
      assert.deepEqual(encodeKV(r.h).c, [x + y, 1]);
      assert.deepEqual(latent.output, r.output);
      assert.deepEqual(r.scores, [3 * (x + y) + 3, 3]);
      assert.ok(Math.abs(r.output[0] - r.weights[0] * (x + y)) < 1e-12);
    }
  assert.deepEqual(readMira(2, -1).output, readMira(1, 0).output);
  assert.deepEqual(readMira(1, -1).weights, [0.5, 0.5]);
});

test('Mira at slot 1 drops out at query 4. Keeping slot 0 cannot recover it.', () => {
  assert.equal(mask(10, 3)[3][1], true);
  assert.equal(mask(10, 3)[4][1], false);
  assert.deepEqual(mask(10, 3, 1)[9], [
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    true,
    true,
  ]);
  assert.deepEqual(earliestRoute(12, [4, 4, 4]), [2, 5, 8, 11]);
  assert.deepEqual(
    reach(12, [4, 4, 12]).history.map((row) => row.indexOf(true)),
    [11, 8, 5, 0],
  );
});
test('a second key can bury the best match. The summary tie goes to A.', () => {
  const select = (second, k) =>
    sparse(
      [
        [4, 1],
        [second, 1],
        [2, 0],
        [1, 1],
        [0, 2],
        [1, 1],
      ],
      [1, 0],
      k,
    );
  assert.deepEqual(select(-4, 1).pools, [0, 1.5, 0.5]);
  assert.deepEqual(select(-4, 2).ids, [1, 2]);
  assert.deepEqual(select(-4, 3).ids, [1, 2, 0]);
  assert.deepEqual(select(-1, 1).ids, [0]);
});

test('Mira route respects causal windows, even when a global layer opens slot zero', () => {
  assert.deepEqual(clueRoute([3, 3, 12, 3, 3]), [1, 1, 1, 7, 9, 11]);
  assert.deepEqual(clueRoute([4, 4, 4]), [2, 5, 8, 11]);
  for (let width = 1; width <= 6; width++)
    for (let layers = 1; layers <= 6; layers++) {
      const widths = Array.from({ length: layers }, (_, i) =>
        i % 3 === 2 ? 12 : width,
      );
      const route = clueRoute(widths);
      assert.equal(route[0] === 1, reach(12, widths).history[layers][1]);
      widths.forEach((w, i) =>
        assert.ok(route[i + 1] >= route[i] && route[i + 1] - route[i] < w),
      );
    }
});
