import {
  docs,
  queries,
  exact,
  words,
  embed,
  type Document,
  type Query,
} from '../corpus.ts';
import { graphSearch, ivfSearch } from '../indexes/model.ts';
import {
  inverted,
  lexicalSearch,
  fuse,
  rerank,
  lookup,
} from '../ranking/model.ts';

export const doc = (id: string) => docs.find((d) => d.id === id)!;
export const intent = [
  'Carrying a bicycle after dark',
  'What a crossing costs or includes',
  'Bus service after dark',
];
export function filtered(
  q: Query,
  zone: Document['zone'],
  k: number,
  depth: number,
) {
  const pool = docs.filter((d) => d.zone === zone);
  const before = exact(q.vector, pool).slice(0, k);
  const shortlist = exact(q.vector).slice(0, depth);
  const after = shortlist.filter((id) => doc(id).zone === zone).slice(0, k);
  return {
    pool,
    shortlist,
    before,
    after,
    missed: before.filter((id) => !after.includes(id)),
  };
}

// Expanded North guide entries for the chunk experiment. Sentence numbers are local to each document.
export const parents = {
  A: [
    'The night ferry departs at ten.',
    'Bicycles ride the evening boat.',
    'Reserve a rack.',
    'Foot passengers need no booking.',
    'The return trip leaves at dawn.',
    'Find the gate by the clock.',
  ],
  C: [
    'Bike parking near the night ferry.',
    'The lot closes each evening.',
    'Lock your bicycle before leaving.',
    'There is a repair desk nearby.',
    'Pumps are free to use.',
    'Staff return at six.',
  ],
};
type Parent = keyof typeof parents;
interface Part {
  id: string;
  owner: Parent;
  start: number;
  end: number;
  text: string;
}
function passage(owner: Parent, start: number, end: number): Part {
  return {
    id: owner + (start + 1),
    owner,
    start,
    end,
    text: parents[owner].slice(start, end).join(' '),
  };
}
export function split(owner: Parent, size: number, overlap: number) {
  if (size < 1 || overlap < 0 || overlap >= size)
    throw new RangeError('Overlap must be smaller than the chunk');
  const parts: Part[] = [];
  for (let start = 0; start < parents[owner].length; start += size - overlap) {
    const end = Math.min(start + size, parents[owner].length);
    parts.push(passage(owner, start, end));
    if (end === parents[owner].length) break;
  }
  return parts;
}
export function context(parts: Part[]) {
  const covers = (i: number) =>
    parts.some((p) => p.owner === 'A' && p.start <= i && i < p.end);
  return {
    permission: covers(1),
    booking: covers(2),
    length: parts.reduce((total, p) => total + words(p.text).length, 0),
  };
}
export const bookingQuery = 'evening bicycles rack';
export function retrieve(parts: Part[]) {
  const ix = inverted(parts);
  return lexicalSearch(bookingQuery, ix).map((id) =>
    parts.find((p) => p.id === id)!,
  );
}
export function expand(k: number) {
  const children = retrieve([...split('A', 1, 0), ...split('C', 1, 0)]).slice(
    0,
    k,
  );
  const whole = [...new Set(children.map((p) => p.owner))].map((id) =>
    passage(id, 0, parents[id].length),
  );
  return { children, whole };
}

// Grades are independent of retrieval. A positive grade is a hit. Duplicates cannot earn credit twice.
export function measure(
  ids: string[],
  grades: Record<string, number>,
  k: number,
) {
  const list = [...new Set(ids)].slice(0, k);
  const labels = list.map((id) => grades[id] ?? 0);
  const hits = labels.filter((g) => g > 0).length;
  const truth = Object.values(grades)
    .filter((g) => g > 0)
    .sort((a, b) => b - a);
  const first = labels.findIndex((g) => g > 0);
  const gain = (g: number, i: number) => (2 ** g - 1) / Math.log2(i + 2);
  const gains = labels.map(gain),
    ideal = truth.slice(0, k).map(gain);
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const dcg = sum(gains),
    best = sum(ideal);
  return {
    labels,
    hits,
    relevant: truth.length,
    recall: truth.length ? hits / truth.length : 0,
    rr: first < 0 ? 0 : 1 / (first + 1),
    first: first + 1,
    gains,
    ideal,
    dcg,
    best,
    ndcg: best ? dcg / best : 0,
  };
}
export const lists = ['Words', 'Vectors', 'Reranked'] as const;
export function ranked(q: Query, method: (typeof lists)[number]) {
  if (method === 'Words') return lexicalSearch(q.text);
  const ids = exact(q.vector);
  return method === 'Vectors' ? ids : rerank(q.text, ids.slice(0, 5));
}
export const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

