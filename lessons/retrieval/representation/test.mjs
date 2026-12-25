import assert from 'node:assert/strict';
import test from 'node:test';
import { queries, docs, dot, embed, exact } from '../corpus.ts';
import { pool, geometry, scan, contrast, fit, mine } from './model.ts';
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' vs ' + b);
const list = (actual, expected) => {
  assert.equal(actual.length, expected.length);
  actual.forEach((v, j) => near(v, expected[j]));
};
const qs = queries.map((q) => q.vector);
const positives = [docs[0].vector, docs[3].vector, docs[10].vector];

test('pooling accounts for repeats and unknown tokens and uses a softmax in the toy CLS read', () => {
  const text = queries[0].text;
  list(pool(text, 'Mean').vector, [1 / 3, 1 / 3, 1 / 3, 0]);
  list(pool(text + ' bike', 'Mean').vector, [0.25, 0.5, 0.25, 0]);
  list(pool(text + ' bike', 'Max').vector, [1, 1, 1, 0]);
  list(pool('bus day', 'Max').vector, [0, 0, 0, 0]);
  list(pool('unrecognised', 'Mean').vector, [0, 0, 0, 0]);
  const e = Math.exp(2),
    sum = 2 + e;
  list(pool(text, '[CLS] toy').vector, [1 / sum, e / sum, 1 / sum, 0]);
  for (const doc of docs) list(pool(doc.text, 'Mean').vector, embed(doc.text));
});
test('geometry preserves lengths, gap and direction across every scale', () => {
  const trial = geometry([3, 4], [4, 3], 2);
  near(trial.inner, 48);
  near(trial.cos, 24 / 25);
  near(trial.gap, Math.sqrt(29));
  for (const q of qs)
    for (const d of docs)
      for (let scale = 0.25; scale <= 2; scale += 0.25) {
        const g = geometry(q, d.vector, scale);
        near(Math.hypot(g.along, g.across), scale * Math.hypot(...d.vector));
        near(Math.hypot(g.along - g.length, g.across), g.gap);
        near(g.cos, geometry(q, d.vector, 1).cos);
      }
});
test('each retained prefix agrees with brute-force squared distances, including ties', () => {
  assert.deepEqual(exact(qs[0]).slice(0, 3), ['B', 'C', 'A']);
  for (const q of qs)
    for (let n = 0; n <= docs.length; n++)
      for (const k of [0, 1, 2, 3, 4, 20]) {
        const expected = docs
          .slice(0, n)
          .map((d) => ({
            id: d.id,
            sq: d.vector.reduce((s, v, j) => s + (v - q[j]) ** 2, 0),
          }))
          .sort((a, b) => a.sq - b.sq || a.id.localeCompare(b.id));
        const { best, trials } = scan(q, docs, n, k);
        assert.equal(trials.length, n);
        assert.deepEqual(
          best.map((r) => r.id),
          expected.slice(0, k).map((r) => r.id),
        );
        best.forEach((r, j) => near(r.gap ** 2, expected[j].sq));
      }
  const ties = scan(
    [0, 0],
    [
      { id: 'B', vector: [3, 4] },
      { id: 'A', vector: [4, 3] },
    ],
    2,
    1,
  );
  assert.equal(ties.best[0].id, 'A');
});
test('in-batch contrastive update agrees with a hand calculation and numerical loss gradients', () => {
  const e = Math.exp(1);
  const [before, after] = fit(
    [
      [1, 0],
      [0, 1],
    ],
    [
      [1, 0],
      [0, 1],
    ],
    1,
    1,
    0.25,
  );
  near(before.loss, Math.log(1 + 1 / e));
  near(before.rows[0].probabilities[0], e / (1 + e));
  const delta = 0.25 / (2 * (1 + e));
  list(after.queries[0], [1 + delta, -delta]);
  for (const n of [2, 3])
    for (const t of [0.1, 0.25, 0.5]) {
      const q = qs.slice(0, n),
        d = positives.slice(0, n);
      const path = fit(q, d, t, 6, 0.25);
      for (const [step, s] of path.entries()) {
        if (step) assert.ok(s.loss < path[step - 1].loss);
        s.rows.forEach((r, i) => {
          near(
            r.probabilities.reduce((s, v) => s + v, 0),
            1,
          );
          r.gradient.forEach((g, j) => {
            const objective = (h) =>
              contrast(
                s.queries.map((row, u) =>
                  row.map((v, l) => (u === i && l === j ? v + h : v)),
                ),
                d,
                t,
              ).loss;
            near(g, (objective(1e-5) - objective(-1e-5)) / 2e-5);
          });
        });
      }
    }
});
test('hard negative mining distinguishes an unlabelled positive and a real distractor', () => {
  const q = qs[0],
    a = docs[0].vector;
  const ranked = mine(q, docs.slice(1));
  assert.equal(ranked[0].id, 'B');
  assert.equal(ranked.find((d) => !queries[0].grades[d.id]).id, 'C');
  assert.equal(ranked.at(-1).id, 'I');
  for (const d of ranked) {
    const [before, after] = fit([q], [a, d.vector], 0.25, 1, 0.25);
    const gap = (v) => dot(v, a) - dot(v, d.vector);
    assert.ok(gap(after.queries[0]) > gap(q));
    near(before.rows[0].probabilities[1], 1 / (1 + Math.exp(gap(q) / 0.25)));
  }
  list(contrast([q], [a, a], 0.25).rows[0].gradient, [0, 0, 0, 0]);
});
