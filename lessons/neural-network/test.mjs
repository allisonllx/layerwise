import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  examples,
  affine,
  responses,
  predict,
  measure,
  train,
  rounds,
} from './model.ts';

function near(a, b, tol = 1e-10) {
  assert.ok(Math.abs(a - b) < tol, a + ' vs ' + b);
}

test('The positive-score rule fails on at least one corner for every dial setting', () => {
  let best = 0;
  for (let l = -2; l <= 2; l++)
    for (let r = -2; r <= 2; r++)
      for (let b = -2; b <= 2; b += 0.5) {
        const s = examples.map((e) => affine(e.pair, l, r, b));
        assert.equal(s[0] + s[1], s[2] + s[3]);
        const hits = s.filter(
          (v, i) => Number(v > 0) === examples[i].target,
        ).length;
        assert.ok(hits < 4);
        best = Math.max(hits, best);
      }
  assert.equal(best, 3);
});

test('Opposite ReLUs exactly recover contrast and a tied output ignores order', () => {
  for (let x = 0; x <= 10; x++)
    for (let y = 0; y <= 10; y++) {
      const pair = [x / 10, y / 10];
      const { up, down, contrast } = responses(pair);
      assert.equal(up * down, 0);
      near(contrast, Math.abs(x - y) / 10);
      const out = { weight: 4, bias: -2 };
      near(predict(pair, out).p, predict([...pair].reverse(), out).p);
    }
  const out = { weight: 4, bias: -2 };
  assert.deepEqual(predict([1, 0.5], out), {
    contrast: 0.5,
    score: 0,
    p: 0.5,
    edge: false,
  });
  near(predict([0, 1], out).p, 0.8807970779778823);
  near(predict([0, 0], out).p, 0.11920292202211755);
});

test('First full-batch steps from even odds, by hand', () => {
  const [start, one, two] = train(2);
  near(start.loss, Math.log(2));
  assert.equal(start.dWeight, -0.25);
  assert.equal(start.dBias, 0);
  assert.deepEqual(one.model, { weight: 1, bias: 0 });
  const p = Math.E / (1 + Math.E);
  near(one.loss, (-Math.log(p) + Math.log(2)) / 2);
  near(two.model.weight, 1 + 2 * (1 - p));
  near(two.model.bias, -2 * (p - 0.5));
});

test('Backprop through sigmoid and log loss agrees with finite differences of an independent expression', () => {
  const loss = (w, b) =>
    0.5 * (Math.log(1 + Math.exp(-w - b)) + Math.log(1 + Math.exp(b)));
  for (const [w, b] of [
    [0, 0],
    [4, -2],
    [-1, 0.5],
    [8, -4],
  ]) {
    const h = 1e-5;
    const batch = measure({ weight: w, bias: b });
    near(batch.loss, loss(w, b));
    near(batch.dWeight, (loss(w + h, b) - loss(w - h, b)) / (2 * h), 1e-8);
    near(batch.dBias, (loss(w, b + h) - loss(w, b - h)) / (2 * h), 1e-8);
  }
});

test('The shown steps reduce loss on the four training cases, but a small grey change can go undetected', () => {
  const path = train(rounds);
  assert.equal(path.length, 21);
  for (const [i, s] of path.entries()) {
    if (i) assert.ok(s.loss < path[i - 1].loss);
    if (i >= 2)
      assert.ok(s.rows.every((row) => Number(row.edge) === row.target));
  }
  const final = path.at(-1).model;
  assert.equal(predict([0.6, 0.5], final).edge, false);
  assert.equal(predict([0.1, 0.9], final).edge, true);
  assert.deepEqual(train(0)[0], path[0]);
});
