/** A single-channel teaching convolution (cross-correlation, as in CNN libraries).
 * The lighthouse demo stops at feature extraction. The letter task adds a dense layer.
 */
export const image = [
  [0.1, 0.1, 0.2, 0.8, 0.9, 0.9],
  [0.1, 0.2, 0.2, 0.9, 0.9, 0.8],
  [0.2, 0.1, 0.1, 0.8, 0.9, 0.9],
  [0.1, 0.1, 0.2, 0.9, 0.8, 0.9],
  [0.2, 0.2, 0.1, 0.8, 0.9, 0.8],
  [0.1, 0.2, 0.2, 0.9, 0.8, 0.9],
];
export const kernels = [
  {
    name: 'Left → right contrast',
    values: [
      [-1, 0, 1],
      [-1, 0, 1],
      [-1, 0, 1],
    ],
  },
  {
    name: 'Top → bottom contrast',
    values: [
      [-1, -1, -1],
      [0, 0, 0],
      [1, 1, 1],
    ],
  },
];
export function outputSize(size: number, stride: number) {
  return Math.floor((size - 3) / stride) + 1;
}
export function contributions(
  input: number[][],
  kernel: number[][],
  row: number,
  col: number,
  stride: number,
) {
  return kernel.flatMap((values, kr) =>
    values.map((weight, kc) => {
      const r = row * stride + kr,
        c = col * stride + kc;
      const value = input[r][c];
      return { row: r, col: c, value, weight, product: value * weight };
    }),
  );
}
export function convolve(input: number[][], kernel: number[][], stride = 1) {
  return Array.from({ length: outputSize(input.length, stride) }, (_, row) =>
    Array.from({ length: outputSize(input[0].length, stride) }, (_, col) =>
      contributions(input, kernel, row, col, stride).reduce(
        (sum, term) => sum + term.product,
        0,
      ),
    ),
  );
}
export const format = (value: number) =>
  (Math.abs(value) < 0.00001 ? 0 : value).toFixed(2);

export const examples = [
  { name: 'Bright on the right', values: image },
  {
    name: 'Bright at the bottom',
    values: image[0].map((_, c) => image.map((row) => row[c])),
  },
  {
    name: 'Dark on the right',
    values: image.map((row) => row.map((v) => 1 - v)),
  },
];
export function maxPool(input: number[][]) {
  return Array.from({ length: Math.floor(input.length / 2) }, (_, r) =>
    Array.from({ length: Math.floor(input[0].length / 2) }, (_, c) =>
      Math.max(
        input[r * 2][c * 2],
        input[r * 2][c * 2 + 1],
        input[r * 2 + 1][c * 2],
        input[r * 2 + 1][c * 2 + 1],
      ),
    ),
  );
}
export type Parameters = {
  filters: number[][][];
  weights: number[][];
  bias: number[];
};
export const letterNames = ['T', 'L'];
export const featureNames = ['Vertical', 'Horizontal', 'Corner'];
export function drawLetter(
  label: number,
  stem: number,
  top: number,
  bottom: number,
  light = 1,
) {
  return Array.from({ length: 6 }, (_, r) =>
    Array.from({ length: 6 }, (_, c) => {
      const bar =
        label === 0
          ? r === top && c >= 1 && c <= 4
          : r === bottom && c >= stem && c <= 4;
      return bar || (c === stem && r >= top && r <= bottom) ? light : 0;
    }),
  );
}
export const letters = [
  { name: 'T', values: drawLetter(0, 2, 1, 4) },
  { name: 'L', values: drawLetter(1, 1, 1, 4) },
  {
    name: 'Cross',
    values: drawLetter(0, 2, 0, 4).map((row, r) =>
      row.map((v, c) =>
        r === 0 ? Number(c === 2) : r === 2 && c >= 1 && c <= 4 ? 1 : v,
      ),
    ),
  },
];

// Locations in the original letters. The reader's pixel edits stay in the classifier.
export const strokePatches = [
  { name: 'T stem', image: letters[0].values, row: 2, col: 1 },
  { name: 'L foot', image: letters[1].values, row: 3, col: 2 },
  { name: 'L bend', image: letters[1].values, row: 3, col: 0 },
  { name: 'T joint', image: letters[0].values, row: 0, col: 1 },
].map(({ name, image, row, col }) => ({
  name,
  image,
  pixels: image.slice(row, row + 3).map((line) => line.slice(col, col + 3)),
  positions: Array.from(
    { length: 9 },
    (_, i) => (row + Math.floor(i / 3)) * image[0].length + col + (i % 3),
  ),
}));

// Each group of four weights reads top left, top right, bottom left, bottom right.
// Both classes use all three maps. A horizontal stroke's height is especially useful.
export const handPicked: Parameters = {
  filters: [
    [
      [-0.5, 1, -0.5],
      [-0.5, 1, -0.5],
      [-0.5, 1, -0.5],
    ],
    [
      [-0.5, -0.5, -0.5],
      [1, 1, 1],
      [-0.5, -0.5, -0.5],
    ],
    // A bright path comes down, then turns right. Penalize continuations
    // to the left or below and a filled-in inside corner.
    [
      [0, 1, -1],
      [-1, 1, 1],
      [0, -1, 0],
    ],
  ],
  weights: [
    [0.1, 0.2],
    [0.2, 0.1],
    [0.1, 0.2],
    [0.2, 0.1],
    [0.4, -0.2],
    [0.4, -0.2],
    [-0.2, 0.4],
    [-0.2, 0.4],
    [0.2, -0.2],
    [0.2, -0.2],
    [-0.2, 0.2],
    [-0.2, 0.2],
  ],
  bias: [0, 0],
};
export function runCnn(input: number[][], stride = 1, parameters?: Parameters) {
  const filters = parameters?.filters ?? kernels.map((k) => k.values);
  const convolution = filters.map((filter) => convolve(input, filter, stride));
  const activated = convolution.map((channel) =>
    channel.map((row) => row.map((v) => Math.max(0, v))),
  );
  const pooled = activated.map(maxPool);
  return {
    input,
    filters,
    convolution,
    activated,
    pooled,
    ...scoreMaps(pooled, parameters),
  };
}

// Keep the original feature order so a muted map can't shift another
// map's values into the wrong scoring weights.
export function scoreMaps(
  pooled: number[][][],
  parameters?: Parameters,
  enabled?: boolean[],
) {
  const flattened = pooled.flatMap((map, i) =>
    enabled?.[i] === false ? map.flat().map(() => 0) : map.flat(),
  );
  const weights = parameters?.weights ?? [],
    bias = parameters?.bias ?? [];
  if (parameters && weights.length !== flattened.length)
    throw new Error('The dense layer needs one weight pair per pooled value.');
  const logits = bias.map(
    (b, c) => b + flattened.reduce((sum, v, i) => sum + v * weights[i][c], 0),
  );
  const max = logits.length ? Math.max(...logits) : 0;
  const exponentials = logits.map((v) => Math.exp(v - max));
  const denominator = exponentials.reduce((a, b) => a + b, 0);
  const probabilities = exponentials.map((v) => v / denominator);
  return {
    flattened,
    weights,
    bias,
    logits,
    exponentials,
    denominator,
    probabilities,
  };
}
export type CnnModel = ReturnType<typeof runCnn>;
