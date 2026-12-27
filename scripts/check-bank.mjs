import test from 'node:test';
import assert from 'node:assert/strict';
import { fitBank } from '../lessons/transformer/lib/bank.ts';
import {
  bankExamples,
  runModel,
  vocabulary,
} from '../lessons/transformer/lib/transformer.ts';

test('one logistic step on inputs −1 and +1 gives weight 0.5', () => {
  const inputs = [-0.001, 0.001];
  assert.deepEqual(fitBank(inputs, 0).money, [0.5, 0.5]);
  const after = fitBank(inputs, 1);
  assert.equal(after.weight, 0.5);
  assert.ok(Math.abs(after.money[1] - 0.6224593312018546) < 1e-12);
  assert.ok(Math.abs(after.money[0] + after.money[1] - 1) < 1e-12);
  assert.equal(fitBank([...inputs].reverse(), 1).weight, -0.5);
});
test('only contextual bank features separate these two labels, while both frozen next-token winners remain cat', () => {
  const models = bankExamples.map(runModel);
  const features = (key) => models.map((m) => m[key].at(-1)[0]);
  assert.deepEqual(fitBank(features('x'), 20).money, [0.5, 0.5]);
  const after = fitBank(features('finalNorm'), 1);
  assert.ok(
    Math.abs(after.weight - (0.7300122169253033 - 0.727105065771494) * 250) <
      1e-10,
  );
  assert.ok(after.money[1] > 0.7 && after.money[0] < 0.3);
  for (const m of models) {
    const p = m.probabilities.at(-1);
    assert.equal(vocabulary[p.indexOf(Math.max(...p))], 'cat');
  }
});
