import { estimate, proposals, verify } from './model.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
test('first disagreement, invalid suffix and all-match bonus', () => {
  const e = verify(proposals.Early),
    l = verify(proposals.Late),
    n = verify(proposals.None);
  assert.equal(e.kept, 0);
  assert.deepEqual(e.output, ['cat']);
  assert.equal(e.discarded, 4);
  assert.equal(l.kept, 2);
  assert.equal(l.target[4], 'door');
  assert.deepEqual(l.output, ['cat', 'sat', 'on']);
  assert.equal(l.discarded, 2);
  assert.deepEqual(n.output, ['cat', 'sat', 'on', 'the', 'mat']);
  assert.equal(n.discarded, 0);
  assert.deepEqual(verify([]).output, ['cat']);
  assert.deepEqual(verify(proposals.Late.slice(0, 3)).output, l.output);
});
test('known speedups and break even', () => {
  assert.equal(estimate(4, 0, 0.25, 0).speed, 0.5);
  assert.equal(estimate(4, 1, 0.25, 0).speed, 2.5);
  assert.equal(estimate(1, 0.5, 0.25, 0.25).speed, 1);
  assert.equal(estimate(2, 0.5, 0.1, 0.15).speed, 1.75 / 1.5);
});
test('compare with explicit probability of rejecting at each position', () => {
  for (let k = 1; k <= 8; k++)
    for (let i = 0; i <= 100; i++) {
      const p = i / 100;
      let expected = (k + 1) * p ** k;
      for (let j = 0; j < k; j++) expected += p ** j * (1 - p) * (j + 1);
      const r = estimate(k, p, 0.4, 0.25);
      assert.ok(Math.abs(expected - r.tokens) < 1e-12);
      assert.ok(Math.abs(expected / (1 + k * 0.65) - r.speed) < 1e-12);
    }
});
