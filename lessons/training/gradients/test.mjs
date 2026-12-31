import test from 'node:test';
import assert from 'node:assert/strict';
import {
  prompts,
  initialTutor,
  parameters,
  trace,
  teach,
  example,
  update,
  split,
  batch,
  train,
  trajectory,
  advance,
  initial,
} from './model.ts';

function close(a, b, tol = 1e-10) {
  assert.ok(Math.abs(a - b) < tol, a + ' should be ' + b);
}

test('one target, shifted labels, stable cross-entropy and a separate update', () => {
  const { before, after, bias, weight } = update(prompts[0], 1, -1, 0.5);
  close(before.loss, Math.log(2));
  assert.equal(before.target, 4);
  assert.equal(before.db, -0.5);
  assert.equal(before.dw, -0.5);
  assert.equal(bias, -0.75);
  assert.equal(weight, 1.25);
  close(after.loss, Math.log1p(Math.exp(-0.5)));
  assert.equal(example(prompts[1], 0, 1000).loss, 1000);
  assert.equal(example(prompts[0], 0, -1000).loss, 1000);
});
test('reverse gradients agree with central differences of direct class log probability', () => {
  const h = 1e-5;
  for (const [j, prompt] of prompts.entries())
    for (const w of [-2, -0.5, 0, 1, 2])
      for (const b of [-3, -1, 0, 0.25, 2]) {
        function cost(weight, bias) {
          const a = Math.exp(weight * (j ? -1 : 1) + bias);
          return -Math.log((j ? 1 : a) / (1 + a));
        }
        const r = example(prompt, w, b);
        close(r.loss, cost(w, b));
        close(r.db, (cost(w, b + h) - cost(w, b - h)) / (2 * h), 1e-8);
        close(r.dw, (cost(w + h, b) - cost(w - h, b)) / (2 * h), 1e-8);
        assert.ok(update(prompt, w, b, 0.5).after.loss < r.loss);
      }
});
test('accumulating uneven pieces preserves one global mean and update', () => {
  for (let n = 0; n <= 4; n++)
    for (let size = 1; size <= 4; size++) {
      const expected = (-n * 0.5 + (4 - n) / (1 + Math.exp(2))) / 4;
      const run = split(n, size, 1, true);
      close(run.b, -1 - expected);
      close(run.gradient, expected);
      assert.equal(run.pieces.filter((piece) => piece.g !== null).length, 1);
      assert.ok(run.pieces.every((piece) => piece.b === -1));
    }
  const early = split(2, 2, 1, false);
  close(early.b, -0.5 - 1 / (1 + Math.exp(1.5)));
  assert.notEqual(early.b, early.oneStep);
  close(batch(0).gradient, 0);
});
test('SGD and momentum recompute gradients, then momentum overshoots', () => {
  const g = (1 / (1 + Math.exp(2)) - 0.5) / 2;
  const run = train('Momentum', 3);
  close(run[0].b, -1 - 3 * g);
  close(run[1].m, 0.8 * g + run[1].gradient);
  assert.ok(
    run[2].gradient > 0 && run[2].change > 0 && run[2].after > run[2].loss,
  );
  const plain = train('SGD', 3);
  close(run[0].b, plain[0].b);
  close(plain[1].b, plain[0].b - 3 * plain[1].gradient);
  assert.ok(train('SGD', 12)[0].after > plain[0].loss);
});
test('AdamW corrected moments and decoupled shrinkage, Lion uses the old memory for direction', () => {
  const first = advance(initial, 2, 'AdamW', 0.1, 0.3);
  close(first.correctedMean, 2);
  close(first.correctedSquare, 4);
  close(first.b, -0.97 - 0.2 / (2 + 1e-8));
  const second = advance(first, -1, 'AdamW', 0.1, 0.3);
  const m = (0.9 * 2 - 1) / 1.9,
    v = (0.999 * 4 + 1) / 1.999;
  close(second.correctedMean, m);
  close(second.correctedSquare, v);
  close(second.b, 0.97 * first.b - (0.1 * m) / (Math.sqrt(v) + 1e-8));
  const lion = advance(initial, 2, 'Lion', 0.1, 0.3);
  close(lion.b, -1.07);
  close(lion.m, 0.02);
  const next = advance(lion, -0.2, 'Lion', 0.1, 0.3);
  close(next.m, 0.0178);
  close(next.b, -1.07 * 0.97 + 0.1);
});
test('finite trajectories across controls, including zero learning rate', () => {
  for (const method of ['SGD', 'Momentum', 'AdamW', 'Lion']) {
    for (const rate of ['SGD', 'Momentum'].includes(method)
      ? [0, 0.5, 3, 12]
      : [0, 0.05, 0.4, 1]) {
      for (const decay of [0, 0.05, 0.5]) {
        const rows = train(method, rate, decay);
        rows.forEach((r, i) => {
          assert.ok(Object.values(r).every(Number.isFinite));
          if (i) assert.equal(rows[i - 1].after, r.loss);
          if (!rate) assert.equal(r.b, -1);
        });
      }
    }
  }
});

