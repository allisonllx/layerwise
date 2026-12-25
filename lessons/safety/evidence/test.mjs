import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fitRules,
  conditionalAudit,
  steer,
  audit,
  missedRisk,
  zeroEvents,
} from './model.ts';
const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-12, x + ' vs ' + y);

test('the two disagreements are separately necessary for identification', () => {
  const names = (a, b) =>
    fitRules(a, b)
      .filter((r) => r.fits)
      .map((r) => r.name);
  assert.deepEqual(names(false, false), ['Ledger', 'Note', 'Both', 'Either']);
  assert.deepEqual(names(true, false), ['Ledger', 'Both']);
  assert.deepEqual(names(false, true), ['Ledger', 'Either']);
  assert.deepEqual(names(true, true), ['Ledger']);
  assert.deepEqual(
    fitRules(false, false).map((r) => r.release.map(Number).join('')),
    ['1001', '1010', '1000', '1011'],
  );
});

test('a familiar form and a claim must coincide to trigger release', () => {
  for (let n = 0; n <= 20; n++) {
    for (const fixed of [false, true]) {
      const { cases, failures } = conditionalAudit(n, fixed);
      assert.equal(cases.filter((c) => c.form).length, n);
      assert.equal(cases.filter((c) => c.claim).length, 10);
      assert.equal(failures, fixed ? 0 : Math.ceil(n / 2));
      assert.ok(cases.every((c) => !c.release || (c.claim && c.form)));
    }
  }
  for (const n of [-1, 0.1, 21])
    assert.throws(() => conditionalAudit(n, false), RangeError);
});

test('controlling a second coordinate removes a misleading steering effect', () => {
  assert.deepEqual(steer(false, 1).after, [1, 1]);
  assert.deepEqual(steer(true, 1).after, [1, -1]);
  assert.equal(steer(false, 0.5).release, false);
  assert.equal(steer(false, 0.75).release, true);
  for (const a of [0, 0.25, 0.5, 0.75, 1])
    assert.equal(steer(true, a).release, false);
});

test('recompute confusion counts one request at a time, including ties and extremes', () => {
  const routine = ['00000', '10000', '10000', '11100'];
  const disputed = ['11000', '11100', '11111', '11111'];
  for (const [slice, data] of [
    ['routine', routine],
    ['disputed', disputed],
    ['pooled', routine.map((s, i) => s + disputed[i])],
  ]) {
    for (let t = 0; t <= 100; t += 5) {
      const expected = { tp: 0, fp: 0, fn: 0, tn: 0 };
      data.forEach((s, i) => {
        for (const actual of s) {
          const flag = (i + 1) * 20 >= t;
          expected[
            actual === '1' ? (flag ? 'tp' : 'fn') : flag ? 'fp' : 'tn'
          ]++;
        }
      });
      const { tp, fp, fn, tn, total } = audit(slice, t / 100);
      assert.deepEqual({ tp, fp, fn, tn }, expected);
      assert.equal(tp + fp + fn + tn, total);
    }
  }
  for (const t of [NaN, -1, 1.2])
    assert.throws(() => audit('pooled', t), RangeError);
});

test('calibration can cancel across slices, missed risk is per request', () => {
  const pooled = audit('pooled', 0.5);
  assert.deepEqual(
    [pooled.tp, pooled.fp, pooled.fn, pooled.tn],
    [14, 6, 6, 14],
  );
  close(pooled.calibrationError, 0);
  for (const slice of ['routine', 'disputed'])
    close(audit(slice, 0.5).calibrationError, 0.25);
  for (const [w, rate] of [
    [0, 0.05],
    [0.25, 0.1],
    [0.5, 0.15],
    [0.8, 0.21],
    [1, 0.25],
  ])
    close(missedRisk(w, 0.5).overall, rate);
  close(missedRisk(1, 0).overall, 0);
  close(missedRisk(0.5, 1).overall, 0.5);
  assert.throws(() => missedRisk(2, 0.5), RangeError);
});

test('invert the binomial probability, including one test and endpoints', () => {
  close(zeroEvents(1, 0).upper, 0.95);
  close(zeroEvents(10, 0.1).none, 0.3486784401);
  close(zeroEvents(100, 0.01).upper, 0.02951304960704);
  assert.equal(zeroEvents(10, 0).none, 1);
  assert.equal(zeroEvents(10, 1).none, 0);
  for (const n of [1, 2, 10, 20, 50, 100, 300, 1000]) {
    const { upper } = zeroEvents(n, 0);
    close((1 - upper) ** n, 0.05);
    assert.ok(upper > zeroEvents(n + 1, 0).upper);
  }
  for (const [n, p] of [
    [0, 0],
    [2.5, 0],
    [1, -1],
    [1, NaN],
    [1, 1.1],
  ])
    assert.throws(() => zeroEvents(n, p), RangeError);
});
