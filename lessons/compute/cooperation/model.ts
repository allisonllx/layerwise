export const counts = [3, 1, 4, 1, 5, 9, 2, 6];

// At distance d each partial includes up to d consecutive entries.
// Every lane reads the same snapshot, including when a round is animated.
export function rounds(input: number[], scan: boolean) {
  const rows = [input];
  let additions = 0;
  for (let d = 1; d < input.length; d *= 2) {
    const prev = rows[rows.length - 1];
    if (scan) {
      rows.push(prev.map((v, i) => (i < d ? v : v + prev[i - d])));
      additions += prev.length - d;
    } else {
      rows.push(
        Array.from(
          { length: Math.ceil(prev.length / 2) },
          (_, i) => prev[2 * i] + (prev[2 * i + 1] ?? 0),
        ),
      );
      additions += Math.floor(prev.length / 2);
    }
  }
  const last = rows[rows.length - 1];
  return {
    rows,
    additions,
    offsets: scan && input.length ? [0, ...last.slice(0, -1)] : [],
  };
}

export function traffic(rows: number, cols: number, keepMask: boolean) {
  const n = rows * cols;
  const base = 4 * (n + rows);
  const separate = base + 2 * n,
    fused = base + (keepMask ? n : 0);
  return { separate, fused, saved: separate - fused };
}

export type Span = { start: number; end: number };
export function schedule(
  batches: number,
  transfer: number,
  kernel: number,
  mode: 'Serial' | 'Pipeline' | 'Unsafe',
) {
  const moves: Span[] = [],
    kernels: Span[] = [];
  for (let i = 0; i < batches; i++) {
    const slotFree = kernels[i - (mode === 'Serial' ? 1 : 2)]?.end ?? 0;
    const copyStart = Math.max(slotFree, moves[i - 1]?.end ?? 0);
    const copyEnd = copyStart + transfer;
    const start = Math.max(
      kernels[i - 1]?.end ?? 0,
      mode === 'Unsafe' ? slotFree : copyEnd,
    );
    moves.push({ start: copyStart, end: copyEnd });
    kernels.push({ start, end: start + kernel });
  }
  const valid = kernels.every(({ start }, i) => start >= moves[i].end);
  const finish = valid ? (kernels[batches - 1]?.end ?? 0) : null;
  return { moves, kernels, finish };
}
