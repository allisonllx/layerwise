import test from 'node:test';
import assert from 'node:assert/strict';
import { decoder, normalise, activate, functions } from './flow.ts';
import { depth, delta, linear, route, expertCost } from './model.ts';
function close(a, b) {
  assert.ok(Math.abs(a - b) < 1e-10, a + ' ≠ ' + b);
}
test('bank keeps the attention clue through the skip, even if the local update is zero', () => {
  const r = decoder(0.75, 1);
  assert.deepEqual(r.mid, [1, 0.75]);
  close(r.copy[0], 1 / Math.sqrt(0.781251));
  close(r.out[1], 0.75 + 0.75 / Math.sqrt(0.781251));
  assert.deepEqual(decoder(0.75, -1).out, [1, -0.75]);
  for (const word of [-1, 1]) {
    for (let n = 0; n <= 20; n++) {
      const x = decoder(n / 20, word);
      assert.equal(x.out[0], 1);
      close(x.out[1] - x.update[1], (word * n) / 20);
    }
  }
});
test('RMS and LayerNorm divide the exact displayed intermediate values', () => {
  const rms = normalise([1, 2, 4, 5], false),
    centered = normalise([1, 2, 4, 5], true);
  assert.equal(rms.squares, 46);
  assert.equal(centered.mean, 3);
  assert.equal(centered.squares, 10);
  close(rms.divisor, Math.sqrt(11.500001));
  close(centered.out[0], -2 / Math.sqrt(2.500001));
  for (let d = -5; d <= 5; d++)
    for (let s = 0; s <= 4; s++) {
      const x = [-2, -1, 1, 2].map((i) => i * s + d);
      for (const center of [true, false]) {
        const r = normalise(x, center);
        r.out.forEach((v, i) => close(v, r.values[i] / r.divisor));
        if (center && s === 0) assert.deepEqual(r.out, [0, 0, 0, 0]);
      }
    }
});
test('activation plots agree with Gaussian CDF values and distinguish multipliers', () => {
  for (const [t, cdf] of [
    [-3, 0.00134989803163],
    [-1, 0.15865525393146],
    [0, 0.5],
    [0.5, 0.69146246127401],
    [1, 0.84134474606854],
    [3, 0.99865010196837],
  ]) {
    close(activate('GELU', t, 1), t * cdf);
    close(activate('GEGLU', t, -2), -2 * t * cdf);
  }
  close(activate('SwiGLU', -1, 2), -0.53788284273999);
  for (let i = 0; i <= 240; i++)
    for (const f of functions) {
      const t = i / 40 - 3;
      const masked = activate(f, t, 0);
      if (f === 'GEGLU' || f === 'SwiGLU') close(masked, 0);
      if (f === 'ReLU') close(masked, t > 0 ? t : 0);
      assert.ok(Math.abs(activate(f, t, 2)) <= 6);
    }
  assert.throws(() => activate('GELU', 4, 0), RangeError);
});
test('worked readings distinguish equal sensor weights from equal reading weights', () => {
  const rows = [
    [1, 0],
    [0, 1],
    [1, 0],
  ];
  close(linear(rows, [2, 8, 6], [0.5, 0.5]).output, 16 / 3);
  close(linear(rows, [2, 8, 6], [0.7, 0.3]).output, 8 / 1.7);
  for (let j = 0; j <= 6; j++) {
    const angle = (j * Math.PI) / 12,
      key = [Math.cos(angle), Math.sin(angle)];
    for (let i = 0; i <= 10; i++) {
      const r = delta([2, 8], key, 6, i / 10, [0.5, 1]);
      close(r.after, (key[0] + 8 * key[1]) * (1 - i / 10) + (6 * i) / 10);
    }
  }
});
test('expert A threshold, load counterexample and narrow-path MAC crossover', () => {
  for (const varied of [true, false]) {
    const loads = [0, 0, 0, 0];
    for (let i = 0; i < 12; i++) {
      const row = [1.2 + (varied ? i * 0.12 : 0), 0, 0, 0];
      row[1 + (i % 3)] = 1;
      const r = route(row, 1, [-0.46, 0, 0, 0]);
      loads[r.selected[0]]++;
    }
    assert.deepEqual(loads, varied ? [3, 3, 3, 3] : [0, 4, 4, 4]);
  }
  for (const k of [2, 3]) {
    const r = expertCost(4096, 1024, 2048, k);
    assert.equal(r.latentBytes, 8192 * k);
    assert.equal(r.latentMacs, 16777216 + k * 6291456);
    assert.equal(r.plainMacs > r.latentMacs, k === 3);
  }
});
test('opposite updates can still have different depth weights, but a block can cancel them', () => {
  const history = [
    [1, 0],
    [0, 1],
    [1, 0],
    [-1, 0],
    [0, -1],
    [1, 1],
  ];
  const r = depth(history, [2, 1]);
  assert.ok(r.weights[1] > r.weights[4]);
  close(r.out[1], r.weights[1] - r.weights[4] + r.weights[5]);
  assert.deepEqual(depth(history, [2, 1], 3).groups, [
    [1, 0],
    [0, 1],
    [1, 0],
  ]);
});
