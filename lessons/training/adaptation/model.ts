export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
const nll = (z: number) => Math.log1p(Math.exp(-Math.abs(z))) + Math.max(-z, 0);

export function supervision(z: number, responseOnly: boolean) {
  const probabilities = [0.8, 0.25, 0.5, 0.8, sigmoid(z)];
  const count = responseOnly ? 1 : probabilities.length;
  const terms = probabilities.map((p, i) =>
    responseOnly && i < 4 ? 0 : -Math.log(p) / count,
  );
  return {
    probabilities,
    terms,
    loss: terms.reduce((a, b) => a + b, 0),
    gradient: (sigmoid(z) - 1) / count,
    count,
  };
}

// One training example. Read rows in order 4, 5. All entries are exactly representable in FP16.
export const W = [0.375, -0.25, 0.125, -0.125, 0.75, 0.5, -0.25, 0.125];
export const x = [1, 0, 1, 0];
const dot = (a: number[], b: number[]) =>
  a.reduce((s, v, i) => s + v * b[i], 0);
export function adapter(base: number[], a: number[], b: number[], gain = 1) {
  const h = dot(a, x);
  const logits = b.map(
    (v, i) => dot(base.slice(4 * i, 4 * i + 4), x) + gain * v * h,
  );
  const z = logits[0] - logits[1],
    p = sigmoid(z),
    g = p - 1;
  const da = x.map((v) => gain * v * g * (b[0] - b[1])),
    db = [gain * g * h, -gain * g * h];
  const rate = 0.5;
  return {
    a,
    b,
    h,
    logits,
    z,
    p,
    loss: nll(z),
    da,
    db,
    nextA: a.map((v, i) => v - rate * da[i]),
    nextB: b.map((v, i) => v - rate * db[i]),
  };
}
export function train(base: number[], steps: number, cold = false, gain = 1) {
  let state = adapter(base, Array(4).fill(cold ? 0 : 0.5), [0, 0], gain);
  for (let i = 0; i < steps; i++)
    state = adapter(base, state.nextA, state.nextB, gain);
  return state;
}

// NF4 quantiles (bitsandbytes functional.py, get_4bit_type), rounded to 8 decimal places.
const nf4 = [
  -1, -0.6961928, -0.52507305, -0.39491749, -0.28444138, -0.18477343,
  -0.09105004, 0, 0.0795803, 0.1609302, 0.2461123, 0.33791524, 0.44070983,
  0.562617, 0.72295684, 1,
];

export function pack(size: number) {
  const scales = Array.from({ length: W.length / size }, (_, i) =>
    Math.max(...W.slice(i * size, (i + 1) * size).map(Math.abs)),
  );
  const samples = W.map((v, i) => {
    const scale = scales[Math.floor(i / size)];
    const id = nf4.reduce(
      (best, n, j) =>
        Math.abs(n * scale - v) < Math.abs(nf4[best] * scale - v) ? j : best,
      0,
    );
    return { id, code: nf4[id], scale, decoded: nf4[id] * scale };
  });
  return {
    samples,
    weights: samples.map((q) => q.decoded),
    bytes: W.length / 2 + scales.length * 4,
  };
}

// win=1 means the annotation chooses 4. A positive margin supports the chosen answer.
export function comparison(win: number, difference: number) {
  const margin = win * difference;
  return {
    margin,
    confidence: sigmoid(margin),
    loss: nll(margin),
    gradient: win * (sigmoid(margin) - 1),
  };
}
export function score(win: number, offset: number, steps: number) {
  let four = offset,
    five = offset;
  for (let i = 0; i < steps; i++) {
    const g = comparison(win, four - five).gradient;
    four -= 0.5 * g;
    five += 0.5 * g;
  }
  return { four, five, ...comparison(win, four - five) };
}

export function direct(win: number, z: number, ref: number, beta: number) {
  // For one binary token log π(4) − log π(5) = z. Differentiate only the policy logit.
  const ratio4 = nll(ref) - nll(z),
    ratio5 = nll(-ref) - nll(-z);
  const pair = comparison(win, beta * (ratio4 - ratio5));
  const gradient = pair.gradient * beta;
  const next = z - 0.5 * gradient;
  return {
    ...pair,
    ratio4,
    ratio5,
    gradient,
    next,
    p: sigmoid(z),
    after: sigmoid(next),
  };
}
