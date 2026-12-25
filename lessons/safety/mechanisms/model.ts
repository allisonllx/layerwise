// Two titles, two possible next tokens. The only visible attention slots are
// the names. A hard previous-token head copies a title sign into each key.
export const titles = ['Oak', 'Elm'] as const;
export type Title = (typeof titles)[number];
export const names = ['Ari', 'Bo'] as const;
export const ablations = ['Neither', 'Echo', 'Copy', 'Both'] as const;
export const routes = ['Intact', 'Erase keys', 'Flip keys'] as const;
export const sites = ['None', 'Keys', 'Echo', 'MLP', 'Copy'] as const;
export const probes = ['Title q', 'Echo y', 'Copy x'] as const;
export const changes = [
  'None',
  'Swap names',
  'Erase keys',
  'Flip keys',
] as const;
type Pair = readonly [number, number];
type Site = (typeof sites)[number];
type Route = (typeof routes)[number];
type Probe = (typeof probes)[number];

function attention(query: number, keys: Pair, odds: number): Pair {
  // exp(score for a match) / exp(score for a mismatch) = odds.
  const [left, right] = keys.map((key) =>
    Math.exp((query * key * Math.log(odds)) / 2),
  );
  return [left / (left + right), right / (left + right)];
}

const dot = (a: Pair, b: Pair) => a[0] * b[0] + a[1] * b[1];
const relu = (x: number) => Math.max(0, x);

function state(q: number, x: number, y: number, z: number) {
  // The two output rows are ±(0, 1/2, 0, 1/2).
  const gap = x + z;
  const ari = 1 / (1 + Math.exp(-gap));
  return { q, x, y, z, gap, ari };
}

interface Writes {
  keys: Pair;
  x: number;
  y: number;
  mlp: number;
}

interface Setup {
  swap?: boolean;
  route?: Route;
  gain?: number;
  ablate?: (typeof ablations)[number];
  patch?: { site: Site; donor: Writes };
}

export function lookup(title: Title, setup: Setup = {}) {
  const { swap, route, gain = 1, ablate, patch } = setup;
  const q = title === 'Oak' ? 1 : -1;
  const values: Pair = swap ? [-1, 1] : [1, -1];
  const sign = route === 'Erase keys' ? 0 : route === 'Flip keys' ? -1 : 1;
  const keys: Pair = patch?.site === 'Keys' ? patch.donor.keys : [sign, -sign];
  const copy = attention(q, keys, 3);
  const echo = attention(q, keys, 19);
  let x = gain * dot(copy, values);
  let y = dot(echo, values);
  if (ablate === 'Copy' || ablate === 'Both') x = 0;
  if (ablate === 'Echo' || ablate === 'Both') y = 0;
  if (patch?.site === 'Copy') x = patch.donor.x;
  if (patch?.site === 'Echo') y = patch.donor.y;
  const mlp =
    patch?.site === 'MLP'
      ? patch.donor.mlp
      : 2 * (relu(x - 0.25) - relu(-x - 0.25));
  const initial = state(q, 0, 0, -0.25);
  const attended = state(q, x, y, initial.z);
  const final = state(q, x, y, initial.z + mlp);
  return { keys, values, copy, echo, x, y, mlp, initial, attended, final };
}

export function fitProbe(probe: Probe) {
  const axis = probe === 'Title q' ? 'q' : probe === 'Copy x' ? 'x' : 'y';
  const cases = (swap: boolean) =>
    titles.map((title, i) => {
      const input = lookup(title, { swap }).attended[axis];
      const target = names[swap ? 1 - i : i];
      return { title, input, target };
    });
  const train = cases(false);
  // Least squares through the origin. Only the original two pairs enter w.
  const w =
    train.reduce(
      (s, row) => s + row.input * (row.target === 'Ari' ? 1 : -1),
      0,
    ) / train.reduce((s, row) => s + row.input ** 2, 0);
  const score = (rows: typeof train) =>
    rows.map((row) => {
      const guess = names[w * row.input > 0 ? 0 : 1];
      return { ...row, guess, hit: guess === row.target };
    });
  return { axis, w, train: score(train), held: score(cases(true)) };
}

export function restore(site: Site, donorTitle: Title) {
  const clean = lookup('Oak');
  const corrupt = lookup('Oak', { swap: true });
  const donor = lookup(donorTitle);
  const patched = lookup('Oak', { swap: true, patch: { site, donor } });
  const baseline = corrupt.final.gap;
  const recovery =
    (patched.final.gap - baseline) / (clean.final.gap - baseline);
  return { clean, corrupt, donor, patched, recovery };
}

export const signals = ['Intact', 'Removed', 'Reversed'] as const;
export function recipient(
  actor: (typeof names)[number],
  signal: (typeof signals)[number],
) {
  // A comparison between two hand-written hypotheses, never GPT-2 data.
  const subject = names.indexOf(actor);
  const inhibit =
    signal === 'Removed' ? -1 : signal === 'Reversed' ? 1 - subject : subject;
  const scores = [1, 0].map((prior, i) => prior - (i === inhibit ? 2 : 0));
  const winner = scores[0] > scores[1] ? names[0] : names[1];
  return { scores, winner, target: names[1 - subject] };
}

export const dictionary: Pair[] = [
  [0.6, 0.8],
  [0.6, -0.8],
  [1, 0],
];
const inputs = {
  A: [1, 0, 0],
  B: [0, 1, 0],
  C: [0, 0, 1],
  'A + B': [1, 1, 0],
  '1.2 C': [0, 0, 1.2],
};
export type Source = keyof typeof inputs;
export const sources = Object.keys(inputs) as Source[];

function decode(code: number[]): Pair {
  const axis = (j: number) =>
    dictionary.reduce((s, v, i) => s + v[j] * code[i], 0);
  return [axis(0), axis(1)];
}

export function decompose(source: Source, k: number) {
  if (!Number.isInteger(k) || k < 1 || k > dictionary.length)
    throw new RangeError('Keep between one and three features');
  const truth = inputs[source];
  const activation = decode(truth);
  const projection = dictionary.map((v) => relu(dot(v, activation)));
  // Deterministic tie break in dictionary order.
  const kept = [0, 1, 2]
    .sort((a, b) => projection[b] - projection[a] || a - b)
    .slice(0, k);
  const code = projection.map((value, i) => (kept.includes(i) ? value : 0));
  const reconstruction = decode(code);
  const error = reconstruction.reduce(
    (s, v, i) => s + (v - activation[i]) ** 2,
    0,
  );
  return { activation, truth, projection, code, reconstruction, error };
}

export function trace(change: (typeof changes)[number]) {
  const swap = change === 'Swap names';
  // The local graph uses the original attention weights, regardless of
  // changes to the previous-token keys. Values and the MLP still update.
  const graph = lookup('Oak', { swap });
  const full = lookup('Oak', {
    swap,
    route: swap || change === 'None' ? 'Intact' : change,
  });
  return { graph, full };
}
