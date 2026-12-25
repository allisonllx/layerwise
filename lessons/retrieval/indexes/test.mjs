import assert from 'node:assert/strict';
import test from 'node:test';
import { docs, queries } from '../corpus.ts';
import {
  build,
  graphSearch,
  ivfSearch,
  kmeans,
  overlap,
  quantize,
  rounds,
} from './model.ts';

function sq(a, b) {
  let v = 0;
  for (let i = 0; i < a.length; i++) v += (a[i] - b[i]) ** 2;
  return v;
}
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, a + ' vs ' + b);
const brute = (q, pool = docs) =>
  pool
    .slice()
    .sort(
      (a, b) => sq(q, a.vector) - sq(q, b.vector) || a.id.localeCompare(b.id),
    )
    .map((x) => x.id);
test('each frontier snapshot retains the next queued neighbour after traversal', () => {
  const r = graphSearch(queries[2].vector, 3);
  assert.equal(r.visits[1].pending[0], 'J');
  for (let i = 0; i < r.visits.length - 1; i++) {
    const here = r.visits[i],
      next = r.visits[i + 1];
    if (here.layer === next.layer) assert.equal(here.pending[0], next.expanded);
  }
});
const vectors = [...docs, ...queries].map((d) => d.vector);
test('HNSW inserts each entry once, with bounded local links and stable snapshots', () => {
  for (const m of [1, 2, 3]) {
    const frames = build(m);
    assert.equal(frames.length, docs.length);
    for (const [i, f] of frames.entries()) {
      const [base, top] = f.layers;
      assert.equal(Object.keys(base).length, i + 1);
      assert.deepEqual(
        Object.keys(top),
        Object.keys(base).filter((_, j) => j % 3 === 0),
      );
      let count = 0;
      for (const [layer, edges] of f.layers.entries())
        for (const [id, links] of Object.entries(edges)) {
          assert.ok(links.length <= (layer ? m : 2 * m));
          assert.equal(links.length, new Set(links).size);
          assert.ok(links.every((k) => k !== id && edges[k]));
          count += links.length;
        }
      assert.equal(f.links, count);
      if (i)
        assert.ok(
          f.checks > frames[i - 1].checks &&
            f.checks - frames[i - 1].checks <= i,
        );
    }
  }
  const f = build();
  assert.deepEqual(f[2].layers[0].L, ['B', 'A']);
  assert.equal(f[2].links, 6);
  assert.equal(f[2].checks, 3);
});
test('wider HNSW search takes a detour through I to K', () => {
  const q = queries[2].vector;
  const a = graphSearch(q, 3),
    b = graphSearch(q, 4);
  assert.deepEqual(a.ids, ['J', 'C', 'A']);
  assert.equal(a.checked, 8);
  assert.equal(overlap(a.ids, brute(q)), 0);
  assert.equal(overlap(b.ids, brute(q)), 3);
  assert.equal(b.checked, 11);
  assert.deepEqual(
    b.visits.map((v) => v.expanded),
    ['B', 'B', 'J', 'C', 'A', 'I', 'K', 'G', 'F'],
  );
});
test('graph paths obey layer links, count unique document scores, and match brute force at full breadth', () => {
  const edges = build().at(-1).layers;
  for (const q of vectors)
    for (let w = 1; w <= docs.length; w++) {
      const r = graphSearch(q, w);
      const scored = new Set(['B']);
      for (const step of r.visits) {
        assert.ok(scored.has(step.expanded));
        assert.deepEqual(step.neighbors, edges[step.layer][step.expanded]);
        step.neighbors.forEach((id) => scored.add(id));
        assert.equal(step.checked, scored.size);
        assert.ok(step.best.length <= (step.layer ? 1 : w));
      }
      assert.deepEqual(
        r.ids,
        brute(
          q,
          docs.filter(
            (d) =>
              scored.has(d.id) &&
              r.visits.some(
                (s) =>
                  s.layer === 0 &&
                  (s.expanded === d.id || s.neighbors.includes(d.id)),
              ),
          ),
        ).slice(0, w),
      );
      if (w === docs.length) assert.deepEqual(r.ids, brute(q));
    }
});
test('Lloyd assignment, centroid means and retained empty centres', () => {
  const hand = kmeans([[0], [2], [10]], [[0], [9], [20]]);
  assert.deepEqual(hand.at(-1).centers, [[1], [10], [20]]);
  assert.equal(hand.at(-1).error, 2);
  for (const [i, r] of rounds.entries()) {
    if (i) assert.ok(rounds[i - 1].error >= r.error);
    docs.forEach(({ vector }, j) =>
      close(
        sq(vector, r.centers[r.labels[j]]),
        Math.min(...r.centers.map((c) => sq(c, vector))),
      ),
    );
  }
  const end = rounds.at(-1);
  end.centers.forEach((center, i) => {
    const rows = docs.filter((_, j) => end.labels[j] === i);
    center.forEach((x, d) =>
      close(x, rows.reduce((s, r) => s + r.vector[d], 0) / rows.length),
    );
  });
});
test('IVF opens the nearest lists and returns exactly their sorted union', () => {
  const a = ivfSearch(queries[0].vector, 1),
    b = ivfSearch(queries[0].vector, 2);
  assert.deepEqual(a.ids, ['B', 'L']);
  assert.equal(a.checked, 2);
  assert.deepEqual(b.ids, ['B', 'C', 'A', 'L', 'J']);
  for (const q of vectors)
    for (let p = 1; p <= 4; p++) {
      const r = ivfSearch(q, p),
        opened = r.lists.slice(0, p).flatMap((list) => list.ids);
      assert.equal(r.centroids, 4);
      assert.equal(r.checked, opened.length);
      assert.equal(new Set(opened).size, r.checked);
      assert.deepEqual(
        r.ids,
        brute(
          q,
          docs.filter((d) => opened.includes(d.id)),
        ),
      );
      if (p === 4) assert.deepEqual(r.ids, brute(q));
    }
});
test('PQ asymmetric lookups agree with direct reconstruction, including ties and codebook costs', () => {
  const q = queries[1].vector;
  assert.deepEqual(quantize(q, 2).ids.slice(0, 3), ['A', 'B', 'C']);
  const d = quantize(q, 4).rows[3];
  close(d.d2, (1 / 36) ** 2 + (1 / 40) ** 2);
  for (const query of vectors)
    for (const k of [2, 4]) {
      const r = quantize(query, k);
      assert.equal(r.raw, 192);
      assert.equal(r.bits, k === 2 ? 2 : 4);
      assert.equal(r.payload + r.codebooks, k === 2 ? 44 : 76);
      r.rows.forEach((row) => {
        close(row.error ** 2, sq(row.vector, row.reconstruction));
        close(row.d2, sq(query, row.reconstruction));
        row.code.forEach((c) => assert.ok(c >= 0 && c < k));
      });
    }
});

