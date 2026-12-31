// One pixel per window. The encoder weights sum to one, and the decoder's
// left weight is fixed at one. That leaves two trainable numbers in [0, 1].
export type Lights = readonly [number, number];
export type Weights = Readonly<{ share: number; multiplier: number }>;

export const opening = [8, 4] as const;
export const tick = 0.25;
export const nights = {
  'Similar lights': [
    [1, 3],
    [3, 1],
    [7, 9],
    [9, 7],
  ],
  'Right at half': [
    [2, 1],
    [4, 2],
    [6, 3],
    [8, 4],
  ],
} as const satisfies Record<string, readonly Lights[]>;

export function encode([left, right]: Lights, share: number) {
  return left * share + right * (1 - share);
}

export function decode(code: number, multiplier: number): Lights {
  return [code, code * multiplier];
}

export function loss(original: Lights, rebuilt: Lights) {
  const left = (rebuilt[0] - original[0]) ** 2;
  const right = (rebuilt[1] - original[1]) ** 2;
  return (left + right) / 2;
}

export function reconstruct(input: Lights, { share, multiplier }: Weights) {
  const code = encode(input, share);
  const output = decode(code, multiplier);
  return { input, code, output, error: loss(input, output) };
}

export function evaluate(data: readonly Lights[], weights: Weights) {
  const rows = data.map((input) => reconstruct(input, weights));
  const mean = rows.reduce((sum, row) => sum + row.error, 0) / rows.length;
  return { weights, rows, mean };
}

// A discrete search makes it possible to inspect every candidate update.
// All numbers on this grid are binary fractions. Only round at display time.
export function neighbors(data: readonly Lights[], current: Weights) {
  const options = (v: number) =>
    [v - tick, v, v + tick].filter((x) => x >= 0 && x <= 1);
  return options(current.share).flatMap((share) =>
    options(current.multiplier).map((multiplier) =>
      evaluate(data, { share, multiplier }),
    ),
  );
}

export function train(data: readonly Lights[]) {
  let run = evaluate(data, { share: 0, multiplier: 0 });
  const steps = [run];
  while (true) {
    const best = neighbors(data, run.weights).reduce(
      (a, b) => (b.mean < a.mean ? b : a),
      run,
    );
    if (best === run) return steps;
    steps.push(best);
    run = best;
  }
}

// The wider alternative is hand-built. It carries the detail lost by the
// average, so swapping the windows leaves the mean and flips the sign.
export function withContrast([left, right]: Lights) {
  const code = encode([left, right], 0.5);
  const contrast = (left - right) / 2;
  const output: Lights = [code + contrast, code - contrast];
  return { code, contrast, output };
}
