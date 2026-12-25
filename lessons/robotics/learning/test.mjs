import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aggregate,
  drive,
  ensemble,
  fits,
  learn,
  recovery,
  straight,
  transfer,
  trip,
} from './model.ts';

const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-11, x + ' ≠ ' + y);

test('A clean demonstration gives zero fitting error while a consistent bias accumulates', () => {
  for (let drift = -5; drift <= 5; drift++) {
    const clone = drive(straight, drift);
    assert.equal(clone.mae, 0);
    assert.deepEqual(
      clone.path,
      Array.from({ length: 9 }, (_, t) => t * drift || 0),
    );
    const corrected = drive(recovery, drift);
    assert.equal(corrected.mae, 0);
    for (const [i, { y, row, next }] of corrected.steps.entries()) {
      assert.equal(y, corrected.path[i]);
      assert.equal(next, corrected.path[i + 1]);
      assert.equal(next - y, drift + row.a);
      assert.ok(Math.abs(row.a) <= 4);
    }
  }
  assert.equal(drive(recovery, 2).path.at(-1), 2);
  assert.equal(drive(recovery, -4).path.at(-1), -4);
  assert.equal(drive(recovery, 5).path.at(-1), 12);
  assert.equal(drive(recovery, 1).steps[1].row.y, 0);
});

test('DAgger keeps the original examples and asks the teacher about visited pre-action states', () => {
  const one = aggregate(1),
    two = aggregate(2);
  assert.deepEqual(aggregate(0), straight);
  assert.deepEqual(
    one.map((row) => row.y),
    [0, 0, 2, 4, 6, 8, 10, 12, 14],
  );
  assert.deepEqual(
    one.map((row) => row.a + 0),
    [0, 0, -2, -4, -4, -4, -4, -4, -4],
  );
  assert.deepEqual(two.slice(0, 9), one);
  assert.deepEqual(
    two.slice(9).map((row) => row.y),
    [0, -2, -4, -6, -8, -10, -12, -14],
  );
  assert.equal(drive(one, -2).path.at(-1), -16);
  assert.equal(drive(one, 2).path.at(-1), 2);
  assert.equal(drive(two, -2).path.at(-1), -2);
  assert.equal(straight.length, 1);
});

test('Temporal ensemble combines only forecasts for the current column, oldest first', () => {
  const a = ensemble(true, 0);
  assert.deepEqual(
    a.map((x) => x.votes.length),
    [1, 2, 3, 3, 3, 3],
  );
  assert.deepEqual(
    a.map((x) => x.command),
    [0, 0, -4 / 3, -4 / 3, -4 / 3, 0],
  );
  const b = ensemble(false, Math.log(2));
  close(b[2].command, -4 / 7);
  close(b[3].command, -12 / 7);
  close(b[4].command, -4);
  for (const decay of [0, 0.3, 1, 2]) {
    for (const glitch of [false, true]) {
      for (const { command, weights, votes } of ensemble(glitch, decay)) {
        close(
          weights.reduce((x, y) => x + y),
          1,
        );
        assert.ok(
          command >= Math.min(...votes) - 1e-12 &&
            command <= Math.max(...votes) + 1e-12,
        );
      }
    }
  }
});

test('Discounted returns match explicit sums including the cost of the delivery step', () => {
  for (const g of [0, 0.3, 0.9, 1]) {
    close(trip('Gap', true, g).value, 9 * g - 1);
    close(trip('Gap', false, g).value, -g - 1);
    for (const clear of [true, false]) {
      close(trip('Detour', clear, g).value, 9 * g ** 3 - g ** 2 - g - 1);
    }
  }
});

test('Only the online probe adds data. Timing of rewards changes how many updates reach the fork', () => {
  assert.equal(learn(true, 0).interactions, 0);
  for (const probe of [false, true]) {
    for (let i = 1; i <= 6; i++) {
      const { q, plan, interactions } = learn(probe, i);
      assert.equal(interactions, probe && i > 4 ? 6 : 4);
      assert.equal(q.Detour[0], [-1, -2, -3, 6, 6, 6][i - 1]);
      assert.deepEqual(plan.Detour, [6, 7, 8, 9]);
      if (probe && i > 4) {
        assert.deepEqual(q.Gap, [i === 5 ? -1 : 8, 9]);
        assert.deepEqual(plan.Gap, [8, 9]);
      } else {
        assert.deepEqual(q.Gap, []);
        assert.deepEqual(plan.Gap, []);
      }
    }
  }
});

test('Passability depends on both edges. Uniform training uses only the 50 cm robot', () => {
  for (let width = 40; width <= 60; width += 2) {
    for (let d = -10; d <= 10; d++) {
      const clear = d - width / 2 >= -30 && d + width / 2 <= 30;
      assert.equal(fits(width, d), clear);
      for (let limit = 0; limit <= 10; limit++) {
        const result = transfer(limit, width, d);
        const p = Math.min(6 / (limit + 1), 1);
        close(result.expected, 8 * p - 2 * (1 - p));
        assert.equal(result.chosen, limit <= 6 ? 'Gap' : 'Detour');
        assert.equal(result.actual.value, limit <= 6 ? (clear ? 8 : -2) : 6);
      }
    }
  }
});
