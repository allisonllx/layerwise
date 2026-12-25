// Twelve illustrative transformer blocks with square attention projections.
export const layerCount = 12;
export const width = 768;
export function budget(rank: number, targets: number) {
  const matrices = layerCount * targets;
  const base = matrices * width * width;
  const per = rank * (width + width);
  return { matrices, base, per, trainable: matrices * per };
}

// The example starts just after pooling. x is the frozen encoder output.
// A trainable rank-one branch runs in parallel with a frozen identity map.
// The two fixed documents form an orthonormal basis, so cosine similarities
// are the two coordinates of the normalized query.
export const pooled = [0.6, 0.8];
export const learningRate = 0.2;
const dot = (a: number[], b: number[]) =>
  a.reduce((sum, v, i) => sum + v * b[i], 0);

export function retrievalStep(a: number[], b: number[], temperature: number) {
  const h = dot(a, pooled);
  const raw = pooled.map((v, i) => v + h * b[i]);
  const norm = Math.hypot(...raw);
  const q = raw.map((v) => v / norm);
  const logits = q.map((score) => score / temperature);
  const p = 1 / (1 + Math.exp(logits[1] - logits[0]));
  const loss = -Math.log(p);
  const dQuery = [(p - 1) / temperature, (1 - p) / temperature];
  const radial = dot(q, dQuery);
  const dRaw = dQuery.map((v, i) => (v - radial * q[i]) / norm);
  const da = pooled.map((x) => dot(dRaw, b) * x);
  const db = dRaw.map((v) => v * h);
  return {
    a,
    b,
    h,
    raw,
    norm,
    q,
    logits,
    p,
    loss,
    dQuery,
    dRaw,
    da,
    db,
    nextA: a.map((v, i) => v - learningRate * da[i]),
    nextB: b.map((v, i) => v - learningRate * db[i]),
  };
}
export function retrieve(step: number, temperature: number) {
  let run = retrievalStep([0.5, 0.5], [0, 0], temperature);
  for (let i = 0; i < step; i++)
    run = retrievalStep(run.nextA, run.nextB, temperature);
  return run;
}
