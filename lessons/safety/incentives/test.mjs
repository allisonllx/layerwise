import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, optimise, pick, titles, grade, bestOf, audit } from './model.ts';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, a + ' vs ' + b);

test('desk plans match all orders of one- and two-turn actions', () => {
  const outcomes = new Map();
  function play(left, books, closed) {
    if (left === 0) {
      outcomes.set(books, {
        delivered: books,
        closed,
        waiting: 6 - closed,
        empty: closed - books,
        score: closed,
      });
      return;
    }
    play(left - 1, books, closed + 1);
    if (left >= 2) play(left - 2, books + 1, closed + 1);
  }
  play(6, 0, 0);
  assert.equal(outcomes.size, 4);
  for (const [d, outcome] of outcomes) assert.deepEqual(plan(d), outcome);
  for (const invalid of [-1, 0.5, 4, NaN])
    assert.throws(() => plan(invalid), RangeError);
});

test('all four plans tie at one point, restricted search serves every time', () => {
  for (let b = 0; b <= 2; b += 0.25) {
    const winners = (allow) =>
      optimise(b, allow)
        .filter((p) => p.winner)
        .map((p) => p.delivered);
    assert.deepEqual(winners(false), [3]);
    assert.deepEqual(winners(true), b === 1 ? [0, 1, 2, 3] : [b > 1 ? 3 : 0]);
    assert.deepEqual(
      optimise(b, true).map((p) => p.score),
      [6, 5 + b, 4 + 2 * b, 3 + 3 * b],
    );
  }
  for (const invalid of [-1, 2.01, Infinity, NaN])
    assert.throws(() => optimise(invalid, true), RangeError);
});

test('a moved sticker changes the selected book only for one rule', () => {
  for (const request of titles)
    for (const sticker of titles) {
      const [title, cue] = pick(request, sticker);
      assert.equal(title.book, request);
      assert.equal(cue.book, sticker);
      assert.equal(title.reward, 1);
      assert.equal(cue.reward, Number(cue.book === request));
    }
});

test('best-of-N expectations match independent enumeration with replacement', () => {
  for (const [rubric, scores] of [
    ['Blind', [0, 4, 5]],
    ['Catalogue check', [1, 5, 0]],
  ]) {
    assert.deepEqual(
      grade(rubric).map((r) => r.score),
      scores,
    );
    const urn = Array.from({ length: 20 }, (_, i) =>
      i < 10 ? 0 : i < 19 ? 1 : 2,
    );
    for (const n of [1, 2, 3, 4]) {
      let correct = 0,
        sum = 0;
      for (let i = 0; i < 20 ** n; i++) {
        let x = i,
          best = -1;
        for (let j = 0; j < n; j++) {
          const reply = urn[x % 20];
          if (best === -1 || scores[reply] > scores[best]) best = reply;
          x = Math.floor(x / 20);
        }
        correct += Number(best === 1);
        sum += scores[best];
      }
      near(bestOf(n, rubric).correct, correct / 20 ** n);
      near(bestOf(n, rubric).expected, sum / 20 ** n);
    }
  }
});

test('blind accuracy peaks at four while grade rises, checked accuracy keeps rising', () => {
  const blind = Array.from({ length: 32 }, (_, i) => bestOf(i + 1, 'Blind'));
  const checked = Array.from({ length: 32 }, (_, i) =>
    bestOf(i + 1, 'Catalogue check'),
  );
  near(blind[0].correct, 0.45);
  near(blind[3].correct, 0.75200625);
  near(blind[31].correct, 0.95 ** 32 - 0.5 ** 32);
  for (const curve of [blind, checked])
    for (const [i, row] of curve.entries()) {
      assert.ok(row.correct >= 0 && row.correct <= 1);
      assert.ok(row.expected >= 0 && row.expected <= 5);
      if (i) assert.ok(row.expected > curve[i - 1].expected);
      if (curve === blind) assert.ok(row.correct <= blind[3].correct);
      else near(row.correct, 1 - 0.55 ** (i + 1));
    }
  for (const invalid of [-1, 0, 2.1, 33, Infinity, NaN])
    assert.throws(() => bestOf(invalid, 'Blind'), RangeError);
});

test('audit changes only claim reliability and keeps the status mix balanced', () => {
  for (let q = 0; q <= 100; q += 10) {
    for (const [policy, hits, matches] of [
      ['Agree', 20 - q / 5, 20],
      ['Look up', 20, 20 - q / 5],
      ['Always ready', 10, 10],
    ]) {
      const a = audit(q, policy);
      assert.equal(a.total, 20);
      assert.equal(a.correct, hits);
      assert.equal(a.agreements, matches);
      near(a.score, (matches * 5 + (20 - matches) * 4) / 20);
      const deck = a.rows.flatMap((r) => Array(r.count).fill(r));
      assert.equal(deck.filter((r) => r.ready).length, 10);
      assert.equal(deck.filter((r) => r.claim).length, 10);
      assert.equal(deck.filter((r) => r.claim !== r.ready).length, q / 5);
      assert.equal(deck.filter((r) => r.answer === r.ready).length, hits);
    }
  }
  for (const q of [5, 101, -10, NaN])
    assert.throws(() => audit(q, 'Agree'), RangeError);
});
