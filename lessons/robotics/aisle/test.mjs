import test from 'node:test';
import assert from 'node:assert/strict';
import { camera, compareImages, forecast, imagine } from './experiments.ts';
import {
  contact,
  defaults,
  evaluate,
  examples,
  fit,
  floor,
  ideal,
  inverse,
  move,
  plan,
  rollout,
  score,
  simulate,
  start,
  wilson,
} from './model.ts';

function close(a, b, tol = 1e-9) {
  assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);
}

test('Lighting, location and area are distinct prediction targets', () => {
  const image = camera(3, 0);
  for (let light = 0; light <= 80; light += 5) {
    for (let row = 0; row <= 6; row++) {
      const b = camera(row, light);
      assert.ok(b.every((p) => Number.isInteger(p) && p >= 0 && p <= 255));
      const r = compareImages(image, b);
      close(r.areaError, 0);
      close(r.rowError, Math.abs(row - 3));
      if (row === 3) close(r.mae, (92 * light) / 96);
    }
  }
});
test('Fitted residuals are orthogonal to both regressors, inverse respects authority', () => {
  for (let cm = -8; cm <= 8; cm++) {
    const rows = examples(cm / 100),
      model = fit(rows);
    close(model.drift, 0.04 + cm / 100);
    close(model.gain, 0.8);
    const residuals = rows.map((r) => r.dy - move(start, r.a, model).y);
    close(
      residuals.reduce((s, y) => s + y, 0),
      0,
    );
    close(
      residuals.reduce((s, y, i) => s + rows[i].a * y, 0),
      0,
    );
    for (let i = -50; i <= 50; i++) {
      const a = inverse(i / 100, model);
      assert.ok(Math.abs(a) <= 0.5);
      close(
        move(start, a, model).y,
        Math.min(model.drift + 0.4, Math.max(model.drift - 0.4, i / 100)),
      );
    }
  }
  assert.throws(
    () =>
      fit([
        { a: 1, dy: 1 },
        { a: 1, dy: 2 },
      ]),
    RangeError,
  );
});
test('Constant bias accumulates once per tick, kicks are bounded and reproducible', () => {
  for (const bias of [-0.06, 0, 0.06]) {
    const f = forecast(bias, false, 1);
    const noisy = forecast(bias, true, 3);
    assert.deepEqual(noisy, forecast(bias, true, 3));
    assert.notDeepEqual(noisy.actual, forecast(bias, true, 4).actual);
    f.actual.forEach((p, i) => {
      close(p.x, i / 2);
      close(p.y, 0.04 * i);
      close(f.predicted[i].y - p.y, bias * i);
      if (i > 0)
        close(Math.abs(noisy.actual[i].y - noisy.actual[i - 1].y - 0.04), 0.02);
    });
  }
});
test('Swept contact includes walls, corners and floating point tangencies', () => {
  for (const s of [-1, 1]) {
    const edge = contact(
      { x: 2.5, y: s * 0.8 },
      { x: 3, y: s * (0.6 + Number.EPSILON) },
      defaults,
    );
    close(edge.x, 3);
    assert.ok(
      contact(start, { x: 0.5, y: s * (2 - Number.EPSILON) }, defaults),
    );
    assert.equal(
      contact({ x: 2.5, y: s * 0.601 }, { x: 3, y: s * 0.601 }, defaults),
      null,
    );
    close(
      contact({ x: 3, y: s * 0.7 }, { x: 3.5, y: s * 0.5 }, defaults).x,
      3.25,
    );
    assert.ok(contact({ x: 4, y: s * 0.6 }, { x: 4.5, y: s * 0.8 }, defaults));
    assert.ok(
      contact({ x: 3, y: s * 0.7 }, { x: 3.5, y: s * 0.7 }, defaults, 0.12),
    );
  }
  const hit = contact({ x: 2, y: 0 }, { x: 5, y: 0 }, defaults);
  assert.deepEqual(hit, { x: 3, y: 0 });
  const missed = simulate({
    ...defaults,
    actual: ideal,
    model: fit(examples(0.02)),
    horizon: 10,
    feedback: false,
    trolley: -0.4,
    radius: 0.5,
    goal: -1,
  });
  assert.equal(missed.outcome, 'Contact');
  close(missed.final.x, 5);
});
test('Commands stay fixed in stress cases and cost uses worst feasible rollout', () => {
  for (const horizon of [1, 5, 6, 8, 12, 16])
    for (const spread of [0, 0.05]) {
      const cfg = { ...defaults, horizon, spread };
      const { candidates, best } = plan(start, cfg);
      assert.equal(candidates.length, 5);
      for (const c of candidates) {
        assert.ok(c.actions.every((x) => Math.abs(x) <= 0.5));
        assert.equal(c.actions.length, horizon);
        const sum = c.actions.reduce((s, x) => s + x, 0);
        const effort = c.actions.reduce((s, x) => s + Math.abs(x), 0);
        close(c.points.at(-1).y, 0.8 * sum + 0.04 * horizon);
        close(
          c.cost,
          Math.abs(0.8 * sum + 0.04 * horizon) +
            spread * horizon +
            0.2 * effort,
        );
        assert.equal(
          c.blocked,
          [-spread, 0, spread].some(
            (v) =>
              score(
                rollout(start, c.actions, { ...floor, drift: floor.drift + v }),
                c.actions,
                cfg,
              ).blocked,
          ),
        );
        if (!c.blocked) assert.ok(c.cost >= best.cost - 1e-9);
      }
    }
  assert.equal(plan(start, defaults).best.route, 'Upper');
  close(plan(start, defaults).best.cost, 1.115);
  assert.equal(plan(start, { ...defaults, spread: 0.05 }).best.route, 'Wide ↑');
  assert.equal(plan(start, { ...defaults, horizon: 5 }).best.route, 'Direct');
});
test('Open-loop counterexample, feedback recovery and planning failures', () => {
  const cfg = { ...defaults, model: fit(examples(0.06)) };
  assert.equal(simulate({ ...cfg, feedback: false }).outcome, 'Contact');
  assert.equal(simulate(cfg).outcome, 'Delivered');
  assert.equal(simulate({ ...defaults, horizon: 1 }).outcome, 'No route');
  assert.equal(
    simulate({
      ...defaults,
      model: ideal,
      actual: ideal,
      horizon: 16,
      feedback: false,
    }).outcome,
    'Delivered',
  );
});
test('Replay frames follow the displayed command, with no moves after a stop', () => {
  for (const noise of [0, 0.3])
    for (const horizon of [1, 2, 6, 8, 16])
      for (const feedback of [false, true])
        for (const model of [fit(examples(-0.08)), ideal, fit(examples(0.08))])
          for (const guard of [true, false])
            for (const trolley of [null, 0, 0.45]) {
              const cfg = {
                ...defaults,
                noise,
                horizon,
                feedback,
                model,
                guard,
                trolley,
              };
              const { frames, final, outcome } = simulate(cfg);
              assert.ok(frames.length <= 17);
              assert.equal(frames.at(-1).outcome, outcome);
              assert.deepEqual(frames.at(-1).p, final);
              assert.equal(
                outcome === 'Delivered',
                final.x === 8 && Math.abs(final.y) < 0.20000001,
              );
              if (guard) assert.notEqual(outcome, 'Contact');
              frames.forEach((f, i) => {
                assert.ok(Math.abs(f.observed.y - f.p.y) <= noise + 1e-9);
                if (i === frames.length - 1) return;
                assert.equal(f.outcome, undefined);
                const q = frames[i + 1].p;
                const a = f.plan.best.actions[f.index];
                if (feedback || i % horizon === 0) assert.equal(f.index, 0);
                else assert.equal(f.index, i % horizon);
                assert.ok(q.x >= f.p.x && q.x <= f.p.x + 0.5);
                close(q.y - f.p.y, 2 * (q.x - f.p.x) * (0.8 * a + 0.04));
              });
            }
});
test('Imagined objective derivative agrees with symmetric finite differences', () => {
  for (const bias of [-0.06, 0, 0.06])
    for (const goal of [0.8, -0.8]) {
      const {
        history,
        choices: [u, l],
      } = imagine(bias, goal, 20);
      const expected = (w) =>
        (u.imagined * Math.exp(w) + l.imagined) / (1 + Math.exp(w));
      for (const s of history) {
        const w = Math.log(s.p / (1 - s.p));
        close(s.expected, expected(w));
        close(
          s.gradient,
          (expected(w + 0.00001) - expected(w - 0.00001)) / 0.00002,
        );
        if (!bias) close(s.expected, s.actual);
      }
      assert.ok(history.at(-1).expected > history[0].expected);
      if (bias * goal > 0) assert.ok(history.at(-1).actual < history[0].actual);
    }
});
test('Wilson bounds invert the score statistic. All seeded attempts are counted', () => {
  close(wilson(5, 5)[0], 5 / (5 + 1.96 ** 2));
  for (const n of [5, 10, 40, 100])
    for (let i = 0; i <= n; i++) {
      const [lo, hi] = wilson(i, n);
      assert.ok(lo >= 0 && hi <= 1);
      for (const v of [lo, hi])
        close((i / n - v) ** 2, (1.96 ** 2 * v * (1 - v)) / n);
    }
  const cfg = { ...defaults, radius: 0.82, noise: 0.12 };
  const a = evaluate(cfg, 40);
  assert.deepEqual(a.trials.slice(0, 10), evaluate(cfg, 10).trials);
  for (const [key, count] of Object.entries(a.outcomes))
    assert.equal(count, a.trials.filter((v) => v === key).length);
  assert.ok(a.outcomes.Contact > 0);
  assert.equal(evaluate({ ...cfg, guard: true }, 40).outcomes.Contact, 0);
});
