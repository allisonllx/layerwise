import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generation, footprint, clock } from './model.ts';

test('The first emitted token is fed back only on the second pass', () => {
  assert.equal(generation(0, true).emitted, 'bank');
  assert.equal(generation(0, true).stored, 6);
  assert.equal(generation(1, true).inputs.at(-1), 'bank');
  assert.equal(generation(1, true).reused, 6);
  assert.equal(generation(5, true).processed, 11);
  assert.equal(generation(5, false).processed, 6 + 7 + 8 + 9 + 10 + 11);
  for (let i = 0; i < 6; i++) {
    const fast = generation(i, true),
      slow = generation(i, false);
    assert.deepEqual(fast.inputs, slow.inputs);
    assert.equal(fast.emitted, slow.emitted);
    assert.equal(slow.stored, 0);
    assert.equal(fast.stored, fast.inputs.length);
    assert.equal(fast.inputs.length - fast.reused, i === 0 ? 6 : 1);
  }
});
test('KV payload scales by heads and positions', () => {
  assert.deepEqual(footprint(8192, 8), {
    bytesPerToken: 131072,
    usedMiB: 1024,
    remainingMiB: 0,
  });
  assert.equal(footprint(1024, 1).usedMiB, 16);
  assert.equal(footprint(16384, 32).remainingMiB, -7168);
});
test('A single output has no gap. A 4 ms weight read hides 2.56 ms of arithmetic.', () => {
  const one = clock(128, 1, 0, 200);
  assert.equal(one.gap, null);
  assert.equal(one.rate, 250);
  assert.equal(one.ttft, 4);
  assert.equal(clock(200, 1, 0, 200).computeMs, 4);
  const run = clock(500, 3, 2, 200);
  assert.deepEqual(run.times, [12, 16, 20]);
  assert.equal(run.rate, 150);
  assert.equal(clock(500, 3, 40, 200).gap, 4);
  assert.equal(clock(1024, 12, 40, 100).times.length, 12);
});
