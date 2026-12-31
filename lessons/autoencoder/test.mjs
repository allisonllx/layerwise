import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decode,
  encode,
  evaluate,
  loss,
  neighbors,
  nights,
  opening,
  reconstruct,
  train,
  withContrast,
} from './model.ts';

const average = { share: 0.5, multiplier: 1 };
const halve = { share: 1, multiplier: 0.5 };

test('the opening average is ambiguous, even though the original is the target', () => {
  assert.equal(encode(opening, 0.5), 6);
  assert.equal(encode([4, 8], 0.5), 6);
  assert.deepEqual(decode(6, 1), [6, 6]);
  assert.equal(loss([8, 4], [6, 6]), 4);
  assert.equal(loss([4, 8], [6, 6]), 4);
  assert.equal(loss([6, 6], [6, 6]), 0);
  assert.equal(reconstruct(opening, halve).error, 0);
  assert.equal(reconstruct([4, 8], halve).error, 18);
  assert.deepEqual(reconstruct([10, 5], halve).output, [10, 5]);
});

test('every slider position obeys the two weight constraints and brightness bounds', () => {
  for (let l = 0; l <= 10; l++) {
    for (let r = 0; r <= 10; r++) {
      for (let i = 0; i <= 4; i++) {
        const code = encode([l, r], i / 4);
        assert.equal(code, r + ((l - r) * i) / 4);
        assert.ok(code >= Math.min(l, r) && code <= Math.max(l, r));
        for (let j = 0; j <= 4; j++) {
          const output = decode(code, j / 4);
          assert.deepEqual(output, [code, (code * j) / 4]);
          assert.ok(output.every((v) => v >= 0 && v <= 10));
          assert.equal(
            loss([l, r], output),
            ((l - code) ** 2 + (r - (code * j) / 4) ** 2) / 2,
          );
        }
      }
      const wide = withContrast([l, r]);
      assert.deepEqual(wide.output, [l, r]);
      assert.equal(wide.code, (l + r) / 2);
      assert.equal(wide.contrast, (l - r) / 2);
    }
  }
});

test('each step takes the best local update, including at boundaries', () => {
  const data = nights['Similar lights'];
  assert.equal(neighbors(data, { share: 0, multiplier: 0 }).length, 4);
  assert.equal(neighbors(data, { share: 0.5, multiplier: 1 }).length, 6);
  assert.equal(neighbors(data, { share: 0.5, multiplier: 0.5 }).length, 9);
  for (const batch of Object.values(nights)) {
    const steps = train(batch);
    assert.equal(steps.length, 5);
    for (const [index, run] of steps.entries()) {
      const next = steps[index + 1] ?? run;
      const scores = neighbors(batch, run.weights);
      assert.equal(next.mean, Math.min(...scores.map((s) => s.mean)));
      assert.ok(
        scores.some(
          (option) =>
            option.weights.share === next.weights.share &&
            option.weights.multiplier === next.weights.multiplier,
        ),
      );
      if (index < steps.length - 1) assert.ok(next.mean < run.mean);
    }
  }
  // A batch of dark windows already has zero loss. No weights should move.
  assert.equal(train([[0, 0]]).length, 1);
});

test('independent full-grid check of both learned rules and unseen codes', () => {
  for (const [batch, expected, optimum] of [
    [nights['Similar lights'], average, 1],
    [nights['Right at half'], halve, 0],
  ]) {
    const run = train(batch).at(-1);
    assert.deepEqual(run.weights, expected);
    assert.equal(run.mean, optimum);
    for (let i = 0; i <= 4; i++) {
      for (let j = 0; j <= 4; j++) {
        const raw = batch.reduce((total, [l, r]) => {
          const n = i * l + (4 - i) * r;
          return total + (4 * n - 16 * l) ** 2 + (j * n - 16 * r) ** 2;
        }, 0);
        const mean = raw / (16 ** 2 * 8);
        assert.ok(mean >= optimum);
        assert.equal(
          evaluate(batch, { share: i / 4, multiplier: j / 4 }).mean,
          mean,
        );
      }
    }
  }
  const samples = evaluate(nights['Similar lights'], average);
  assert.deepEqual(
    samples.rows.map((r) => r.code),
    [2, 2, 8, 8],
  );
  assert.deepEqual(decode(5, 1), [5, 5]);
  assert.equal(evaluate(nights['Similar lights'], halve).mean, 9 / 2 + 7 / 8);
});
