import test from 'node:test';
import assert from 'node:assert/strict';
import { docs, queries } from '../corpus.ts';
import {
  check,
  compare,
  context,
  defaults,
  expand,
  filtered,
  measure,
  parents,
  ranked,
  retrieve,
  run,
  split,
} from './model.ts';
const close = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-10, actual + ' ≠ ' + expected);

test('one more graph candidate recovers the bus pages and changes the three-query mean', () => {
  const narrow = compare({ ...defaults, engine: 'HNSW', breadth: 3 });
  const wider = compare({ ...defaults, engine: 'HNSW', breadth: 4 });
  // Only two places count, even when a third relevant page is in the shortlist.
  assert.deepEqual(
    narrow.rows.map((r) => r.results.slice(0, 2)),
    [
      ['B', 'A'],
      ['D', 'E'],
      ['C', 'A'],
    ],
  );
  assert.deepEqual(wider.rows[2].results, ['K', 'G', 'F']);
  close(narrow.recall, (1 + 2 / 3 + 0) / 3);
  close(wider.recall, (1 + 2 / 3 + 2 / 3) / 3);
  close(narrow.checked, 22 / 3);
  close(wider.checked, 25 / 3);
});

test('postfilter can lose an eligible document, even with exact search', () => {
  const { before, after, missed } = filtered(queries[0], 'North', 2, 2);
  assert.deepEqual(before, ['C', 'A']);
  assert.deepEqual(after, ['C']);
  assert.deepEqual(missed, ['A']);
  for (const q of queries)
    for (const zone of ['North', 'South']) {
      const all = filtered(q, zone, 2, 12);
      assert.deepEqual(all.before, all.after);
      assert.equal(
        all.pool.map((entry) => entry.id).join(''),
        zone === 'North' ? 'ACEGHKL' : 'BDFIJ',
      );
      assert.deepEqual(filtered(q, zone, 2, 0).after, []);
    }
});
test('chunk overlap keeps the rule and its booking requirement together', () => {
  assert.throws(() => split('A', 2, 2), RangeError);
  assert.throws(() => split('C', 1, -1), RangeError);
  assert.throws(() => split('A', 0, 0), RangeError);
  assert.deepEqual(
    split('A', 2, 0).map((p) => p.id),
    ['A1', 'A3', 'A5'],
  );
  for (const owner of ['A', 'C'])
    for (let size = 1; size <= 6; size++)
      for (let overlap = 0; overlap < size; overlap++) {
        const parts = split(owner, size, overlap);
        assert.equal(
          parts.length,
          1 + Math.ceil((6 - size) / (size - overlap)),
        );
        assert.equal(parts.at(-1).end, 6);
        for (let i = 0; i < parts.length; i++) {
          const p = parts[i];
          if (i) assert.equal(parts[i - 1].end - p.start, overlap);
          assert.equal(p.text, parents[owner].slice(p.start, p.end).join(' '));
        }
      }
  for (const overlap of [0, 1]) {
    const winner = retrieve([
      ...split('A', 2, overlap),
      ...split('C', 2, overlap),
    ])[0];
    assert.equal(winner.id, overlap ? 'A2' : 'A1');
    assert.equal(context([winner]).permission, true);
    assert.equal(context([winner]).booking, !!overlap);
  }
});
test('multiple hits on one parent only send that parent once', () => {
  const { children, whole } = expand(2);
  assert.deepEqual(
    children.map((c) => c.id),
    ['A2', 'A3'],
  );
  assert.deepEqual(
    whole.map((c) => c.id),
    ['A1'],
  );
  assert.equal(context(children).length, 8);
  assert.ok(context(whole).length > context(children).length);
  assert.deepEqual(
    expand(3).children.map((c) => c.id),
    ['A2', 'A3', 'C2'],
  );
  assert.equal(expand(3).whole.length, 2);
});
test('graded gain uses log discounts and a cutoff-specific ideal ranking', () => {
  const grades = { A: 3, B: 2 };
  const m = measure(['B', 'C', 'A'], grades, 3);
  close(m.ndcg, 6.5 / (7 + 3 / Math.log2(3)));
  assert.equal(m.rr, 1);
  assert.equal(m.recall, 1);
  const one = measure(['B', 'A'], grades, 1);
  close(one.ndcg, 3 / 7);
  close(one.recall, 0.5);
  const dedup = measure(['C', 'B', 'B'], grades, 3);
  assert.equal(dedup.rr, 0.5);
  assert.equal(dedup.hits, 1);
  assert.equal(measure(['A', 'B'], grades, 3).ndcg, 1);
  for (const row of [
    measure([], grades, 2),
    measure(['C'], grades, 2),
    measure(['A'], {}, 2),
    measure(['A'], grades, 0),
  ]) {
    assert.equal(row.ndcg, 0);
    assert.equal(row.rr, 0);
    assert.equal(row.recall, 0);
  }
});
test('claim support, correctness and answering both parts are separate', () => {
  assert.equal(check(['C'], 0).supported, 0);
  assert.equal(check(['C'], 0).correct, true);
  assert.equal(check(['B', 'C'], 1).correct, false);
  assert.equal(check(['B', 'C'], 1).supported, 0);
  assert.equal(check(['C'], 2).supported, 1);
  assert.equal(check(['C'], 2).covered, 0);
  assert.equal(check(['A'], 3).covered, 1);
  assert.equal(check(['A'], 0).supported, 2);
});
test('end-to-end query accounting separates candidate misses and ranking errors', () => {
  assert.deepEqual(
    queries.map((q) => ranked(q, 'Vectors').slice(0, 3).join('')),
    ['BCA', 'DEH', 'KGF'],
  );
  const a = run('night ferry bike', { ...defaults, window: 2 });
  assert.equal(a.metrics.recall, 0.5);
  assert.equal(a.available, 0.5);
  assert.equal(a.pairs, 2);
  assert.equal(a.checked, 12);
  const b = run('NIGHT, ferry bike!', defaults);
  assert.deepEqual(b.candidates, ['B', 'C', 'A']);
  assert.deepEqual(b.results, ['B', 'A', 'C']);
  assert.equal(b.metrics.recall, 1);
  assert.equal(b.pairs, 3);
  close(
    compare({ ...defaults, rescore: false }).recall,
    (0.5 + 2 / 3 + 2 / 3) / 3,
  );
  close(compare(defaults).recall, 7 / 9);
  const graph = compare({ ...defaults, engine: 'HNSW' });
  close(graph.mrr, 2 / 3);
  assert.deepEqual(graph.rows[2].dense, ['J', 'C', 'A']);
  assert.deepEqual(
    run('night bus', { ...defaults, engine: 'HNSW', breadth: 4 }).dense,
    ['K', 'G', 'F'],
  );
  assert.deepEqual(run(queries[0].text, { ...defaults, engine: 'IVF' }).dense, [
    'B',
    'L',
  ]);
  assert.deepEqual(
    run(queries[0].text, { ...defaults, engine: 'IVF', probes: 2 }).dense,
    ['B', 'C', 'A'],
  );
});
test('unjudged queries never borrow grades, sparse hits can survive a zero vector', () => {
  for (const text of ['', '???', 'xyz', 'constructor']) {
    const r = run(text, { ...defaults, mode: 'Hybrid' });
    assert.equal(r.metrics, null);
    assert.equal(r.agreement, null);
    assert.equal(r.available, null);
    assert.equal(r.pairs, 0);
    assert.deepEqual(r.results, []);
  }
  const r = run('reserve reserve', { ...defaults, mode: 'Hybrid' });
  assert.deepEqual(r.results, ['A']);
  assert.equal(r.postings, 1);
  assert.equal(r.checked, 0);
  assert.equal(r.metrics, null);
  const s = run('night ferry bike', { ...defaults, mode: 'Words' });
  assert.equal(
    s.postings,
    docs.reduce(
      (n, d) =>
        n +
        ['night', 'ferry', 'bike'].filter((t) =>
          d.text
            .toLowerCase()
            .split(/[^a-z]+/)
            .includes(t),
        ).length,
      0,
    ),
  );
  assert.equal(s.agreement, null);
  assert.equal(s.checked, 0);
});
test('every dense index matches scan at exhaustive settings under identical ranking options', () => {
  for (const { text } of queries)
    for (const mode of ['Words', 'Dense', 'Hybrid'])
      for (const rescore of [true, false])
        for (let window = 2; window <= 6; window++) {
          const config = {
            ...defaults,
            mode,
            rescore,
            window,
            breadth: 12,
            probes: 4,
          };
          const expected = run(text, config);
          for (const engine of ['HNSW', 'IVF']) {
            const r = run(text, { ...config, engine });
            assert.deepEqual(r.results, expected.results);
            assert.deepEqual(r.metrics, expected.metrics);
            assert.deepEqual([...r.results].sort(), [...r.candidates].sort());
            assert.equal(r.pairs, rescore ? r.candidates.length : 0);
            assert.equal(r.checked, mode === 'Words' ? 0 : 12);
            assert.equal(
              r.centroids,
              engine === 'IVF' && mode !== 'Words' ? 4 : 0,
            );
            assert.equal(r.agreement, mode === 'Words' ? null : 1);
            assert.ok(r.metrics.recall <= r.available);
          }
        }
});

