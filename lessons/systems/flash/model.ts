// Idealized global-memory requests for one full, unmasked head.
// 2 bytes per stored element, 64 channels. Ignore on-chip traffic.
export function traffic(tokens: number, tileRows: number) {
  const vector = tokens * 64 * 2;
  const matrix = tokens * tokens * 2;
  const groups = Math.ceil(tokens / tileRows);
  return {
    vector,
    matrix,
    groups,
    baseline: 4 * vector + 4 * matrix,
    fused: 2 * vector + groups * 2 * vector,
  };
}

// One query, scalar values. Keep snapshots for inspection, not for the actual algorithm.
export function stream(scores: number[], values: number[], tile: number) {
  let max = -Infinity,
    mass = 0,
    sum = 0;
  const steps = [];
  for (let start = 0; start < scores.length; start += tile) {
    const current = scores.slice(start, start + tile);
    const next = Math.max(max, ...current);
    const scale = Math.exp(max - next);
    sum *= scale;
    mass *= scale;
    current.forEach((score, j) => {
      const weight = Math.exp(score - next);
      mass += weight;
      sum += weight * values[start + j];
    });
    steps.push({
      start,
      end: start + current.length,
      oldMax: max,
      max: next,
      scale,
      mass,
      sum,
      result: sum / mass,
    });
    max = next;
  }
  return steps;
}

export function reference(scores: number[], values: number[]) {
  const max = Math.max(...scores);
  const weights = scores.map((x) => Math.exp(x - max));
  const total = weights.reduce((a, b) => a + b);
  return values.reduce((a, v, i) => a + v * (weights[i] / total), 0);
}
