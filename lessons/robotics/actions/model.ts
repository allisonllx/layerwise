// A route has seven lateral waypoints in metres. Its fixed start and end
// are y = 0. Forward motion is always 0.15 m per command.
export const upper = [0.18, 0.34, 0.4, 0.42, 0.4, 0.34, 0.18];
export const lower = upper.map((v) => -v);

// The forbidden rectangle spans moves 3 through 5, inclusive. Check the
// whole of both linear segments, even when all three vertices are outside.
export function blocked(route: number[]) {
  const crossing = route.slice(2, 5);
  return Math.min(...crossing) <= 0.2 && Math.max(...crossing) >= -0.2;
}

export function routes(probability: number, draw: number) {
  const mean = upper.map((v) => (2 * probability - 1) * v);
  const sample = draw < probability ? upper : lower;
  function loss(path: number[]) {
    return (
      path.reduce(
        (sum, v, i) =>
          sum +
          probability * (v - upper[i]) ** 2 +
          (1 - probability) * (v - lower[i]) ** 2,
        0,
      ) / path.length
    );
  }
  return { mean, sample, meanLoss: loss(mean), sampleLoss: loss(sample) };
}

// Three fixed inputs in standard noise units. B reflects A. The third is
// orthogonal to the symmetric template and probes a tie of probability zero.
const first = [-0.8, 0.1, 1.2, -0.7, 0.8, 0.4, -0.6];
export const noise = {
  A: first,
  B: first.map((v) => -v),
  Tie: [-1, 0, 0, 0, 0, 0, 1],
};
export type Solver = 'Diffusion' | 'Flow';
export const scale = 0.25; // metres per normalised unit
const template = upper.map((v) => v / scale);

function weights(method: Solver, u: number) {
  if (method === 'Flow') return { a: u, b: 1 - u };
  return {
    a: Math.sin((Math.PI / 2) * u),
    b: u === 1 ? 0 : Math.cos((Math.PI / 2) * u),
  };
}

// Exact posterior for a uniform prior on +T and −T with z = a A + b ε,
// ε ~ N(0,I). Stop before b = 0. Returned paths include the initial noise.
export function refine(
  method: Solver,
  seed: keyof typeof noise,
  steps: number,
) {
  let z = noise[seed];
  const paths = [z.map((v) => scale * v)];
  const estimates = [];
  for (let i = 0; i < steps; i++) {
    const { a, b } = weights(method, i / steps);
    const next = weights(method, (i + 1) / steps);
    const dot = z.reduce((sum, v, j) => sum + v * template[j], 0);
    const probability = 1 / (1 + Math.exp((-2 * a * dot) / (b * b)));
    const clean = template.map((v) => (2 * probability - 1) * v);
    estimates.push({ probability, clean: clean.map((v) => scale * v) });
    z = z.map((v, j) => {
      const epsilon = (v - a * clean[j]) / b;
      return method === 'Diffusion'
        ? next.a * clean[j] + next.b * epsilon
        : v + (clean[j] - epsilon) / steps;
    });
    paths.push(z.map((v) => scale * v));
  }
  return { paths, estimates };
}

export const moveMs = 250;
// Predict relative moves to the remaining waypoints. Only the first move
// after each observation can correct an offset. No contact response.
export function execute(prefix: number, latency: number, nudge: number) {
  const reference = [0, ...upper, 0];
  let y = 0;
  const moves = reference.slice(1).map((target, i) => {
    const observe = i % prefix === 0;
    const delta = target - (observe ? y : reference[i]);
    const arrival = y + delta;
    y = arrival - (i === 1 ? nudge : 0);
    return { observe, delta, arrival, y };
  });
  const queries = moves.filter((m) => m.observe).length;
  const time = queries * latency + moveMs * moves.length;
  return { moves, queries, time, rate: (1000 * moves.length) / time };
}

// At the shelf we zoom in and use millimetres. The two signs are encoded
// by the features [star, ring] with no learnt weights.
export type Sign = 'Star' | 'Ring';
export type Scene = 'Original' | 'Swapped' | 'Covered';
const features = { Star: [1, 0], Ring: [0, 1], Hidden: [0, 0] };
export function ground(sign: Sign, scene: Scene) {
  const signs = {
    Original: ['Star', 'Ring'],
    Swapped: ['Ring', 'Star'],
    Covered: ['Hidden', 'Hidden'],
  } as const;
  const query = features[sign];
  const slots = signs[scene].map((name, i) => {
    const key = features[name];
    const score = query[0] * key[0] + query[1] * key[1];
    return { name, x: i ? 120 : -120, key, score };
  });
  return { query, slots, target: slots.find((s) => s.score === 1)?.x };
}

export const commands = 4;
export const sourceLimit = 50;
// Greedy autoregressive rule. Later tokens see the decoded prefix only,
// with no fresh robot feedback. Ties round away from zero.
export function decode(goal: number, start: number, levels: number) {
  const middle = (levels - 1) / 2;
  const spacing = sourceLimit / middle;
  let cursor = start;
  const tokens = Array.from({ length: commands }, (_, i) => {
    const requested = (goal - cursor) / (commands - i);
    const index =
      Math.sign(requested) *
      Math.min(middle, Math.round(Math.abs(requested) / spacing));
    const delta = spacing * index;
    cursor += delta;
    return { token: middle + index, requested, delta, x: cursor };
  });
  return { tokens, spacing };
}

// One demonstration per style makes the exact endpoint of the conditional
// flow known. Simulate the receiving robot's interpretation of that endpoint.
export type Style = 'Steady' | 'Slow finish';
export function transfer(style: Style, limit: number, calibrated: boolean) {
  const wanted = style === 'Steady' ? [30, 30, 30, 30] : [40, 40, 25, 15];
  const assumed = calibrated ? limit : sourceLimit;
  let cursor = 0;
  const sequence = wanted.map((mm) => {
    const command = Math.min(1, mm / assumed);
    const delta = command * limit;
    cursor += delta;
    return { command, delta, x: cursor, clipped: mm > assumed };
  });
  return { sequence, assumed, end: cursor };
}