test('the evidence trail distinguishes index misses, shortlists and the final cutoff', () => {
  const q = queries[0].text;
  const a = (cfg) =>
    run(q, { ...defaults, ...cfg }).coverage.find((d) => d.id === 'A');
  assert.deepEqual(a({ window: 2 }), {
    id: 'A',
    grade: 3,
    candidate: 0,
    position: 0,
  });
  assert.deepEqual(a({ window: 3, rescore: false }), {
    id: 'A',
    grade: 3,
    candidate: 3,
    position: 3,
  });
  assert.deepEqual(a({ window: 3, rescore: true }), {
    id: 'A',
    grade: 3,
    candidate: 3,
    position: 2,
  });
  assert.equal(run('evening boat', defaults).coverage, null);
  for (const query of queries)
    for (const engine of ['Scan', 'HNSW', 'IVF'])
      for (const mode of ['Dense', 'Hybrid', 'Words'])
        for (let window = 2; window <= 6; window++) {
          const r = run(query.text, { ...defaults, window, mode, engine });
          const trail = r.coverage;
          assert.equal(
            trail.filter((d) => d.position > 0 && d.position <= 2).length,
            r.metrics.hits,
          );
          close(
            trail.filter((d) => d.candidate > 0).length / trail.length,
            r.available,
          );
        }
});
