import assert from 'node:assert/strict';
import test from 'node:test';
import { budget, retrieve } from './retriever.ts';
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
  const pairs = pack(2).weights;
  assert.notDeepEqual(pairs, W);
  for (const i of [0, 2, 4, 6]) assert.equal(pairs[i], W[i]);
  for (let i = 0; i <= 6; i++) assert.deepEqual(train(pairs, i), train(W, i));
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

test('rank and target counts, gain changes the gradient before the optimizer step', () => {
  assert.deepEqual(budget(8, 3), {
    matrices: 36,
    base: 21233664,
    per: 12288,
    trainable: 442368,
  });
  for (const r of [4, 8, 16, 32, 64])
    for (const n of [2, 3, 4]) {
      const result = budget(r, n);
      assert.equal(result.trainable, 12 * n * r * 1536);
      near(result.trainable / result.base, r / 384);
    }
  for (const gain of [0, 0.5, 1, 1.5, 2]) {
    const first = train(W, 1, false, gain);
    near(first.b[0], gain / 4);
    near(first.z, (gain * gain) / 2);
    assert.equal(train(W, 6, true, gain).p, 0.5);
    for (let i = 0; i <= 6; i++) {
      const item = train(W, i, false, gain);
      const params = [...item.a, ...item.b];
      [...item.da, ...item.db].forEach((d, j) =>
        near(
          d,
          derivative((value) => {
            const [a1, , a3, , b1, b2] = params.with(j, value);
            return Math.log1p(Math.exp(gain * (a1 + a3) * (b2 - b1)));
          }, params[j]),
        ),
      );
    }
  }
});

test('normalized retrieval InfoNCE agrees with hand logits and differentiating a separate loss', () => {
  const initial = retrieve(0, 0.5);
  near(initial.h, 0.7);
  near(initial.logits[0], 1.2);
  near(initial.logits[1], 1.6);
  near(initial.loss, Math.log1p(Math.exp(0.4)));
  near(initial.da[0], 0);
  near(initial.da[1], 0);
  near(initial.db[0], -0.7 * 2 * (1 - initial.p) * 1.12);
  near(initial.db[1], 0.7 * 2 * (1 - initial.p) * 0.84);
  assert.ok(retrieve(1, 0.5).p > 0.5);
  assert.ok(retrieve(3, 2).p < 0.5 && retrieve(4, 2).p > 0.5);
  for (let t = 0.25; t <= 2; t += 0.25)
    for (let i = 0; i <= 5; i++) {
      const r = retrieve(i, t);
      near(Math.hypot(...r.q), 1);
      near(r.dRaw[0] * r.raw[0] + r.dRaw[1] * r.raw[1], 0);
      const params = [...r.a, ...r.b];
      function loss([a, b, c, d]) {
        const x = 0.6 + c * (0.6 * a + 0.8 * b),
          y = 0.8 + d * (0.6 * a + 0.8 * b);
        return Math.log1p(Math.exp((y - x) / (Math.sqrt(x * x + y * y) * t)));
      }
      near(r.loss, loss(params));
      [...r.da, ...r.db].forEach((grad, j) =>
        near(
          grad,
          derivative((v) => loss(params.with(j, v)), params[j]),
        ),
      );
      assert.ok(r.loss > retrieve(i + 1, t).loss);
    }
});

test('NF4 score trace starts a fresh unit-gain tutor and adds only columns one and three', () => {
  const { weights } = pack(8);
  const run = train(weights, 0);
  const four = 0.75 * (0.44070983 + 0.1609302);
  const five = 0.75 * (1 - 0.28444138);
  near(run.logits[0], four);
  near(run.logits[1], five);
  near(run.p, Math.exp(four) / (Math.exp(four) + Math.exp(five)));
  for (const [size, chance] of [
    [8, 84.6],
    [4, 84.4],
    [2, 84.3],
  ]) {
    const r = train(pack(size).weights, 3);
    near(Math.round(r.p * 1000) / 10, chance);
  }
});
