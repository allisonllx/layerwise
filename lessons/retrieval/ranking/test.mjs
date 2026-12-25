import test from 'node:test';
import assert from 'node:assert/strict';
import { docs, queries, exact } from '../corpus.ts';
import {
  inverted,
  lookup,
  candidateIds,
  scoreEntry,
  bm25Score,
  lexicalSearch,
  combined,
  fuse,
  pair,
  pairScore,
  rerank,
} from './model.ts';
const close = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-11, actual + ' vs ' + expected);

test('posting counts, intersection, case, unknowns and repeated query words', () => {
  const ix = inverted([
    { id: 'A', text: 'BIKE, bike!' },
    { id: 'B', text: 'ferry bike' },
    { id: 'C', text: 'ferry' },
  ]);
  const terms = lookup('bike ferry BIKE', ix);
  assert.equal(terms.length, 2);
  assert.deepEqual(
    [...terms[0].postings],
    [
      ['A', 2],
      ['B', 1],
    ],
  );
  assert.equal(terms[0].df, 2);
  assert.deepEqual(candidateIds(terms), ['A', 'B', 'C']);
  assert.deepEqual(candidateIds(terms, true), ['B']);
  assert.deepEqual(candidateIds(lookup('bike unknown', ix), true), []);
  assert.deepEqual(lexicalSearch(''), []);
  assert.deepEqual(lexicalSearch('bike', inverted([])), []);
  assert.deepEqual(candidateIds(lookup('night ferry bike'), true), ['B', 'C']);
});

test('hand-computed BM25, length adjustment and saturation', () => {
  const ix = inverted([
    { id: 'A', text: 'bike bike bike' },
    { id: 'B', text: 'bike' },
    { id: 'C', text: 'night ferry' },
  ]);
  const terms = lookup('bike night', ix);
  // N=3, df=2 for bike; mean length 2; f=3, L=3. k1=2 and b=1 imply denominator 3+3.
  close(scoreEntry(terms, 'A', ix, 2, 1).score, (Math.log(1.6) * 9) / 6);
  close(scoreEntry(terms, 'B', ix, 2, 1).score, (Math.log(1.6) * 3) / 2);
  close(scoreEntry(terms, 'C', ix, 2, 1).score, Math.log(4 / 1.5));
  close(scoreEntry(terms, 'A', ix, 2, 0).score, (Math.log(1.6) * 9) / 5);
  close(scoreEntry(terms, 'A', ix, 0, 1).score, Math.log(1.6));
  close(scoreEntry(terms, 'B', ix, 0, 0).score, Math.log(1.6));
});

test('all guide BM25 results agree with a full text scan, including edits', () => {
  for (const q of queries) {
    const query = q.text.split(' ');
    for (const extra of [0, 1, 8])
      for (const k of [0, 1.2, 2.4])
        for (const b of [0, 0.75, 1]) {
          const entries = docs.map((d) => ({
            ...d,
            text: d.text + (d.id === 'C' ? ' bike'.repeat(extra) : ''),
          }));
          const pages = entries.map((d) =>
            d.text.toLowerCase().replaceAll('.', '').split(' '),
          );
          const mean = pages.flat().length / docs.length;
          const expected = pages.map((page, i) => {
            let score = 0;
            for (const word of query) {
              const df = pages.filter((p) => p.includes(word)).length;
              const f = page.filter((t) => t === word).length;
              if (f)
                score +=
                  (Math.log(13 / (df + 0.5)) * (k + 1)) /
                  (1 + (k * (1 - b + (b * page.length) / mean)) / f);
            }
            return { id: docs[i].id, score };
          });
          const ix = inverted(entries);
          for (const e of expected) {
            close(
              scoreEntry(lookup(q.text, ix), e.id, ix, k, b).score,
              e.score,
            );
            if (extra === 0 && k === 1.2 && b === 0.75)
              close(bm25Score(q.text, e.id), e.score);
          }
          const order = expected
            .filter((e) => e.score > 0)
            .sort((a, b) => b.score - a.score)
            .map((e) => e.id);
          assert.deepEqual(lexicalSearch(q.text, ix, k, b), order);
        }
  }
});

test('reciprocal rank fusion credits each list once, with zero for missing IDs', () => {
  const rows = combined(['B', 'C', 'A'], ['C', 'B', 'D'], 60);
  assert.deepEqual(
    rows.map((row) => row.id),
    ['B', 'C', 'A', 'D'],
  );
  close(rows[0].score, 1 / 61 + 1 / 62);
  close(rows[2].score, 1 / 63);
  assert.equal(rows[2].right, 0);
  assert.deepEqual(fuse(['B', 'B', 'C'], [], 1), ['B', 'C']);
  assert.deepEqual(fuse([], [], 60), []);
  const q = queries[0],
    dense = exact(q.vector),
    sparse = lexicalSearch(q.text);
  assert.deepEqual(
    fuse(dense.slice(0, 3), sparse.slice(0, 3), 60).slice(0, 3),
    ['B', 'C', 'A'],
  );
  assert.deepEqual(
    fuse(dense.slice(0, 5), sparse.slice(0, 5), 60).slice(0, 3),
    ['B', 'C', 'J'],
  );
});

test('token maxima, answer clues and immutable candidate boundary', () => {
  const q = queries[0].text;
  assert.deepEqual(
    pair(q, 'A').matches.map((t) => t.word),
    ['evening', 'boat', 'bicycles'],
  );
  close(pairScore(q, 'A'), 1.25);
  close(pairScore(q, 'B'), 1.25);
  close(pairScore(q, 'C'), 1);
  close(pairScore(q, 'J'), 1 / 3);
  close(pairScore('unknown', 'B'), 0);
  close(pairScore('', 'A'), 0);
  assert.deepEqual(rerank(q, ['C', 'B', 'J']), ['B', 'C', 'J']);
  assert.deepEqual(rerank(q, ['B', 'C', 'J', 'A']), ['B', 'A', 'C', 'J']);
  assert.deepEqual(rerank(q, []), []);
  for (const { text, vector } of queries) {
    for (let depth = 1; depth <= 5; depth++) {
      const ids = fuse(
        exact(vector).slice(0, depth),
        lexicalSearch(text).slice(0, depth),
        60,
      );
      for (let n = 1; n <= ids.length; n++) {
        const subset = ids.slice(0, n);
        assert.deepEqual(rerank(text, subset).sort(), [...subset].sort());
      }
    }
  }
});