test('admission decisions explain why the fourth slot reaches I and preserve the pending queue', () => {
  const bus = queries[2].vector;
  for (const n of [3, 4]) {
    const { visits } = graphSearch(bus, n);
    const j = visits.find((v) => v.expanded === 'J');
    const decision = j.decisions.find((d) => d.id === 'I');
    close(decision.distance, 0.9);
    assert.equal(decision.costliest, n === 3 ? 'A' : 'B');
    assert.equal(decision.admitted, n === 4);
    assert.deepEqual(j.pending, n === 3 ? ['C', 'A'] : ['C', 'A', 'I', 'L']);
    assert.deepEqual(visits.at(-1).pending, n === 3 ? [] : ['L']);
  }
  for (const q of vectors)
    for (let width = 1; width <= 12; width++) {
      const { visits } = graphSearch(q, width);
      const dist = (id) => sq(q, docs.find((d) => d.id === id).vector);
      for (const [i, v] of visits.entries()) {
        for (const d of v.decisions) {
          assert.ok(v.neighbors.includes(d.id));
          close(d.distance ** 2, dist(d.id));
          if (!d.costliest) assert.ok(d.admitted);
          else if (Math.abs(dist(d.id) - dist(d.costliest)) > 1e-9)
            assert.equal(d.admitted, dist(d.id) < dist(d.costliest));
        }
        if (v.pending.length && visits[i + 1]?.layer !== v.layer)
          assert.ok(dist(v.pending[0]) > dist(v.best.at(-1)));
      }
    }
});
