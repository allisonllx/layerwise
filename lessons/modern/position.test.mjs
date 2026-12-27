import test from 'node:test';
import assert from 'node:assert/strict';
import { bands, retained } from './model.ts';
import {
  cat,
  inputAt,
  wholeHead,
  biasComparison,
  bucketShares,
  clueBudget,
  angularGap,
} from './position-model.ts';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, a + ' ≠ ' + b);

test('token row stays fixed and all eight coordinates use the same slot', () => {
  assert.deepEqual(
    inputAt(2, 'Learned'),
    [1.7, -0.9, 0.1, 0.5, -0.6, 0.5, 0.7, 1],
  );
  assert.deepEqual(inputAt(0, 'None'), cat);
  assert.equal(inputAt(6, 'Learned'), undefined);
  assert.equal(inputAt(7, 'Sinusoidal').length, 8);
  assert.deepEqual(inputAt(0, 'Sinusoidal'), [1, 0.5, 0, 1.5, -1, 2, 0.5, 1]);
});
test('one shared bucket changes two logits but preserves their tie', () => {
  assert.deepEqual(biasComparison(2), biasComparison(3));
  const { scores, weights } = bucketShares();
  assert.deepEqual(scores, [2.1, -0.2, -0.2, 1.3, 0]);
  close(weights[1], weights[2]);
  close(weights[0] / weights[3], Math.exp(0.8));
});
test('four-pair rotary head matches independent cross-term expansion', () => {
  for (const gap of [0, 1, 4, 12, 24]) {
    const { scaled } = wholeHead(gap);
    // q·k = 1, and q turned by a quarter turn dotted with k is 3/4.
    const direct = [1, 0.1, 0.01, 0.001].reduce(
      (s, w) => s + Math.cos(gap * w) + 0.75 * Math.sin(gap * w),
      0,
    );
    close(scaled, direct / Math.sqrt(8));
  }
  assert.notEqual(wholeHead(0).scaled, wholeHead(12).scaled);
});
test('worked YaRN blend, fixed NTK powers and a LongRoPE boundary', () => {
  const b = bands(2, 4);
  close(b.cycles, 6.518986469044034);
  close(b.fast, 0.1780318215820656);
  close(b.yarn, 0.003835238661865492);
  [1, 0.05, 0.0025, 0.000125].forEach((speed, i) =>
    close(bands(i, 8).ntk, speed),
  );
  close(retained(4, 3, 4) - retained(3, 3, 4), -5 / 3);
  close(retained(5, 3, 4) - retained(4, 3, 4), 1 / 3);
});
test('a 256 MiB cache at 32 KiB per slot holds precisely the final half of a 4× book', () => {
  assert.deepEqual(clueBudget(4, 256, 'Middle'), {
    first: 8192,
    length: 16384,
    clue: 8192,
    kept: true,
    needed: 512,
  });
  assert.equal(clueBudget(4, 256, 'Opening').kept, false);
  assert.equal(clueBudget(1, 128, 'Opening').kept, true);
  assert.equal(clueBudget(8, 1024, 'Opening').kept, true);
  assert.equal(clueBudget(8, 128, 'End').kept, true);
});

test('PI reduces total rotation but can increase the smaller angle between hands', () => {
  close(angularGap(0), 0);
  close(angularGap(2 * Math.PI), 0);
  close(angularGap(5), 2 * Math.PI - 5);
  close(angularGap(5 / 3), 5 / 3);
  assert.ok(angularGap(5 / 3) > angularGap(5));
  assert.ok(angularGap(1 / 3) < angularGap(1));
});
