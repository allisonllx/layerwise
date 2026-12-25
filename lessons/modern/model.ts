export const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
export const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
export const dot = (a: number[], b: number[]) => sum(a.map((x, i) => x * b[i]));
export function softmax(x: number[]) {
  const m = Math.max(...x),
    e = x.map((v) => Math.exp(v - m)),
    s = sum(e);
  return e.map((v) => v / s);
}
export const add = (x: number[], y: number[]) => x.map((v, i) => v + y[i]);
export const times = (x: number[], s: number) => x.map((v) => v * s);
export const mix = (rows: number[][], weights: number[]) =>
  rows[0].map((_, i) =>
    dot(
      rows.map((r) => r[i]),
      weights,
    ),
  );
export const rotate = ([x, y]: number[], a: number) => [
  x * Math.cos(a) - y * Math.sin(a),
  x * Math.sin(a) + y * Math.cos(a),
];
export const freq = (i: number, d = 8) => 10000 ** ((-2 * i) / d);
export const sinusoid = (p: number, d = 8) =>
  seq(d / 2).flatMap((i) => [
    Math.sin(p * freq(i, d)),
    Math.cos(p * freq(i, d)),
  ]);
// One causal row, with modest raw logits so learners can inspect unshifted exponentials.
export function biasedRow(start: number[], penalty: number) {
  const scores = start.map((s, i) => s - penalty * (start.length - 1 - i));
  return {
    start,
    scores,
    weights: softmax(scores),
    mass: scores.map(Math.exp),
  };
}
export function relative(scores: number[], penalty: number) {
  return biasedRow(scores, penalty).weights;
}
// Continuous frequency ramp from YaRN §3, without rounding boundaries to channels.
export function bands(i: number, s: number, d = 8, training = 4096) {
  const omega = freq(i, d),
    cycles = (training * omega) / (2 * Math.PI);
  const fast = Math.max(0, Math.min(1, (cycles - 1) / 31));
  return {
    omega,
    cycles,
    fast,
    pi: omega / s,
    ntk: omega * s ** ((-2 * i) / (d - 2)),
    yarn: omega * (fast + (1 - fast) / s),
  };
}
export const retained = (p: number, factor: number, keep: number) =>
  p < keep ? p : p / factor;
