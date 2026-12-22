export const examples = [
  {
    name: 'Marked symbols',
    values: [1, -0.4, -1, 0.3, 0.6, 1],
    marks: [1, 0, 1, 0, 0, 1],
  },
  {
    name: 'Same values, different markers',
    values: [1, -0.4, -1, 0.3, 0.6, 1],
    marks: [0, 1, 0, 1, 1, 0],
  },
  {
    name: 'A longer gap',
    values: [1, 0.2, -0.2, 0.3, -0.3, 0.1, 0, -1],
    marks: [1, 0, 0, 0, 0, 0, 0, 1],
  },
];
export const silu = (x: number) => x / (1 + Math.exp(-x));
export const softplus = (x: number) => Math.log1p(Math.exp(x));
export const A = [
  [-0.5, -1],
  [-0.75, -1.5],
  [-1, -2],
  [-0.25, -0.8],
];
export const D = [0.2, 0.1, 0.15, 0.25];
export function projectOutput(gated: number[]) {
  return [
    0.6 * gated[0] - 0.3 * gated[1] + 0.4 * gated[2] + 0.2 * gated[3],
    -0.2 * gated[0] + 0.5 * gated[1] + 0.1 * gated[2] + 0.7 * gated[3],
  ];
}
export const inputWeights = [
  [1, 0.7],
  [0.5, 1],
  [-0.4, 0.8],
  [0.3, 0.4],
];
export function run(values: number[], marks: number[]) {
  let state = Array.from({ length: 4 }, () => [0, 0]);
  const xs: number[][] = [];
  return values.map((value, t) => {
    const m = marks[t];
    const x = inputWeights.map(([a, b]) => a * value + b * m);
    const z = [
      0.4 * value + 0.6 * m,
      -0.2 * value + 0.5 * m,
      0.3 * value + 0.7 * m,
      0.5 * value - 0.2 * m,
    ];
    const previousX = xs[t - 1] ?? [0, 0, 0, 0];
    xs.push(x);
    const conv = x.map((v, d) => 0.8 * v + 0.2 * previousX[d]);
    const u = conv.map(silu);
    const rank = 0.4 * u[0] + 0.3 * u[1] - 0.2 * u[2] + 0.1 * u[3];
    const delta = [1, 0.7, 1.2, 0.5].map((w) => softplus(w * rank - 1.2));
    const B = [0.6 * u[0] + 0.4 * u[2], 0.5 * u[1] - 0.3 * u[3]];
    const C = [0.5 * u[0] - 0.2 * u[2], 0.4 * u[1] + 0.3 * u[3]];
    const before = state.map((row) => [...row]);
    const retain = A.map((row, d) => row.map((a) => Math.exp(delta[d] * a)));
    const kept = retain.map((row, d) => row.map((r, n) => r * before[d][n]));
    const written = delta.map((dt, d) => B.map((b) => dt * b * u[d]));
    state = kept.map((row, d) => row.map((v, n) => v + written[d][n]));
    const read = state.map((row) => row.reduce((s, h, n) => s + h * C[n], 0));
    const skip = u.map((v, d) => D[d] * v);
    const gate = z.map(silu);
    const gated = read.map((v, d) => (v + skip[d]) * gate[d]);
    const output = projectOutput(gated);
    return {
      value,
      mark: m,
      x,
      z,
      previousX,
      conv,
      u,
      rank,
      delta,
      B,
      C,
      before,
      retain,
      kept,
      written,
      state,
      read,
      skip,
      gate,
      gated,
      output,
    };
  });
}
// Unroll a single state coordinate into the surviving part of each write.
// These terms explain a recorded state. The mixer only carries their sum.
export function survivingWrites(
  trace: ReturnType<typeof run>,
  position: number,
  channel: number,
  cell: number,
) {
  const writes: number[] = [];
  let fraction = 1;
  for (let i = position; i >= 0; i--) {
    writes[i] = trace[i].written[channel][cell] * fraction;
    fraction *= trace[i].retain[channel][cell];
  }
  return writes;
}

export const steps = [
  {
    id: 'sequence',
    name: 'Meet the sequence',
    question: 'What does the model receive at each position?',
    cue: 'Follow a value and its explicit marker into a two-number input.',
    takeaway: 'The marker is one of the two input numbers.',
    text: 'Changing the marker can change the result even when the value stays the same. We picked the weights by hand so you can follow the arithmetic.',
  },
  {
    id: 'local-context',
    name: 'Gather local context',
    question: 'How does a token see its immediate past?',
    cue: 'Compare the current projected value with the previous one before the activation.',
    takeaway: 'A short convolution adds local context.',
    text: 'Each of four channels has its own causal convolution. It can use the current and previous position, but never a future input.',
  },
  {
    id: 'selection',
    name: 'Make input-dependent updates',
    question: 'What makes the state-space model selective?',
    cue: 'Watch Δ, B and C change with the current processed input while A stays fixed.',
    takeaway: 'Fixed weights can produce changing update parameters.',
    text: 'Δ controls the time step, B controls the input contribution and C reads the state. We use the same weights at every position to calculate all three from the processed input.',
  },
  {
    id: 'state',
    name: 'Update the state',
    question: 'What survives from the previous position?',
    cue: 'Follow one cell as it keeps part of its old value and adds a new contribution.',
    takeaway: 'The state carries history forward.',
    text: 'Each inner channel has two state coordinates. A new input updates all eight cells. Each cell carries a single number that can include contributions from many earlier inputs.',
  },
  {
    id: 'block',
    name: 'Read out the full block',
    question: 'How does the state become an output vector?',
    cue: 'Read the state, add the direct input path, apply the gate and project back to two features.',
    takeaway: 'The selective scan is one part of the Mamba block.',
    text: 'This mixer combines local convolution, a selective state update and a gated output. A language model would stack blocks and add embeddings, normalization, residual paths and a prediction head.',
  },
];
