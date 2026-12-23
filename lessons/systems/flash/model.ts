// Idealized global-memory requests for one full, unmasked head.
// 2 bytes per stored element, 64 channels. Ignore on-chip traffic.
const channels = 64;

export function traffic(tokens: number, tileRows: number) {
  const vector = tokens * channels * 2;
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

// Teaching layout for one query group. All buffers below coexist. Real
// programs split them between registers and shared memory, with distinct limits.
export function tilePlan(
  tokens: number,
  rows: number,
  keys: number,
  budgetKiB: number,
) {
  if (
    ![tokens, rows, keys].every((n) => Number.isSafeInteger(n) && n > 0) ||
    !Number.isFinite(budgetKiB) ||
    budgetKiB < 0
  )
    throw new RangeError(
      'Expected positive tile dimensions and a non-negative budget',
    );
  const queries = 2 * rows * channels;
  const keyValues = 2 * keys * channels * 2;
  const scores = 4 * rows * keys; // overwritten in-place by weights
  const totals = 4 * rows * (channels + 2); // weighted sum, max, denominator
  const bytes = queries + keyValues + scores + totals;
  const { groups, fused } = traffic(tokens, rows);
  return {
    queries,
    keyValues,
    scores,
    totals,
    bytes,
    groups,
    fused,
    fits: bytes <= budgetKiB * 1024,
    updates: Math.ceil(tokens / keys),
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
