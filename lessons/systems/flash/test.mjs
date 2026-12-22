import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stream, reference, traffic } from './model.ts';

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
