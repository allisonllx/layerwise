import {
  token,
  words,
  dot,
  distance,
  cosine,
  type Document,
} from '../corpus.ts';

export type Pool = 'Mean' | 'Max' | '[CLS] toy';
const addColumn = (vectors: number[][], weights: number[]) =>
  vectors[0].map((_, j) =>
    vectors.reduce((s, row, i) => s + weights[i] * row[j], 0),
  );
function normaliseScores(scores: number[]) {
  const shift = Math.max(...scores);
  const terms = scores.map((score) => Math.exp(score - shift));
  const sum = terms.reduce((a, b) => a + b, 0);
  return {
    probabilities: terms.map((t) => t / sum),
    logZ: shift + Math.log(sum),
  };
}

// The [CLS] demonstration makes one attention read from ordinary tokens only.
// The query has one nonzero entry, selecting the bike coordinate as the logit.
export function pool(text: string, mode: Pool) {
  const items = words(text)
    .map((word) => ({ word, value: token(word) }))
    .filter((t) => t.value.some((x) => x !== 0));
  const rows = items.map((t) => t.value);
  if (!rows.length) return { items, vector: token(''), weights: [] };
  if (mode === 'Max')
    return {
      items,
      vector: rows[0].map((_, j) => Math.max(...rows.map((r) => r[j]))),
      weights: [],
    };
  const weights =
    mode === 'Mean'
      ? rows.map(() => 1 / rows.length)
      : normaliseScores(rows.map((r) => 2 * r[1])).probabilities;
  return { items, vector: addColumn(rows, weights), weights };
}

// Coordinates in the plane spanned by q and d preserve their lengths and dot product.
export function geometry(q: number[], d: number[], scale: number) {
  const vector = d.map((v) => scale * v);
  const length = Math.sqrt(dot(q, q));
  const inner = dot(q, vector);
  const along = length ? inner / length : 0;
  const across = Math.sqrt(Math.max(0, dot(vector, vector) - along ** 2));
  return {
    vector,
    inner,
    length,
    along,
    across,
    cos: cosine(q, vector),
    gap: distance(q, vector),
  };
}

export function scan(
  q: number[],
  guide: Document[],
  visited: number,
  k: number,
) {
  const best: { id: string; gap: number }[] = [];
  const trials = guide.slice(0, visited).map((d) => {
    const gap = distance(q, d.vector);
    best.push({ id: d.id, gap });
    best.sort((a, b) => a.gap - b.gap || a.id.localeCompare(b.id));
    if (best.length > k) best.pop();
    return { id: d.id, gap };
  });
  return { best, trials };
}

// A trainable query lookup table with frozen passages. Column i is positive
// for row i. All extra columns are negatives.
export function contrast(
  queries: number[][],
  passages: number[][],
  temperature: number,
) {
  const rows = queries.map((q, i) => {
    const scores = passages.map((d) => dot(q, d) / temperature);
    const { probabilities, logZ } = normaliseScores(scores);
    const slopes = probabilities.map(
      (p, j) => (p - Number(i === j)) / (temperature * queries.length),
    );
    return {
      scores,
      probabilities,
      slopes,
      gradient: addColumn(passages, slopes),
      loss: logZ - scores[i],
    };
  });
  return { rows, loss: rows.reduce((s, r) => s + r.loss, 0) / queries.length };
}

export function fit(
  start: number[][],
  passages: number[][],
  temperature: number,
  steps: number,
  rate: number,
) {
  let queries = start;
  const run = [{ queries, ...contrast(queries, passages, temperature) }];
  for (let t = 0; t < steps; t++) {
    const { rows } = run[t];
    queries = queries.map((q, i) =>
      q.map((v, j) => v - rate * rows[i].gradient[j]),
    );
    run.push({ queries, ...contrast(queries, passages, temperature) });
  }
  return run;
}

export function mine(q: number[], candidates: Document[]) {
  return candidates
    .map((doc) => ({ ...doc, score: dot(q, doc.vector) }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}
