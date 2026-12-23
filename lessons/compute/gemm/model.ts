import { residence } from '../../systems/gpu/model.ts';

export const A = [
  [1, 2, 3],
  [2, 0, 1],
  [3, 1, 2],
];
export const B = [
  [2, 1, 0],
  [1, 3, 2],
  [0, 2, 1],
];
export function dot(row: number, col: number, terms = 3) {
  const products = A[row].slice(0, terms).map((a, k) => a * B[k][col]);
  return { products, sum: products.reduce((s, v) => s + v, 0) };
}

export interface Shape {
  m: number;
  n: number;
  k: number;
}
export interface Tile {
  h: number;
  w: number;
  depth: number;
}
export function traffic({ m, n, k }: Shape, { h, w, depth }: Tile) {
  const rows = Math.ceil(m / h),
    cols = Math.ceil(n / w),
    rounds = Math.ceil(k / depth);
  const reads = m * k * cols + n * k * rows;
  const bytes = reads * 2 + 4 * m * n;
  const useful = 2 * m * n * k,
    issued = 2 * rows * cols * rounds * h * w * depth;
  return {
    rows,
    cols,
    rounds,
    reads,
    bytes,
    useful,
    issued,
    intensity: useful / bytes,
  };
}

export const shapes = {
  Square: { m: 1024, n: 1024, k: 1024 },
  Narrow: { m: 32, n: 1024, k: 1024 },
  Uneven: { m: 544, n: 800, k: 520 },
};
export function resources({ h, w, depth }: Tile, buffers: number) {
  const threads = 128;
  const registers = 24 + Math.ceil((h * w) / threads);
  const shared = ((h + w) * depth * 2 * buffers) / 1024;
  return { registers, shared, ...residence(threads, registers, shared) };
}

export const sizes = [32, 64, 128];
export function compare(
  shape: Shape,
  depth: number,
  buffers: number,
  peak: number,
  bandwidth: number,
) {
  return sizes.flatMap((h) =>
    sizes.map((w) => {
      const tile = { h, w, depth };
      const cost = traffic(shape, tile);
      const hardware = resources(tile, buffers);
      const math = cost.issued / (peak * 1e6),
        memory = cost.bytes / (bandwidth * 1e6);
      return {
        ...tile,
        ...cost,
        ...hardware,
        math,
        memory,
        time: hardware.blocks ? Math.max(math, memory) : null,
      };
    }),
  );
}
