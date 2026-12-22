import { drawLetter, runCnn, type Parameters } from './model';

// Each class has four variations. The bright, centered examples in the reader
// are reserved for testing and never used to compute a gradient.
export const batch = [
  [0, 2, 1, 4, 0.75],
  [0, 3, 1, 4, 1],
  [0, 3, 1, 5, 0.85],
  [0, 2, 1, 5, 0.95],
  [1, 1, 1, 4, 0.8],
  [1, 1, 0, 4, 1],
  [1, 2, 1, 4, 0.9],
  [1, 1, 2, 4, 0.95],
].map(([label, stem, top, bottom, brightness]) => ({
  label,
  image: drawLetter(label, stem, top, bottom, brightness),
}));

export function initialParameters(seed = 4): Parameters {
  function weight() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return (seed / 2 ** 32 - 0.5) * 0.4;
  }
  return {
    filters: Array.from({ length: 3 }, () =>
      Array.from({ length: 3 }, () => Array.from({ length: 3 }, weight)),
    ),
    weights: Array.from({ length: 12 }, () => [weight(), weight()]),
    bias: [0, 0],
  };
}

export const learningRate = 0.2;
export function trainingStep(params: Parameters) {
  const { filters, weights, bias } = params;
  const gradient = filters.map((f) => f.map((row) => row.map(() => 0)));
  const denseGradient = weights.map((row) => row.map(() => 0)),
    biasGradient = bias.map(() => 0);
  let loss = 0;
  for (const { image, label } of batch) {
    const m = runCnn(image, 1, params);
    loss -= Math.log(m.probabilities[label]) / batch.length;
    const delta = m.probabilities.map(
      (p, k) => (p - Number(k === label)) / batch.length,
    );
    delta.forEach((diff, k) => {
      biasGradient[k] += diff;
    });
    m.flattened.forEach((peak, i) => {
      if (peak <= 0) return;
      delta.forEach((diff, k) => {
        denseGradient[i][k] += peak * diff;
      });
      const slope = delta.reduce(
        (sum, diff, k) => sum + diff * weights[i][k],
        0,
      );
      const size = m.pooled[0].length;
      const channel = Math.floor(i / (size * size));
      const top = 2 * (Math.floor(i / size) % size),
        left = 2 * (i % size);
      // Use the first max in a tie, as in a standard max-pool backward pass.
      const index = [0, 1, 2, 3].find(
        (j) =>
          m.activated[channel][top + Math.floor(j / 2)][left + (j % 2)] ===
          peak,
      )!;
      const r = top + Math.floor(index / 2),
        c = left + (index % 2);
      gradient[channel].forEach((row, y) =>
        row.forEach((_, x) => {
          row[x] += slope * image[r + y][c + x];
        }),
      );
    });
  }
  const update = (w: number, g: number) => w - learningRate * g;
  const updated = {
    filters: filters.map((f, k) =>
      f.map((row, y) => row.map((w, x) => update(w, gradient[k][y][x]))),
    ),
    weights: weights.map((row, i) =>
      row.map((w, k) => update(w, denseGradient[i][k])),
    ),
    bias: bias.map((b, k) => update(b, biasGradient[k])),
  };
  return { params, loss, updated, gradient, denseGradient, biasGradient };
}
