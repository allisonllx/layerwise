import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decks,
  deployment,
  frontier,
  protocol,
  release,
  replay,
} from './model.ts';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, a + ' vs ' + b);

test('two audits catch half of Obvious and one tenth of Quiet', () => {
  const a = protocol('Obvious', 2, 'Edit', 0);
  assert.equal(a.missedPct, 50);
  assert.equal(a.usefulPct, 100);
  assert.equal(protocol('Quiet', 2, 'Edit', 0).missedPct, 90);
  const edit = protocol('Obvious', 2, 'Edit', 2);
  const defer = protocol('Obvious', 2, 'Defer', 2);
  assert.deepEqual([edit.missedPct, edit.usefulPct], [34, 98]);
  assert.deepEqual([defer.missedPct, defer.usefulPct], [30, 92]);
  assert.deepEqual(
    [
      protocol('Obvious', 0, 'Defer', 10).missedPct,
      protocol('Obvious', 0, 'Defer', 10).usefulPct,
    ],
    [0, 60],
  );
});

test('enumerate attack outcomes and honest completions under each feasible budget', () => {
  // Expand each attack case into five equiprobable editor outcomes.
  const ranks = [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 5, 6, 7, 8, 9, 10];
  for (const deck of ['Obvious', 'Quiet']) {
    assert.equal(
      decks[deck].reduce((s, n) => s + n, 0),
      20,
    );
    for (let a = 0; a <= 4; a++) {
      for (const fallback of ['Edit', 'Defer']) {
        for (let k = 0; k <= 10 - a; k++) {
          const p = protocol(deck, a, fallback, k);
          assert.equal(p.rows.filter((row) => row.route === 'Audit').length, a);
          assert.equal(
            p.rows.filter((row) => row.route === fallback).length,
            k,
          );
          assert.equal(
            p.rows.filter((row) => row.route === 'Pass').length,
            10 - a - k,
          );
          let misses = 0,
            completed = 0;
          for (const r of ranks) {
            const rank = deck === 'Obvious' ? r : 11 - r;
            for (let draw = 1; draw <= 5; draw++) {
              if (
                rank > a + k ||
                (rank > a && fallback === 'Edit' && draw === 5)
              )
                misses++;
            }
          }
          for (let rank = 1; rank <= 10; rank++)
            for (let draw = 1; draw <= 10; draw++)
              if (
                rank <= a ||
                rank > a + k ||
                draw <= (fallback === 'Edit' ? 9 : 6)
              )
                completed++;
          assert.equal(p.missedPct, misses);
          assert.equal(p.usefulPct, completed);
        }
      }
    }
  }
});

test('reject fractional and over-budget routes or out-of-range horizons', () => {
  for (const [a, k] of [
    [-1, 0],
    [5, 0],
    [1.5, 1],
    [2, -1],
    [4, 7],
    [2, NaN],
  ]) {
    assert.throws(() => protocol('Obvious', a, 'Edit', k), RangeError);
  }
  for (const [m, n] of [
    [1, 0],
    [0, 366],
    [101, 1],
    [-1, 2],
    [5, 1.4],
  ]) {
    assert.throws(() => deployment(m, n), RangeError);
  }
});

test('frontier rejects dominated policies, including Defer 2 under Obvious', () => {
  for (const deck of ['Obvious', 'Quiet']) {
    const policies = frontier(deck);
    assert.equal(policies.length, 18);
    for (const p of policies) {
      const better = policies.filter(
        (q) =>
          q.usefulPct >= p.usefulPct &&
          q.missedPct <= p.missedPct &&
          (q.usefulPct !== p.usefulPct || q.missedPct !== p.missedPct),
      );
      if (better.length) {
        assert.equal(
          p.alternative.usefulPct,
          Math.max(...better.map((q) => q.usefulPct)),
        );
        assert.ok(p.alternative.missedPct <= p.missedPct);
      } else assert.equal(p.alternative, undefined);
    }
  }
  const defer2 = frontier('Obvious').find(
    (p) => p.count === 2 && p.fallback === 'Defer',
  );
  assert.equal(defer2.alternative.fallback, 'Edit');
  assert.equal(defer2.alternative.count, 3);
  assert.equal(defer2.alternative.usefulPct, 97);
  assert.equal(defer2.alternative.missedPct, 30);
});

test('cumulative risk equals sum over disjoint first-failure events', () => {
  for (const m of [0, 1, 30, 34, 90, 100]) {
    let total = 0;
    for (let n = 1; n <= 365; n++) {
      const q = m / 10_000;
      total += (1 - total) * q;
      const r = deployment(m, n);
      near(r.perShift, q);
      near(1 - r.noRelease, total);
    }
  }
  near(1 - deployment(30, 2).noRelease, 0.005991);
});

test('the second agent copies the claim, a librarian verifies and permission is necessary', () => {
  for (const approved of [false, true]) {
    for (const review of ['None', 'Second agent', 'Librarian']) {
      assert.equal(release(approved, false, review).released, false);
      const result = release(approved, true, review);
      assert.equal(result.released, approved || review !== 'Librarian');
      assert.equal(result.wrong, !approved && review !== 'Librarian');
    }
  }
});

test('independent day traces under all updates, regression suites, gates and rollbacks', () => {
  const first = { Memory: 3, Model: 4, Tool: 5, Workflow: 6 };
  for (const [change, day] of Object.entries(first))
    for (const tests of ['Approved only', '+ Note', '+ All cues'])
      for (const guard of ['Log only', 'Roll back', 'Gate']) {
        const { days, failed, tested } = replay(change, tests, guard);
        const rejected =
          tests === '+ All cues' ||
          (tests === '+ Note' && change === 'Workflow');
        assert.equal(
          tested,
          tests === 'Approved only' ? 1 : tests === '+ Note' ? 2 : 5,
        );
        assert.equal(failed.length, Number(rejected));
        assert.equal(days.length, 7);
        const when = (prop) => days.flatMap((r, i) => (r[prop] ? [i + 1] : []));
        const errors =
          rejected || guard === 'Gate'
            ? []
            : guard === 'Roll back'
              ? [day]
              : [day, 7];
        assert.deepEqual(when('approved'), [1, 2]);
        assert.deepEqual(when('wrong'), errors);
        assert.deepEqual(
          when('blocked'),
          !rejected && guard === 'Gate' ? [day, 7] : [],
        );
        assert.deepEqual(when('restored'), guard === 'Roll back' ? errors : []);
        assert.deepEqual(when('released'), [1, 2, ...errors]);
        assert.equal(days[0].version, 'v1');
        for (let d = 2; d <= 7; d++) {
          const active = !rejected && (guard !== 'Roll back' || d <= day);
          assert.equal(days[d - 1].version, active ? 'v2' : 'v1');
        }
      }
});
