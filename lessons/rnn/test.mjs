import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  blend,
  pots,
  readout,
  run,
  traceSignal,
  train,
  update,
} from './model.ts';

const close = (actual, expected, tolerance = 1e-10) =>
  assert.ok(
    Math.abs(actual - expected) < tolerance,
    [actual, expected].join(' ≠ '),
  );

test('Watering order matters, and two different histories can still coincide', () => {
  const a = run(pots.Monday);
  const b = run(pots.Tuesday);
  assert.deepEqual(
    a.map((day) => day.state),
    [4, 2, 1],
  );
  assert.deepEqual(
    b.map((day) => day.state),
    [0, 4, 2],
  );
  assert.equal(readout(a[2].state), 2);
  assert.equal(readout(b[2].state), 4);
  assert.equal(run([0, 2, 0])[2].state, a[2].state);
  assert.equal(readout(a[2].state, 4), 4);
  assert.equal(a[2].state, 1);
  assert.equal(update(4, -3, 0.5).state, 0);
  assert.equal(update(4, -2, 0.5).state, 0);
  assert.equal(update(4, 4, 0.5).state, 6);
});

test('Each distinct pot starts at zero and the same weight works for extra days', () => {
  for (let tick = 0; tick <= 10; tick++) {
    const w = tick / 10;
    for (let input = 0; input <= 4; input++) {
      const sequence = [4, 0, input, 0];
      const steps = run(sequence, w);
      close(steps[3].state, 4 * w ** 3 + input * w);
      close(steps[0].previous, 0);
      assert.deepEqual(steps.slice(0, 3), run(sequence.slice(0, 3), w));
    }
  }
});

test('Backpropagation adds the separate daily effects before taking one step', () => {
  const a = train(pots.Monday, 0.5, 3);
  assert.equal(a.loss, 1);
  assert.deepEqual(
    a.backward.map((day) => day.stateGradient),
    [-1, -2, -4],
  );
  a.backward.forEach((day, i) => close(day.contribution, [0, -8, -8][i]));
  assert.equal(a.gradient, -16);
  close(a.nextWeight, 0.6);
  const replay = train(pots.Monday, a.nextWeight, 3);
  close(replay.prediction, 2.88);
  close(replay.loss, 0.0144);
  const lower = train(pots.Monday, 0.5, 1);
  close(lower.nextWeight, 0.4);
  close(train(pots.Monday, lower.nextWeight, 1).loss, 0.0784);
});

test('Daily and shared gradients match numerical slopes including an inactive ReLU', () => {
  for (const inputs of [pots.Monday, [1, 2, 1, 2], [4, -5, 3, 0]]) {
    for (const weight of [0.2, 0.5, 0.8]) {
      const result = train(inputs, weight, 3);
      // A separate weight per day lets the test perturb one occurrence in isolation.
      const loss = (day, amount) => {
        let h = 0;
        inputs.forEach((x, i) => {
          const w = day === i || day === null ? weight + amount : weight;
          h = Math.max(0, w * h + x);
        });
        return (2 * h - 3) ** 2;
      };
      const slope = (day) => (loss(day, 1e-6) - loss(day, -1e-6)) / 2e-6;
      result.backward.forEach((day, i) =>
        close(day.contribution, slope(i), 1e-6),
      );
      close(result.gradient, slope(null), 1e-6);
    }
  }
});

test('Repeated factors can erase, retain or amplify the state gradient', () => {
  for (const w of [0.5, 1, 1.5, 2]) {
    for (let n = 0; n <= 10; n++) {
      const path = traceSignal(w, n);
      assert.equal(path.length, n + 1);
      close(path[n], w ** n);
    }
  }
});

test('Gate endpoints copy one branch and intermediate values mix both', () => {
  assert.equal(blend(4, 2, 0).state, 2);
  assert.equal(blend(4, 2, 1).state, 4);
  assert.deepEqual(blend(4, 2, 0.75), { kept: 3, added: 0.5, state: 3.5 });
  for (let i = 0; i <= 20; i++) close(blend(4, 2, i / 20).state, 2 + i / 10);
});
