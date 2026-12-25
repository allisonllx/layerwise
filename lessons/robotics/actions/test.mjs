import assert from 'node:assert/strict';
import test from 'node:test';
import {
  blocked,
  decode,
  execute,
  ground,
  lower,
  noise,
  refine,
  routes,
  transfer,
  upper,
} from './model.ts';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, a + ' vs ' + b);

test('the least-squares route minimises error, even through the trolley', () => {
  for (let n = 0; n <= 20; n++) {
    const demos = Array.from({ length: 20 }, (_, i) => (i < n ? upper : lower));
    const r = routes(n / 20, 0.49);
    r.mean.forEach((v, i) => near(v, demos.reduce((s, d) => s + d[i], 0) / 20));
    const empirical = (route) =>
      demos
        .flatMap((d) => d.map((v, i) => (v - route[i]) ** 2))
        .reduce((s, x) => s + x, 0) / 140;
    near(r.meanLoss, empirical(r.mean));
    near(r.sampleLoss, empirical(r.sample));
    assert.ok(r.meanLoss <= r.sampleLoss + 1e-12);
    assert.equal(blocked(r.sample), false);
    assert.equal(blocked(r.mean), n >= 5 && n <= 15);
  }
  assert.deepEqual(routes(0.5, 0.5).sample, lower);
  assert.equal(blocked([0, 0, 0.5, -0.5, 0.5, 0, 0]), true);
  assert.equal(blocked([0, 0, -0.21, -0.2, -0.3, 0, 0]), true);
});

test('conditional means match independent Gaussian likelihoods and coupled-noise updates', () => {
  for (const method of ['Diffusion', 'Flow'])
    for (const seed of Object.keys(noise))
      for (const steps of [1, 4, 8]) {
        const { paths, estimates } = refine(method, seed, steps);
        assert.equal(paths.length, steps + 1);
        const a = (u) => (method === 'Flow' ? u : Math.sin((Math.PI * u) / 2));
        const b = (u) => (method === 'Flow' ? 1 - u : Math.sqrt(1 - a(u) ** 2));
        estimates.forEach(({ probability, clean }, i) => {
          const u = i / steps;
          const v = (i + 1) / steps;
          const likelihood = (route) =>
            Math.exp(
              -paths[i].reduce(
                (s, x, j) => s + ((x - a(u) * route[j]) / (0.25 * b(u))) ** 2,
                0,
              ) / 2,
            );
          const p = likelihood(upper) / (likelihood(upper) + likelihood(lower));
          near(probability, p);
          clean.forEach((mean, j) => {
            near(mean, p * upper[j] + (1 - p) * lower[j]);
            const residual = (paths[i][j] - a(u) * mean) / b(u);
            near(paths[i + 1][j], a(v) * mean + b(v) * residual);
          });
        });
        assert.equal(blocked(paths.at(-1)), seed === 'Tie' || steps === 1);
        for (const y of paths.flat())
          assert.ok(Math.abs(y) < 0.57, 'drawing bounds at ' + y);
      }
});

test('replanning absorbs the nudge on the next query, serial latency adds once per query', () => {
  for (let horizon = 1; horizon <= 8; horizon++)
    for (let d = 0; d <= 32; d += 4)
      for (const ms of [0, 120, 300]) {
        const { moves, queries, time, rate } = execute(horizon, ms, d / 100);
        assert.equal(queries, Math.ceil(8 / horizon));
        assert.equal(time, 2000 + ms * queries);
        near(rate, 8000 / time);
        const correctedAt = Math.ceil(2 / horizon) * horizon + 1;
        const ys = moves.map((m) => m.y);
        assert.equal(blocked(ys), horizon > 2 && d >= 20);
        moves.forEach((m, i) => {
          near(m.arrival, (i === 0 ? 0 : ys[i - 1]) + m.delta);
          const drift = i + 1 >= 2 && i + 1 < correctedAt ? d / 100 : 0;
          near(m.y, (upper[i] ?? 0) - drift);
        });
      }
});

test('a swapped sign reverses the target while occlusion withholds it', () => {
  for (const sign of ['Star', 'Ring']) {
    const x = sign === 'Star' ? -120 : 120;
    assert.equal(ground(sign, 'Original').target, x);
    assert.equal(ground(sign, 'Swapped').target, -x);
    assert.equal(ground(sign, 'Covered').target, undefined);
  }
});

test('tokens decode in range, greedily minimise residual per command and condition on the prefix', () => {
  for (const levels of [3, 5, 11, 21])
    for (const goal of [-120, 120])
      for (let start = -80; start <= 80; start += 5) {
        const { tokens, spacing } = decode(goal, start, levels);
        const alphabet = Array.from(
          { length: levels },
          (_, i) => -50 + (100 * i) / (levels - 1),
        );
        let x = start;
        tokens.forEach(({ token, requested, delta, x: position }, i) => {
          near(requested, (goal - x) / (4 - i));
          near(alphabet[token], delta);
          assert.ok(
            alphabet.every(
              (v) =>
                Math.abs(v - requested) + 1e-12 >= Math.abs(delta - requested),
            ),
          );
          x += delta;
          near(x, position);
        });
        assert.ok(Math.abs(x - goal) <= spacing / 2);
      }
  assert.deepEqual(
    decode(120, 0, 5).tokens.map((t) => t.delta),
    [25, 25, 25, 50],
  );
  assert.deepEqual(
    decode(-120, 0, 5).tokens.map((t) => t.token),
    [1, 1, 1, 0],
  );
});

test('the same normalised command can move different distances and clipping can leave a deficit', () => {
  for (const style of ['Steady', 'Slow finish'])
    for (let limit = 20; limit <= 80; limit += 5) {
      const { sequence, end } = transfer(style, limit, true);
      for (const move of sequence)
        assert.ok(move.delta >= 0 && move.delta <= limit);
      near(
        end,
        style === 'Steady'
          ? Math.min(120, 4 * limit)
          : 2 * Math.min(40, limit) + Math.min(25, limit) + 15,
      );
      near(transfer(style, limit, false).end, (120 * limit) / 50);
    }
});
