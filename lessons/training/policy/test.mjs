import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sample,
  sigmoid,
  expectation,
  splitKL,
  regularized,
  critic,
  clipped,
  group,
  audit,
  train,
  logit,
} from './model.ts';
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' vs ' + b);
const diff = (fn, x) => (fn(x + 1e-5) - fn(x - 1e-5)) / 2e-5;
test('terminal verifier and detached advantages give the sampled policy gradient', () => {
  for (const y of [false, true])
    for (const b of [0, 0.3, 1])
      for (const z of [-2, 0, 1.75]) {
        const r = sample(z, y, b);
        assert.equal(r.reward, y ? 1 : 0);
        near(
          r.grad,
          diff((x) => sample(x, y, b).loss, z),
        );
        near(r.after, sigmoid(z - r.grad));
      }
  near(sample(0, true, 0.5).next, 0.25);
  near(sample(0, false, 0).next, 0);
  near(sample(0, false, 0.5).next, 0.25);
});
test('weighted mean is baseline independent, variance need not be', () => {
  near(expectation(0, 0.5).variance, 0);
  near(expectation(0, 0).variance, 0.0625);
  for (const b of [0, 0.25, 0.9, 1])
    near(expectation(Math.log(3), b).grad, -3 / 16);
});
test('exact forward KL pulls toward reference and can reverse reward', () => {
  const z = Math.log(3),
    r = regularized(z, 0.5, 2);
  near(r.kl, 0.75 * Math.log(1.5) + 0.25 * Math.log(0.5));
  assert.ok(r.grad > 0);
  for (const q of [0.1, 0.5, 0.9])
    for (const beta of [0, 1, 2]) {
      near(
        regularized(z, q, beta).grad,
        diff((x) => regularized(x, q, beta).loss, z),
      );
      near(regularized(logit(q), q, beta).kl, 0);
    }
});
test('critic regression uses pre-update value and correct descent direction', () => {
  const r = critic(0.25, 1, 0.5);
  near(r.next, 0.625);
  near(r.loss, 9 / 32);
  near(
    r.grad,
    diff((v) => critic(v, 1, 0.5).loss, 0.25),
  );
  near(critic(1, 0, 1).next, 0);
});
test('PPO only flattens the improving side, including for a negative advantage', () => {
  const z = Math.log(3);
  near(clipped(z, 0.5, true, 1, 0.2).ratio, 1.5);
  near(clipped(z, 0.5, true, 1, 0.2).loss, -1.2);
  near(clipped(z, 0.5, false, -1, 0.2).loss, 0.8);
  for (const y of [true, false])
    for (const a of [-1, 0.5])
      for (const v of [-z, 0, z]) {
        const r = clipped(v, 0.5, y, a, 0.2);
        near(
          r.grad,
          diff((x) => clipped(x, 0.5, y, a, 0.2).loss, v),
        );
        assert.equal(r.flat, v > 0 === (y === a > 0) && v !== 0);
      }
});
test('probability to actor score at the default point and both clipping boundaries', () => {
  for (const four of [true, false]) {
    const advantage = four ? 0.5 : -0.5;
    const slope = (p) => clipped(logit(p), 0.5, four, advantage, 0.2).grad;
    // For 4 the ratio is 2p, for 5 it is 2(1-p). Both give -p(1-p).
    near(slope(0.55), -0.2475);
    near(sigmoid(logit(0.55) - slope(0.55)), 11 / (11 + 9 * Math.exp(-0.2475)));
    near(slope(0.6), -0.24);
    near(slope(0.65), 0);
    near(slope(0.2), -0.16);
  }
});

test('GRPO population deviation, centring, identical rewards and per-sample reference correction', () => {
  const ys = [true, false, false, false];
  const g = group(0, ys, true, 0);
  near(g.avg, 0.25);
  near(g.sd, Math.sqrt(3) / 4);
  near(g.entries[0].advantage, Math.sqrt(3));
  near(g.entries[2].advantage, -1 / Math.sqrt(3));
  near(g.grad, -Math.sqrt(3) / 4);
  near(group(0, ys, false, 0).grad, -3 / 16);
  for (let n = 0; n <= 4; n++)
    for (const norm of [false, true])
      for (const z of [-1, 0.2, 1]) {
        const a = ys.map((_, i) => i < n),
          r = group(z, a, norm, 0.1);
        if (n === 0 || n === 4) near(r.pg, 0);
        near(
          r.grad,
          diff((x) => group(x, a, norm, 0.1).loss, z),
        );
      }
  const t = 2 / 3;
  near(group(logit(0.75), ys, true, 1).entries[0].k, t - Math.log(t) - 1);
});
test('exact proxy updates improve score but can harm correctness', () => {
  for (const bonus of [0, 1, 2, 3]) {
    const log = train(30, bonus);
    for (const [i, s] of log.entries()) {
      near(
        s.dw,
        diff((x) => audit(x, s.b, bonus).score, s.w),
      );
      near(
        s.db,
        diff((x) => audit(s.w, x, bonus).score, s.b),
      );
      near(s.correct + s.held, 1);
      if (i) assert.ok(s.score >= log[i - 1].score);
    }
  }
  assert.ok(train(20, 2)[20].correct < train(0, 2)[0].correct);
  assert.ok(train(20, 0)[20].held < 0.2);
});

test('KL direction selects the averaging distribution and the gradient', () => {
  const a = splitKL(0.8, 0.5),
    b = splitKL(0.5, 0.8);
  near(a.total, 0.8 * Math.log(1.6) + 0.2 * Math.log(0.4));
  near(b.total, Math.log(1.25));
  assert.ok(a.rows[1].term < 0 && a.total > 0);
  assert.throws(() => splitKL(0.5, 0), RangeError);
  for (let i = 1; i < 20; i++)
    for (let j = 1; j < 20; j++) {
      const z = logit(i / 20),
        q = j / 20;
      const a = splitKL(i / 20, q);
      assert.ok(a.total >= -1e-14);
      if (i === j) near(a.total, 0);
      near(
        diff((v) => splitKL(sigmoid(v), q).total, z),
        regularized(z, q, 1).penaltyGrad,
      );
      near(
        diff((v) => splitKL(q, sigmoid(v)).total, z),
        i / 20 - q,
      );
    }
});
