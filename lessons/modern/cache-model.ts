// A single content-only causal row over “Mira waits”. Here the direct
// projections happen to factor through the same 2D bottleneck, by design.
// Keep them explicit so we can check factorisation independently.
import { dot, earliestRoute, encodeKV, mix, softmax } from './model.ts';

export const queryMatrix = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 2],
];
export const directKey = [
  [1, 1, 2],
  [0, 0, -1],
  [1, 1, 0],
];
export const directValue = [
  [1, 1, 0],
  [1, 1, -1],
  [0, 0, 2],
];
export const current = [1, -1, 1];
const project = (matrix: number[][], hidden: number[]) =>
  matrix.map((row) => dot(row, hidden));
export function readMira(first: number, second: number, latent = false) {
  const h = [first, second, 1];
  const q = project(queryMatrix, current);
  const tokens = [h, current].map((hidden) =>
    latent
      ? encodeKV(hidden)
      : {
          key: project(directKey, hidden),
          value: project(directValue, hidden),
        },
  );
  const scores = tokens.map((t) => dot(q, t.key));
  const scaled = scores.map((s) => s / Math.sqrt(q.length));
  const weights = softmax(scaled);
  const output = mix(
    tokens.map((t) => t.value),
    weights,
  );
  return { h, q, tokens, scores, scaled, weights, output };
}

// Trace the clue at slot 1 if reachable. Every window includes self,
// so a route that would go back to 0 can always stop at 1 instead.
export function clueRoute(widths: number[]) {
  return earliestRoute(12, widths).map((slot) => Math.max(slot, 1));
}
