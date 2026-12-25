import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advance,
  correct,
  drive,
  forward,
  inverse,
  mapAisle,
  particles,
  predict,
  transform,
  traverse,
} from './model.ts';

function close(a, b, epsilon = 1e-10) {
  assert.ok(Math.abs(a - b) < epsilon, `${a} should be near ${b}`);
}

test('frames preserve length and invert after subtracting the base position', () => {
  const origin = { x: -0.4, y: 0 };
  const p = { x: 0.6, y: 0.4 };
  const world = transform(p, origin, 90);
  close(world.x, -0.8);
  close(world.y, 0.6);
  for (let heading = -180; heading <= 180; heading += 15) {
    const moved = transform(p, { x: 0.7, y: -0.1 }, heading);
    const delta = { x: moved.x - 0.7, y: moved.y + 0.1 };
    close(delta.x ** 2 + delta.y ** 2, 0.52);
    const local = transform(delta, { x: 0, y: 0 }, -heading);
    close(local.x, p.x);
    close(local.y, p.y);
  }
});

test('forward kinematics rotates the forearm relative to the upper arm', () => {
  const { tip, elbow } = forward(90, -90);
  close(elbow.x, 0);
  close(elbow.y, 0.6);
  close(tip.x, 0.4);
  close(tip.y, 0.6);
  for (let q1 = -180; q1 <= 180; q1 += 5) {
    for (let q2 = -180; q2 <= 180; q2 += 5) {
      const { tip, elbow } = forward(q1, q2);
      close(Math.hypot(elbow.x, elbow.y), 0.6);
      close(Math.hypot(tip.x - elbow.x, tip.y - elbow.y), 0.4);
      close(
        tip.x ** 2 + tip.y ** 2,
        0.52 + 0.48 * Math.cos((q2 * Math.PI) / 180),
      );
    }
  }
});

test('both inverse branches solve the target grid or minimise the radial miss', () => {
  for (const x of [-0, 0])
    for (const y of [-0, 0])
      for (const bend of [-1, 1]) {
        const { q1, q2 } = inverse({ x, y }, bend);
        close(forward(q1, q2).tip.x, 0.2);
      }
  for (let ix = -32; ix <= 32; ix++) {
    for (let iy = -22; iy <= 22; iy++) {
      const x = ix / 20,
        y = iy / 20;
      const radius = Math.hypot(x, y);
      const squared = ix ** 2 + iy ** 2;
      for (const sign of [-1, 1]) {
        const { q1, q2, reachable, single } = inverse({ x, y }, sign);
        assert.equal(reachable, squared >= 16 && squared <= 400);
        if (reachable) assert.equal(single, squared === 16 || squared === 400);
        assert.ok(q2 * sign >= 0);
        const { tip } = forward(q1, q2);
        close(
          Math.hypot(tip.x - x, tip.y - y),
          Math.max(0, 0.2 - radius, radius - 1),
        );
      }
    }
  }
});

test('cart integration matches the analytic trajectory and an impulse at 1 s', () => {
  const once = advance({ x: 0.1, v: 0.5 }, -2);
  close(once.v, 0.3);
  close(once.x, 0.14);
  for (const push of [0, 0.3, 0.5]) {
    const open = drive({ kind: 'tracking', feedback: false, push }).trace;
    const closed = drive({ kind: 'tracking', feedback: true, push }).trace;
    for (const [i, s] of open.entries()) {
      const t = i / 10;
      const target = t < 1 ? (t * t) / 2 : t < 2 ? 1 - (2 - t) ** 2 / 2 : 1;
      close(s.target, target);
      close(s.x, target + push * Math.max(0, t - 1));
      close(s.error, -push * Math.max(0, t - 1));
      assert.ok(Math.abs(closed[i].force) <= 2);
      close(
        closed[i].request,
        s.force +
          4 * closed[i].error +
          4 * ((t < 1 ? t : t < 2 ? 2 - t : 0) - closed[i].v),
      );
    }
    close(closed.at(-1).x, 1, 0.001);
    if (push === 0.3) close(closed[10].force, -2);
  }
});

test('PID applies the old integral, clamps the actuator and experiences a separate slope force', () => {
  for (const [p, i, d] of [
    [4, 0, 1],
    [4, 0, 4],
    [4, 2, 4],
    [1, 6, 0],
    [10, 6, 8],
  ]) {
    const { trace, overshoot } = drive({ kind: 'pid', p, i, d });
    for (const [index, s] of trace.entries()) {
      const area =
        trace.slice(0, index).reduce((sum, item) => sum + (1 - item.x), 0) / 10;
      close(s.request, p * (1 - s.x) + i * area - d * s.v);
      close(s.force, Math.max(-2, Math.min(2, s.request)));
      if (index) {
        const prev = trace[index - 1];
        close((s.v - prev.v) * 10, prev.force - 0.4);
        close((s.x - prev.x) * 10, (prev.v + s.v) / 2);
      }
    }
    close(overshoot, Math.max(0, ...trace.map((s) => -s.error)));
    if (p === 4 && d === 4 && i === 0) close(trace.at(-1).x, 0.9, 0.001);
    if (p === 4 && d === 4 && i === 2) close(overshoot, 0.279, 0.001);
  }
});

