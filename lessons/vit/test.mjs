import assert from 'node:assert/strict';
import test from 'node:test';
import { attend, counts, flight, patches, picture } from './model.ts';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} ≠ ${b}`);

test('the four disjoint 2 × 2 patches preserve the order of all 16 pixels', () => {
  const probe = [
    [1, 2, 3, 4],
    [5, 6, 7, 8],
    [9, 10, 11, 12],
    [13, 14, 15, 16],
  ];
  assert.deepEqual(patches(probe), [
    { slot: 'A', pixels: [1, 2, 5, 6], colour: 7 },
    { slot: 'B', pixels: [3, 4, 7, 8], colour: 11 },
    { slot: 'C', pixels: [9, 10, 13, 14], colour: 23 },
    { slot: 'D', pixels: [11, 12, 15, 16], colour: 27 },
  ]);
  assert.deepEqual(picture('A'), [
    [1, 1, 0, 0],
    [1, 0, 0, 0],
    [0, 0, -1, -1],
    [0, 0, -1, 0],
  ]);
  assert.deepEqual(flight().tokens, [
    [1, 0],
    [1.5, 1],
    [0, 1],
    [0, -1],
    [-1.5, -1],
  ]);
});

test('a zero query mixes uniformly, a log two match gets twice the share', () => {
  const result = attend(
    [
      [0, 2],
      [5, -4],
    ],
    0,
  );
  assert.deepEqual(result.shares, [0.5, 0.5]);
  assert.deepEqual(result.output, [0, 1]);
  const ratio = attend(
    [
      [1, 0],
      [1 + Math.LN2, 3],
    ],
    0,
  );
  close(ratio.shares[1], 2 / 3);
  close(ratio.output[1], 2);
});

test('class update includes its own key and cancels the two sky values', () => {
  const normalizer = Math.E + 2 + 2 * Math.cosh(1.5);
  const { rows, redScore, blueScore } = flight();
  close(redScore, (2 * Math.sinh(1.5)) / normalizer);
  close(blueScore, -redScore);
  close(rows[0].shares[0], Math.E / normalizer);
  assert.equal(rows[0].contributions[0], 0);
  assert.deepEqual(rows[2].shares, Array(5).fill(0.2));
});

test('swaps reverse the scores, left-right moves preserve them, removing height ties every race', () => {
  const expected = flight('A').redScore;
  for (const slot of ['A', 'B', 'C', 'D']) {
    const scene = flight(slot);
    close(scene.redScore, slot === 'A' || slot === 'B' ? expected : -expected);
    assert.equal(flight(slot, false).guess, 'Tie');
    for (const row of scene.rows) {
      assert.ok(row.shares.every((v) => v > 0 && v < 1));
      close(
        row.shares.reduce((a, b) => a + b),
        1,
      );
      close(
        row.shares[1],
        row.shares[0] * Math.exp(row.matches[1] - row.matches[0]),
      );
    }
  }
});

test('the sunset flips the class only on the fourth pixel', () => {
  for (let n = 0; n <= 4; n++) {
    const scene = flight('A', true, n);
    const light = Math.exp(n / 2);
    close(
      scene.redScore,
      (Math.exp(1.5) + 1 - light - Math.exp(-1.5)) /
        (Math.E + Math.exp(1.5) + 1 + light + Math.exp(-1.5)),
    );
    assert.equal(scene.guess, n < 4 ? 'Red higher' : 'Blue higher');
    assert.equal(scene.pieces[2].colour, n / 2);
  }
});

test('224 pixels per side with the class token and all self-pairs', () => {
  assert.deepEqual(counts(32), {
    across: 7,
    patches: 49,
    tokens: 50,
    pairs: 2500,
  });
  assert.deepEqual(counts(16), {
    across: 14,
    patches: 196,
    tokens: 197,
    pairs: 38809,
  });
  assert.deepEqual(counts(8), {
    across: 28,
    patches: 784,
    tokens: 785,
    pairs: 616225,
  });
});
