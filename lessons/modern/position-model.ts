import {
  add,
  dot,
  freq,
  rotate,
  seq,
  sinusoid,
  softmax,
  sum,
} from './model.ts';

// Synthetic parameters. The six independent rows deliberately end before slot 7.
export const cat = [1, -0.5, 0, 0.5, -1, 1, 0.5, 0];
export const learned = [
  [0.5, 0.1, 0, 0.3, 0.2, 0.1, 0, 0.8],
  [-0.4, 0.2, 0.3, 0.1, 0, 0.6, 0.5, 0],
  [0.7, -0.4, 0.1, 0, 0.4, -0.5, 0.2, 1],
  [0.8, 0.9, 0.4, 0.1, 0.3, 0, 0.8, 0.5],
  [-0.4, -0.6, 0.5, 0.4, 0, 0.1, 0, 0.9],
  [0.1, 0.1, 0.3, 0.2, 0.5, 0, -0.1, 0],
];
export type PositionMode = 'None' | 'Learned' | 'Sinusoidal';
export function inputAt(slot: number, mode: PositionMode) {
  const row =
    mode === 'Learned'
      ? learned[slot]
      : mode === 'Sinusoidal'
        ? sinusoid(slot)
        : cat.map(() => 0);
  return row && add(cat, row);
}

export const contentScores = [2, 0, 0, 1, 0];
export function biasComparison(gap: number) {
  // A deliberately small, causal bucket table for gaps 0, 1, 2–3 and 4+.
  const bucket = gap < 2 ? gap : gap < 4 ? 2 : 3;
  return {
    bucket: ['0', '1', '2–3', '4+'][bucket],
    bias: [0, 0.3, -0.2, 0.1][bucket],
  };
}
export function bucketShares() {
  const scores = contentScores.map(
    (s, i) => s + biasComparison(contentScores.length - 1 - i).bias,
  );
  return { scores, weights: softmax(scores) };
}

// Repeat the same content to isolate the effect of changing rotation speed.
export const query = [1, 0.5],
  key = [0.5, 1];
export function wholeHead(gap: number) {
  const rows = seq(4).map((i) => {
    const rate = freq(i),
      angle = rate * gap,
      q = rotate(query, angle);
    return { rate, angle, q, contribution: dot(q, key) };
  });
  const total = sum(rows.map((r) => r.contribution));
  return { rows, total, scaled: total / Math.sqrt(8) };
}

export const span = 4096;
export function clueBudget(
  extension: number,
  capacityMiB: number,
  location: 'Opening' | 'Middle' | 'End',
) {
  // Full attention with K and V stored at 16 bits per number.
  const bytesPerToken = 16 * 2 * 8 * 64 * 2;
  const length = span * extension;
  const clue =
    location === 'Opening'
      ? 0
      : location === 'Middle'
        ? Math.floor(length / 2)
        : length - 2;
  const capacity = Math.floor((capacityMiB * 2 ** 20) / bytesPerToken);
  const first = Math.max(0, length - capacity);
  return {
    length,
    clue,
    first,
    kept: clue >= first,
    needed: (length * bytesPerToken) / 2 ** 20,
  };
}

// The arrows start aligned. Compare their smaller angle after removing whole turns.
export function angularGap(radians: number) {
  const turn = 2 * Math.PI,
    remainder = Math.abs(radians) % turn;
  return Math.min(remainder, turn - remainder);
}