export function kv(
  h: number,
  g: number,
  n: number,
  d: number,
  layers: number,
  latent: number,
  rotary: number,
) {
  if (!Number.isInteger(h / g) || g < 1 || g > h)
    throw new RangeError('Uneven groups');
  const bytes = 2 * n * layers;
  return {
    mapping: seq(h).map((i) => Math.floor((i * g) / h)),
    mha: bytes * 2 * h * d,
    grouped: bytes * 2 * g * d,
    mla: bytes * (latent + rotary),
  };
}
export function latentScores(q: number[], up: number[][], c: number[]) {
  const key = up.map((row) => dot(row, c)),
    absorbed = mix(up, q);
  return { key, absorbed, expanded: dot(q, key), compressed: dot(absorbed, c) };
}
export function mask(n: number, w: number, anchors = 0) {
  return seq(n).map((i) =>
    seq(n).map((j) => j <= i && (j > i - w || j < anchors)),
  );
}
// Row i gives the input positions that have a path to output i.
export function reach(n: number, widths: number[]) {
  let rows = mask(n, 1),
    edges = 0;
  const history = [rows[n - 1]];
  for (const w of widths) {
    const graph = mask(n, w);
    edges += sum(graph.map((row) => row.filter(Boolean).length));
    rows = graph.map((row) =>
      seq(n).map((j) => row.some((ok, k) => ok && rows[k][j])),
    );
    history.push(rows[n - 1]);
  }
  return { history, edges };
}
export function top(scores: number[], k: number) {
  return seq(scores.length)
    .sort((a, b) => scores[b] - scores[a] || a - b)
    .slice(0, k);
}
export function sparse(keys: number[][], q: number[], k: number) {
  const scores = keys.map((row) => dot(row, q));
  const pools = seq(keys.length / 2).map(
    (i) => (scores[i * 2] + scores[i * 2 + 1]) / 2,
  );
  const ids = top(pools, k);
  return { scores, pools, ids, best: top(scores, 1)[0] };
}
// Feature map is the identity on the nonnegative two-coordinate inputs here.
export function linear(keys: number[][], values: number[], q: number[]) {
  const state = mix(keys, values),
    normalizer = mix(
      keys,
      keys.map(() => 1),
    );
  const mass = dot(q, normalizer);
  return { state, normalizer, output: mass ? dot(q, state) / mass : null };
}
// One value channel. Decay across key coordinates precedes the delta rule.
export function delta(
  state: number[],
  key: number[],
  value: number,
  beta: number,
  decay: number[],
) {
  const faded = state.map((s, i) => s * decay[i]);
  const prediction = dot(faded, key);
  const correction = beta * (value - prediction);
  const next = add(faded, times(key, correction));
  return { faded, prediction, correction, next, after: dot(next, key) };
}
export function norm(x: number[], center = false, epsilon = 1e-6) {
  const mean = center ? sum(x) / x.length : 0;
  const r = x.map((v) => v - mean);
  return times(r, 1 / Math.sqrt(dot(r, r) / r.length + epsilon));
}
export const silu = (x: number) => x / (1 + Math.exp(-x));
export function swiglu(
  x: number[],
  gate: number[][],
  up: number[][],
  down: number[][],
) {
  const gates = gate.map((r) => silu(dot(x, r))),
    branch = up.map((r) => dot(x, r)),
    product = gates.map((v, i) => v * branch[i]);
  return { gates, branch, product, out: down.map((r) => dot(product, r)) };
}
// Selection bias affects membership only. Combine selected experts by
// renormalizing their original affinities, with stable index tie-breaking.
export function route(logits: number[], k: number, bias = logits.map(() => 0)) {
  const probs = softmax(logits),
    selected = top(add(probs, bias), k);
  const mass = sum(selected.map((i) => probs[i]));
  return {
    probs,
    selected,
    weights: probs.map((p, i) => (selected.includes(i) ? p / mass : 0)),
  };
}
export function capacity(
  total: number,
  shared: number,
  k: number,
  per: number,
  dense: number,
) {
  return {
    stored: dense + (total + shared) * per,
    active: dense + (k + shared) * per,
  };
}
// One dispatch and return per selected expert. A shared pair of projections
// wraps the whole routed branch. Ignore routing and elementwise operations.
export function expertCost(d: number, h: number, width: number, k: number) {
  return {
    plainBytes: 4 * k * d,
    latentBytes: 4 * k * width,
    plainMacs: 3 * k * d * h,
    latentMacs: 3 * k * width * h + 2 * d * width,
  };
}
export function depth(rows: number[][], query: number[], size = 1) {
  const groups = [rows[0]];
  for (let i = 1; i < rows.length; i += size)
    groups.push(rows.slice(i, i + size).reduce(add));
  const scores = groups.map((r) => dot(norm(r), query));
  const weights = softmax(scores);
  return { groups, scores, weights, out: mix(groups, weights) };
}
export function streams(x: number[], m: number[][], steps: number) {
  let y = x;
  for (let i = 0; i < steps; i++) y = m.map((row) => dot(row, y));
  return y;
}
// Closed form for positive 2x2 Sinkhorn scaling: preserve the cross ratio.
export function balance([[a, b], [c, d]]: number[][]) {
  const t = Math.sqrt(a * d) / (Math.sqrt(a * d) + Math.sqrt(b * c));
  return [
    [t, 1 - t],
    [1 - t, t],
  ];
}

// A small linear MLA example. Rows are output coordinates.
export const downProjection = [
  [1, 1, 0],
  [0, 0, 1],
];
export const keyProjection = [
  [1, 2],
  [0, -1],
  [1, 0],
];
export const valueProjection = [
  [1, 0],
  [1, -1],
  [0, 2],
];
export function encodeKV(hidden: number[]) {
  const c = downProjection.map((row) => dot(row, hidden));
  return {
    c,
    key: keyProjection.map((row) => dot(row, c)),
    value: valueProjection.map((row) => dot(row, c)),
  };
}

// Earliest input with any route to the final position. Walk the allowed
// edges backwards and return one witness in forward, layer-by-layer order.
export function earliestRoute(n: number, widths: number[]) {
  let j = n - 1;
  const path = [j];
  for (let layer = widths.length - 1; layer >= 0; layer--) {
    j = Math.max(0, j - widths[layer] + 1);
    path.unshift(j);
  }
  return path;
}
