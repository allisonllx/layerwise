import { add, norm, silu, dot, sum } from './model.ts';

// Integrate the standard normal density's Taylor series from zero. The plotted
// domain is [-3, 3]. There the omitted term after 36 terms is below 1e-18.
function normalCdf(t: number) {
  let term = t,
    area = term;
  for (let n = 1; n < 36; n++) {
    term *= (-t * t) / (2 * n);
    area += term / (2 * n + 1);
  }
  return 0.5 + area / Math.sqrt(2 * Math.PI);
}
export const functions = ['ReLU', 'GELU', 'GEGLU', 'SwiGLU'] as const;
export function activate(
  kind: (typeof functions)[number],
  t: number,
  feature: number,
) {
  if (!Number.isFinite(t) || Math.abs(t) > 3)
    throw new RangeError('Outside plot domain');
  if (kind === 'ReLU') return Math.max(0, t);
  if (kind === 'SwiGLU') return silu(t) * feature;
  return t * normalCdf(t) * (kind === 'GEGLU' ? feature : 1);
}
export function normalise(x: number[], center: boolean) {
  const mean = sum(x) / x.length;
  const values = x.map((v) => (center ? v - mean : v));
  const squares = dot(values, values);
  return {
    mean,
    values,
    squares,
    divisor: Math.sqrt(squares / x.length + 1e-6),
    out: norm(x, center),
  };
}
// Take attention values and weights as given. The second branch uses a
// one-unit ReLU network, with W_up = [0,1] and W_down = [0,1]^T.
export function decoder(share: number, clue: number) {
  const input = [1, 0];
  const context = [0, clue * share];
  const mid = add(input, context);
  const copy = norm(mid);
  const update = [0, Math.max(copy[1], 0)];
  return { input, context, mid, copy, update, out: add(mid, update) };
}