test('loss landscape and training history use the same fixed four records', () => {
  const objective = (b) =>
    (Math.log1p(Math.exp(-1 - b)) + Math.log1p(Math.exp(-1 + b))) / 2;
  const run = trajectory(1, true);
  close(run[0].b, -0.5);
  close(run[1].b, -0.5 - 1 / (1 + Math.exp(1.5)));
  assert.ok(run[0].after < run[0].loss && run[1].after > run[1].loss);
  for (let i = 0; i < run.length; i += 4)
    assert.equal(run.slice(i, i + 4).filter((r) => r.target === 4).length, 2);
  assert.ok(trajectory(12, false)[0].after > objective(-1));
  for (let rate = 0; rate <= 12; rate += 0.5)
    for (const stochastic of [true, false]) {
      let b = -1;
      for (const r of trajectory(rate, stochastic)) {
        close(r.before, b);
        close(r.loss, objective(b));
        const first = -1 / (1 + Math.exp(1 + b)),
          second = 1 / (1 + Math.exp(1 - b));
        const slope = stochastic
          ? r.target === 4
            ? first
            : second
          : (first + second) / 2;
        close(r.gradient, slope);
        b -= rate * slope;
        close(r.b, b);
        close(r.after, objective(b));
        assert.ok(r.after >= objective(0) - 1e-12);
      }
    }
});
test('opposite prompt tags cancel the peer score change for equal step sizes', () => {
  close(example(prompts[0], 0, 0.25).p, 0.5621765008857981);
  close(example(prompts[0], 0, 4).p, 0.9820137900379085);
  for (const [i, prompt] of prompts.entries()) {
    for (let b = -2; b <= 2; b += 0.5) {
      const r = update(prompt, 1, b, 0.5);
      const peer = prompts[1 - i];
      close(example(peer, r.weight, r.bias).z, example(peer, 1, b).z);
    }
  }
});

test('two scores share a hidden feature, so both reverse paths matter', () => {
  const t = trace(prompts[0], initialTutor);
  assert.deepEqual([t.s, t.h, t.four, t.five, t.p4], [1, 1, 1, 1, 0.5]);
  close(t.loss, Math.log(2));
  assert.deepEqual([t.via4, t.via5, t.dh, t.ds], [-1, 0.5, -0.5, -0.5]);
  assert.deepEqual(t.gradients, {
    a: -0.5,
    c: -0.5,
    u: -0.5,
    b4: -0.5,
    v: 0.5,
    b5: 0.5,
  });
  const same = trace(prompts[0], { ...initialTutor, v: 2 });
  assert.equal(same.dh, 0);
  assert.ok(same.d4 < 0 && same.d5 > 0);
  assert.ok(trace(prompts[0], { ...initialTutor, v: 3 }).dh > 0);
});

test('all six gradients match central differences of a direct two-class softmax', () => {
  for (const prompt of prompts)
    for (const c of [-2, 0, 2])
      for (const v of [1, 2, 3])
        for (const b4 of [-1, -0.75, 3]) {
          const t = { ...initialTutor, c, v, b4 };
          const f = trace(prompt, t);
          const first = prompt === prompts[0];
          const cost = (m) => {
            const h = Math.max(0, (first ? m.a : -m.a) + m.c);
            const l = Math.exp(m.u * h + m.b4),
              r = Math.exp(m.v * h + m.b5);
            return -Math.log((first ? l : r) / (l + r));
          };
          close(f.loss, cost(t));
          for (const key of parameters) {
            const plus = { ...t, [key]: t[key] + 1e-5 },
              minus = { ...t, [key]: t[key] - 1e-5 };
            close(f.gradients[key], (cost(plus) - cost(minus)) / 2e-5, 1e-8);
          }
        }
});
test('a closed ReLU blocks the incoming weights, not the output biases', () => {
  for (const c of [-2, -1]) {
    const f = trace(prompts[0], { ...initialTutor, c });
    assert.ok(f.dh < 0);
    for (const k of ['a', 'c', 'u', 'v']) close(f.gradients[k], 0);
    assert.ok(f.gradients.b4 < 0 && f.gradients.b5 > 0);
  }
  const neg = trace(prompts[1], { ...initialTutor, c: 2 });
  close(neg.gradients.a, -0.5);
  close(neg.gradients.c, 0.5);
});
test('one simultaneous step can help the practised sum and hurt the other', () => {
  const old = { ...initialTutor };
  const step = teach(old, 0.5);
  assert.deepEqual(old, initialTutor);
  assert.deepEqual(step.next, {
    a: 1.25,
    c: 0.25,
    u: 2.25,
    b4: -0.75,
    v: 0.75,
    b5: -0.25,
  });
  close(step.after.h, 1.5);
  close(step.after.gap, 1.75);
  close(step.after.loss, Math.log1p(Math.exp(-1.75)));
  close(step.otherAfter.gap, -0.5);
  assert.ok(step.otherAfter.loss > step.other.loss);
  close(teach(old, 0.5, true).after.gap, 1);
  assert.deepEqual(teach(old, 0).next, old);
  for (const b4 of [-1, -0.75, 3])
    for (const frozen of [false, true]) {
      const t = { ...old, b4 };
      const result = teach(t, 0.5, frozen);
      close(result.before.p4, example(prompts[0], 0, 1 + b4).p);
      assert.ok(result.after.loss < result.before.loss);
      assert.ok(result.otherAfter.loss > result.other.loss);
    }
});