export const claims = [
  {
    text: 'Bicycles may travel on the evening boat.',
    supportedBy: 'A',
    correct: true,
  },
  { text: 'Reserve a rack.', supportedBy: 'A', correct: true },
  {
    text: 'Bicycles are banned on the North crossing.',
    supportedBy: null,
    correct: false,
  },
  {
    text: 'Bike parking is near the night ferry.',
    supportedBy: 'C',
    correct: true,
  },
];
export const replies = [
  { label: 'Boarding rule', claims: [0, 1] },
  { label: 'Wrong terminal', claims: [2] },
  { label: 'Parking only', claims: [3] },
  { label: 'Partial', claims: [0] },
];
export function check(ids: string[], choice: number) {
  const picked = replies[choice].claims;
  const rows = picked.map((i) => ({
    ...claims[i],
    supported: !!claims[i].supportedBy && ids.includes(claims[i].supportedBy!),
    required: i < 2,
  }));
  return {
    rows,
    found: ids.includes('A'),
    supported: rows.filter((r) => r.supported).length,
    correct: rows.every((r) => r.correct),
    covered: rows.filter((r) => r.required).length,
  };
}

export type Plan = {
  engine: 'Scan' | 'HNSW' | 'IVF';
  breadth: number;
  probes: number;
  mode: 'Dense' | 'Words' | 'Hybrid';
  window: number;
  rescore: boolean;
};
export const defaults: Plan = {
  engine: 'Scan',
  breadth: 3,
  probes: 1,
  mode: 'Dense',
  window: 3,
  rescore: true,
};
export function run(text: string, config: Plan) {
  const { engine, breadth, probes, mode, window, rescore } = config;
  const vector = embed(text);
  const q = queries.find((q) => q.text === words(text).join(' '));
  const active = mode !== 'Words' && vector.some(Boolean);
  const search = !active
    ? { ids: [], checked: 0, centroids: 0 }
    : engine === 'HNSW'
      ? { ...graphSearch(vector, breadth), centroids: 0 }
      : engine === 'IVF'
        ? ivfSearch(vector, probes)
        : { ids: exact(vector), checked: docs.length, centroids: 0 };
  const dense = search.ids.slice(0, window);
  const sparse = mode === 'Dense' ? [] : lexicalSearch(text).slice(0, window);
  const postings =
    mode === 'Dense' ? 0 : lookup(text).reduce((n, t) => n + t.df, 0);
  const candidates = (
    mode === 'Hybrid'
      ? fuse(dense, sparse, 60)
      : mode === 'Dense'
        ? dense
        : sparse
  ).slice(0, window);
  const results = rescore ? rerank(text, candidates) : candidates;
  const exactTwo = active ? exact(vector).slice(0, 2) : [];
  return {
    vector,
    dense,
    sparse,
    postings,
    candidates,
    results,
    checked: search.checked,
    centroids: search.centroids,
    pairs: rescore ? candidates.length : 0,
    exactTwo,
    agreement: active
      ? exactTwo.filter((id) => dense.slice(0, 2).includes(id)).length / 2
      : null,
    coverage: q
      ? Object.entries(q.grades)
          .filter(([, g]) => g > 0)
          .map(([id, grade]) => ({
            id,
            grade,
            candidate: candidates.indexOf(id) + 1,
            position: results.indexOf(id) + 1,
          }))
      : null,
    metrics: q ? measure(results, q.grades, 2) : null,
    available: q ? measure(candidates, q.grades, window).recall : null,
  };
}
export function compare(plan: Plan) {
  const rows = queries.map((q) => run(q.text, plan));
  const avg = (fn: (row: (typeof rows)[number]) => number) =>
    mean(rows.map(fn));
  return {
    rows,
    recall: avg((r) => r.metrics!.recall),
    ndcg: avg((r) => r.metrics!.ndcg),
    mrr: avg((r) => r.metrics!.rr),
    candidate: avg((r) => r.available!),
    agreement: plan.mode === 'Words' ? null : avg((r) => r.agreement!),
    checked: avg((r) => r.checked),
    centroids: avg((r) => r.centroids),
    postings: avg((r) => r.postings),
    pairs: avg((r) => r.pairs),
  };
}
