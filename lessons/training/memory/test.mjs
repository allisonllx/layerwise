import assert from 'node:assert/strict';
import test from 'node:test';
import { checkpoints, contrastive, replicas, shards, stages } from './model.ts';
function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-7, actual + ' vs ' + expected);
}
function diff(f, w) {
  return (f(w + 1e-6) - f(w - 1e-6)) / 2e-6;
}

test('segment replay keeps each required input alive and preserves the derivative', () => {
  for (const [span, peak, extra] of [
    [1, 8, 0],
    [2, 5, 4],
    [4, 5, 6],
    [8, 8, 7],
  ]) {
    for (const w of [0, 0.2, 0.4, 0.5]) {
      const loss = (weight) =>
        Array.from({ length: 8 }).reduce((x) => (x * x) / 2 + weight, 1);
      const r = checkpoints(span, w);
      near(r.gradient, diff(loss, w));
      near(r.output, loss(w));
      assert.equal(r.peak, peak);
      assert.equal(r.extra, extra);
      const backward = r.frames.filter((f) => f.phase === 'Backward');
      assert.deepEqual(
        backward.map((f) => f.start),
        [7, 6, 5, 4, 3, 2, 1, 0],
      );
      for (const f of backward) assert.ok(f.live.includes(f.start));
      assert.deepEqual(
        r.frames[7].live,
        Array.from({ length: 8 / span }, (_, i) => span * i),
      );
    }
  }
  assert.throws(() => checkpoints(3), RangeError);
});
test('GradCache recovers a joint loss gradient even when the subset reverses sign', () => {
  for (const n of [2, 4])
    for (const w of [-1, 0, 1, 2])
      for (let c = 0; c <= 2; c += 0.25) {
        const loss = (v) =>
          Math.log(
            Math.exp(v) + Math.exp(-v) + (n === 4 ? Math.exp(c * v) + 1 : 0),
          ) - v;
        const r = contrastive(w, c, n);
        near(r.loss, loss(w));
        near(r.full, diff(loss, w));
        near(
          r.cache.reduce((a, b) => a + b),
          0,
        );
        near(r.steps.at(-1).gradient, r.full);
      }
  assert.ok(contrastive(1, 2).full > 0);
  assert.ok(contrastive(1, 2, 2).full < 0);
});
test('replica weighting matches differentiating a batch mean with unequal local counts', () => {
  for (let b = 1; b <= 8; b++)
    for (const z of [-1, 0, 1]) {
      const loss = (v) => Math.log(1 + Math.exp(v)) - (2 * v) / (2 + b);
      near(replicas(z, b, true).gradient, diff(loss, z));
      near(replicas(z, b, false).gradient, replicas(z, 2, true).gradient);
    }
  assert.equal(replicas(0, 6, true).updated, -0.125);
  assert.equal(replicas(0, 6, false).updated, 0);
});
test('ideal ring sends and partitioned state budgets count only one rank', () => {
  assert.deepEqual(
    stages.map((stage) => shards(stage, 4).total),
    [16, 7, 5.5, 4],
  );
  assert.deepEqual(
    stages.map((stage) => shards(stage, 4).traffic),
    [3, 3, 3, 4.5],
  );
  for (const r of [1, 2, 4, 8]) {
    const full = shards('ZeRO 3', r);
    assert.equal(full.total * r, 16);
    assert.equal(full.traffic * r, 6 * (r - 1));
    assert.equal(shards('DDP', r).total, 16);
  }
});
test('a checkpoint replay displays the same inputs and incoming slopes as a full pass', () => {
  const inputs = [1, 0.9, 0.805];
  while (inputs.length < 9) inputs.push(inputs.at(-1) ** 2 / 2 + 0.4);
  for (const span of [1, 2, 4, 8]) {
    let slope = 1,
      sum = 0;
    for (const frame of checkpoints(span).frames) {
      near(frame.input, inputs[frame.start]);
      near(frame.output, inputs[frame.start + 1]);
      if (frame.phase !== 'Backward') continue;
      near(frame.incoming, slope);
      sum += slope;
      near(frame.gradient, sum);
      slope *= inputs[frame.start];
      near(frame.outgoing, slope);
    }
  }
});
