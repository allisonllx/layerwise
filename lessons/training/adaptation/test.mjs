import assert from 'node:assert/strict';
import test from 'node:test';
import {
  W,
  adapter,
  direct,
  score,
  supervision,
  train,
  pack,
  comparison,
} from './model.ts';

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' != ' + expected);
}
function derivative(f, x) {
  return (f(x + 1e-5) - f(x - 1e-5)) / 2e-5;
}
test('response-only loss masks shifted prompt labels and rescales the local gradient', () => {
  const full = supervision(0, false),
    masked = supervision(0, true);
  near(full.loss, -Math.log(0.8 * 0.25 * 0.5 * 0.8 * 0.5) / 5);
  near(full.gradient, -0.1);
  near(masked.gradient, -0.5);
  assert.deepEqual(masked.terms, [0, 0, 0, 0, Math.LN2]);
  for (const flag of [true, false])
    for (const z of [-3, -1, 0, 1, 3]) {
      near(
        supervision(z, flag).gradient,
        derivative((t) => supervision(t, flag).loss, z),
      );
    }
});
test('rank-one factors see simultaneous SGD steps and receive correct gradients through a frozen base', () => {
  const initial = train(W, 0),
    first = train(W, 1);
  assert.deepEqual(initial.logits, [0.5, 0.5]);
  assert.deepEqual(initial.db, [-0.5, 0.5]);
  assert.deepEqual(first.a, initial.a);
  assert.deepEqual(first.b, [0.25, -0.25]);
  near(first.p, 1 / (1 + Math.exp(-0.5)));
  assert.deepEqual(train(W, 6, true), train(W, 0, true));
  for (const base of [W, pack(8).weights]) {
    const snapshot = [...base];
    for (let i = 0; i <= 6; i++) {
      const r = train(base, i);
      const params = [...r.a, ...r.b];
      [...r.da, ...r.db].forEach((grad, j) => {
        near(
          grad,
          derivative((t) => {
            const next = [...params];
            next[j] = t;
            return adapter(base, next.slice(0, 4), next.slice(4)).loss;
          }, params[j]),
        );
      });
      if (i) assert.ok(r.loss < train(base, i - 1).loss);
    }
    assert.deepEqual(snapshot, base);
  }
});
test('NF4 indices, metadata, zero-difference logits for pairs and frozen weights', () => {
  const all = pack(8);
  assert.deepEqual(
    all.samples.map((v) => v.id),
    [12, 4, 9, 5, 15, 14, 4, 9],
  );
  near(all.weights[0], 0.75 * 0.44070982933044434);
  assert.deepEqual(
    [8, 4, 2].map((k) => pack(k).bytes),
    [8, 12, 20],
  );
  // For group size two, every column with a nonzero input was a group maximum.
  assert.deepEqual(train(pack(2).weights, 3), train(W, 3));
});
test('Bradley–Terry loss gives opposite score updates and ignores a common offset', () => {
  const first = score(1, 0, 1);
  near(first.four, 0.25);
  near(first.five, -0.25);
  near(first.confidence, 1 / (1 + Math.exp(-0.5)));
  for (const sign of [1, -1])
    for (let i = 0; i <= 6; i++) {
      const r = score(sign, 0, i);
      near(r.loss, score(sign, -2, i).loss);
      near(r.loss, score(sign, 2, i).loss);
      const objective = (a, b) => Math.log1p(Math.exp(sign * (b - a)));
      near(
        r.gradient,
        derivative((t) => objective(t, r.five), r.four),
      );
      near(
        -r.gradient,
        derivative((t) => objective(r.four, t), r.five),
      );
      near(comparison(sign, r.four - r.five).confidence, r.confidence);
      assert.ok(r.confidence >= 0.5);
    }
});
test('DPO uses both log ratios and a fixed reference. Preference reversal flips the update', () => {
  near(direct(1, 0, 0, 1).next, 0.25);
  for (const sign of [1, -1])
    for (const ref of [-3, 0, 3])
      for (const z of [-3, -1, 0, 1, 3])
        for (const beta of [0.25, 1, 2]) {
          const r = direct(sign, z, ref, beta);
          near(r.margin, beta * sign * (z - ref));
          near(r.ratio4, Math.log((1 + Math.exp(-ref)) / (1 + Math.exp(-z))));
          near(r.ratio5, Math.log((1 + Math.exp(ref)) / (1 + Math.exp(z))));
          near(
            r.gradient,
            derivative((t) => Math.log1p(Math.exp(sign * beta * (ref - t))), z),
          );
          if (z === ref) {
            near(r.loss, Math.LN2);
            near(r.gradient, (-sign * beta) / 2);
          }
          assert.ok(sign * (r.after - r.p) > 0);
          assert.ok(direct(sign, r.next, ref, beta).loss < r.loss);
        }
});