// Independent MPC oracle. Generate base-three strings and compute x[k]
// by superposing all previous piecewise-constant forces, no recursion.
test('MPC chooses a minimum-cost first action and longer previews brake earlier here', () => {
  const x = 0.47,
    v = 1.11;
  for (const limit of [1, 2, 3]) {
    for (let horizon = 1; horizon <= 6; horizon++) {
      const minByAction = new Map();
      for (let n = 0; n < 3 ** horizon; n++) {
        const forces = Array.from(
          n.toString(3).padStart(horizon, '0'),
          (c) => (Number(c) - 1) * limit,
        );
        let cost = 0;
        for (let k = 1; k <= horizon; k++) {
          const displacement = forces
            .slice(0, k)
            .reduce((s, f, j) => s + (f * (k - j - 0.5)) / 100, 0);
          cost += (x + (v * k) / 10 + displacement - 1) ** 2;
        }
        minByAction.set(
          forces[0],
          Math.min(minByAction.get(forces[0]) ?? Infinity, cost),
        );
      }
      const best = predict({ x, v }, horizon, limit);
      close(best.cost, Math.min(...minByAction.values()));
      close(best.cost, minByAction.get(best.action));
      const run = drive({ kind: 'mpc', horizon, limit });
      assert.ok(run.trace.every((s) => [0, limit, -limit].includes(s.force)));
      assert.ok(run.brake > 0);
      if (limit === 2 && horizon === 1) {
        close(run.trace[10].x, 1);
        close(run.trace[10].v, 2);
        close(run.overshoot, 1);
      }
      if (limit === 2 && horizon === 6) {
        assert.equal(run.brake, 8);
        close(run.overshoot, 0.12);
      }
    }
  }
});

test('Kalman update matches inverse variance weighting including perfect readings', () => {
  for (const p of [0.0064, 0.04, 0.09])
    for (const r of [0.0025, 0.04, 0.36]) {
      const result = correct(2, p, 2.8, r);
      close(result.x, (2 / p + 2.8 / r) / (1 / p + 1 / r));
      close(result.variance, 1 / (1 / p + 1 / r));
      assert.ok(result.gain > 0 && result.gain < 1);
    }
  assert.equal(correct(1, 0.1, 2, 0).x, 2);
  assert.equal(correct(1, 0, 2, 0.1).x, 1);
});

test('wheel drift accumulates, gaps only propagate and assumed noise leaves observations fixed', () => {
  for (const slip of [0, 10, 25]) {
    const blocked = traverse(slip, 0.2, true);
    const clear = traverse(slip, 0.2, false);
    const trusted = traverse(slip, 0.05, true);
    close(blocked.at(-1).wheel - blocked.at(-1).truth, (6 * slip) / 100);
    for (let t = 1; t <= 12; t++) {
      close(blocked[t].prediction, blocked[t - 1].x + 0.5);
      assert.equal(blocked[t].tag, trusted[t].tag);
      if (t >= 5 && t <= 8) {
        assert.equal(blocked[t].tag, null);
        close(blocked[t].gain, 0);
        close(blocked[t].variance, blocked[t - 1].variance + 0.0064);
        close(blocked[t].x, blocked[t].prediction);
      } else {
        assert.ok(blocked[t].variance < blocked[t].prior);
      }
    }
    assert.ok(blocked[9].gain > clear[9].gain);
    assert.ok(trusted[9].gain > blocked[9].gain);
  }
});

test('particle weights normalise and retain symmetric modes before a known tag resolves the ambiguity', () => {
  for (let k = 3; k <= 20; k++) {
    const sd = k * 0.05;
    const a = particles(sd, false),
      b = particles(sd, true);
    close(a.mean, 3);
    close(a.samples[6].weight, a.samples[18].weight);
    assert.ok(a.samples[6].weight > a.samples[12].weight);
    assert.ok(b.right > 0.99);
    for (const { samples } of [a, b]) {
      close(
        samples.reduce((s, p) => s + p.weight, 0),
        1,
      );
      assert.equal(
        samples.reduce((s, p) => s + p.copies, 0),
        25,
      );
      for (const p of samples) {
        assert.ok(p.weight >= 0 && p.weight < 1);
        assert.ok(Math.abs(p.weight * 25 - p.copies) <= 1);
        assert.ok(p.copies <= 17);
      }
    }
  }
});

test('loop closure satisfies both anchors and spreads residuals optimally across equally weighted edges', () => {
  for (const bias of [0, 0.05, 0.1, 0.15, 0.2]) {
    const free = mapAisle(bias, null);
    close(free.poses[8].x, 8 * bias);
    close(free.landmark, 4.5 + 4 * bias);
    for (const end of [0, 2]) {
      const { poses, landmark } = mapAisle(bias, end);
      close(poses[0].x, 0);
      close(poses[8].x, end);
      close(landmark, 4.5 + end / 2);
      // Vanishing derivative of least squares at each free pose.
      for (let i = 1; i < 8; i++) {
        const residual = (j) =>
          poses[j].x - poses[j - 1].x - ((j <= 4 ? 1 : -1) + bias);
        close(residual(i), residual(i + 1));
      }
    }
  }
});
