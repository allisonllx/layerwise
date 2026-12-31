// Two neighbouring pixels, in left-to-right order. Labels are supplied by
// the task designer. There is no labelled grey example in the training set.
export type Pair = readonly [number, number];
export const examples = [
  { name: 'West', pair: [1, 0], target: 1 },
  { name: 'East', pair: [0, 1], target: 1 },
  { name: 'Tower', pair: [0, 0], target: 0 },
  { name: 'Sky', pair: [1, 1], target: 0 },
] as const;

export function affine(
  [x, y]: Pair,
  left: number,
  right: number,
  bias: number,
) {
  return left * x + right * y + bias;
}
export function responses(pair: Pair) {
  const fall = affine(pair, 1, -1, 0);
  const rise = affine(pair, -1, 1, 0);
  const down = Math.max(0, fall);
  const up = Math.max(0, rise);
  return { fall, rise, down, up, contrast: down + up };
}
// Share one output weight across the two directions. The readout can thus
// learn sensitivity, but training cannot favour one direction over the other.
export type Readout = { weight: number; bias: number };
export function predict(pair: Pair, { weight, bias }: Readout) {
  const { contrast } = responses(pair);
  const score = weight * contrast + bias;
  const p = 1 / (1 + Math.exp(-score));
  return { contrast, score, p, edge: score > 0 };
}

export const rate = 4;
export const rounds = 20;
export function measure(model: Readout) {
  const rows = examples.map((ex) => {
    const prediction = predict(ex.pair, model);
    const { contrast, score, p } = prediction;
    const error = p - ex.target;
    const loss =
      Math.log1p(Math.exp(-Math.abs(score))) +
      Math.max(score, 0) -
      score * ex.target;
    return {
      ...ex,
      ...prediction,
      loss,
      dWeight: error * contrast,
      dBias: error,
    };
  });
  function mean(key: 'loss' | 'dWeight' | 'dBias') {
    return rows.reduce((sum, row) => sum + row[key], 0) / rows.length;
  }
  const dWeight = mean('dWeight');
  const dBias = mean('dBias');
  return {
    rows,
    model,
    loss: mean('loss'),
    dWeight,
    dBias,
    next: {
      weight: model.weight - rate * dWeight,
      bias: model.bias - rate * dBias,
    },
  };
}
export function train(steps: number) {
  const history = [measure({ weight: 0, bias: 0 })];
  for (let i = 0; i < steps; i++) history.push(measure(history[i].next));
  return history;
}
