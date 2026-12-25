import { docs, distance } from '../corpus.ts';

type Point = { id: string; vector: number[] };
type Edges = Record<string, string[]>;
export type Layers = [Edges, Edges];
export type Visit = {
  layer: number;
  expanded: string;
  neighbors: string[];
  best: string[];
  checked: number;
  pending: string[];
  decisions: {
    id: string;
    distance: number;
    costliest: string | null;
    admitted: boolean;
  }[];
};
const sorted = (ids: string[], score: (id: string) => number) =>
  [...ids].sort((a, b) => score(a) - score(b) || a.localeCompare(b));
const idOf = (p: Point) => p.id;
const data = Object.fromEntries(docs.map((p) => [p.id, p.vector])) as Record<
  string,
  number[]
>;

// HNSW SEARCH-LAYER with a nearest-first frontier and a separate bounded result set.
// Sort small arrays rather than use production heaps. Cache query distances across levels.
function walk(
  layers: Layers,
  entry: string,
  q: number[],
  breadth: number,
  insertHeight = -1,
) {
  const scores = new Map<string, number>();
  const score = (id: string) => {
    if (!scores.has(id)) scores.set(id, distance(q, data[id]));
    return scores.get(id)!;
  };
  const visits: Visit[] = [];
  const chosen: string[][] = [[], []];
  let best = [entry];
  score(entry);
  for (const layer of [1, 0]) {
    const width = layer > Math.max(0, insertHeight) ? 1 : breadth;
    const seen = new Set(best);
    let frontier = [...best];
    while (frontier.length) {
      const here = frontier.shift()!;
      if (score(here) > score(best[best.length - 1])) break;
      const neighbors = layers[layer][here];
      const decisions: Visit['decisions'] = [];
      for (const id of neighbors) {
        if (seen.has(id)) continue;
        seen.add(id);
        score(id);
        const next = sorted([...best, id], score).slice(0, width);
        const admitted = next.includes(id);
        decisions.push({
          id,
          distance: score(id),
          costliest: best.length === width ? best[best.length - 1] : null,
          admitted,
        });
        if (admitted) frontier = sorted([...frontier, id], score);
        best = next;
      }
      visits.push({
        layer,
        expanded: here,
        neighbors,
        best,
        checked: scores.size,
        pending: [...frontier],
        decisions,
      });
    }
    chosen[layer] = best;
  }
  return { visits, ids: best, checked: scores.size, chosen };
}

export const order = 'BALKJIHGFEDC'.split('');
export const upper = order.filter((_, i) => i % 3 === 0);
export function build(m = 2) {
  const layers: Layers = [{}, {}];
  const frames: {
    layers: Layers;
    added: string;
    checks: number;
    links: number;
  }[] = [];
  let checks = 0;
  for (const id of order) {
    const vector = data[id];
    const height = upper.includes(id) ? 1 : 0;
    const path = frames.length
      ? walk(layers, order[0], vector, Math.max(4, m), height)
      : null;
    checks += path?.checked ?? 0;
    for (let level = height; level >= 0; level--) {
      const links = layers[level],
        cap = level ? m : 2 * m;
      const selected = path?.chosen[level].slice(0, m) ?? [];
      links[id] = selected;
      for (const neighbor of selected) {
        const all = [...links[neighbor], id];
        links[neighbor] =
          all.length <= cap
            ? all
            : sorted(all, (k) => distance(data[k], data[neighbor])).slice(
                0,
                cap,
              );
      }
    }
    frames.push({
      layers: [{ ...layers[0] }, { ...layers[1] }],
      added: id,
      checks,
      links: layers
        .flatMap((l) => Object.values(l))
        .reduce((n, ids) => n + ids.length, 0),
    });
  }
  return frames;
}
export const searchLayers = build().at(-1)!.layers;
export function graphSearch(q: number[], breadth: number) {
  return walk(searchLayers, order[0], q, breadth);
}

// Deterministic Lloyd rounds. If a cluster empties its old centre stays available.
const sq = (x: number[], y: number[]) =>
  x.reduce((s, v, i) => s + (v - y[i]) ** 2, 0);
const nearest = (a: number[]) => a.indexOf(Math.min(...a));
export function kmeans(points: number[][], initial: number[][]) {
  let centers = initial;
  const frames: { centers: number[][]; labels: number[]; error: number }[] = [];
  for (let step = 0; step < 100; step++) {
    const labels = points.map((p) => nearest(centers.map((c) => sq(p, c))));
    const error = points.reduce(
      (sum, p, i) => sum + sq(p, centers[labels[i]]),
      0,
    );
    frames.push({ centers, labels, error });
    const next = centers.map((c, j) => {
      const cluster = points.filter((_, i) => labels[i] === j);
      return cluster.length
        ? c.map(
            (_, d) => cluster.reduce((s, p) => s + p[d], 0) / cluster.length,
          )
        : c;
    });
    if (next.every((v, i) => sq(v, centers[i]) === 0)) return frames;
    centers = next;
  }
  throw new Error('Clustering did not settle');
}
const vectors = docs.map((d) => d.vector);
const seeds = [0, 1, 3, 9];
export const rounds = kmeans(
  vectors,
  seeds.map((i) => vectors[i]),
);
const index = rounds[rounds.length - 1];

export function ivfSearch(q: number[], probes: number) {
  const lists = index.centers
    .map((center, i) => ({
      center,
      i,
      dist: distance(q, center),
      ids: docs.filter((_, j) => index.labels[j] === i).map(idOf),
    }))
    .sort((a, b) => a.dist - b.dist || a.i - b.i);
  const pool = lists.slice(0, probes).flatMap((l) => l.ids);
  const scores = Object.fromEntries(
    pool.map((id) => [id, distance(q, data[id])]),
  );
  return {
    ids: sorted(pool, (id) => scores[id]),
    checked: pool.length,
    centroids: lists.length,
    lists,
  };
}

// The 4D vector splits into two independently trained 2D codebooks.
function book(points: number[][], size: number) {
  const init = [points[0]];
  while (init.length < size) {
    const costs = points.map((p) => Math.min(...init.map((c) => sq(p, c))));
    init.push(points[costs.indexOf(Math.max(...costs))]);
  }
  const steps = kmeans(points, init);
  return steps[steps.length - 1];
}
export function quantize(q: number[], size: number) {
  const books = [0, 2].map((d) =>
    book(
      vectors.map((v) => v.slice(d, d + 2)),
      size,
    ),
  );
  const lookups = books.map((b, j) =>
    b.centers.map((c) => sq(c, q.slice(2 * j, 2 * j + 2))),
  );
  const rows = docs.map(({ id, vector }, i) => {
    const code = books.map((b) => b.labels[i]);
    const reconstruction = books.flatMap((b, j) => b.centers[code[j]]);
    const terms = code.map((k, j) => lookups[j][k]);
    return {
      id,
      vector,
      code,
      reconstruction,
      terms,
      d2: terms[0] + terms[1],
      error: distance(vector, reconstruction),
    };
  });
  const ids = rows
    .slice()
    .sort((a, b) => a.d2 - b.d2 || a.id.localeCompare(b.id))
    .map((r) => r.id);
  const bits = 2 * Math.log2(size);
  const payload = docs.length * Math.ceil(bits / 8),
    codebooks = size * 2 * 2 * 4;
  return {
    rows,
    ids,
    books,
    lookups,
    bits,
    payload,
    codebooks,
    raw: docs.length * 4 * 4,
  };
}

export function overlap(ids: string[], target: string[], k = 3) {
  return ids.slice(0, k).filter((id) => target.slice(0, k).includes(id)).length;
}
