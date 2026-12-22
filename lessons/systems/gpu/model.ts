// A teaching SM. Only whole blocks fit. All block sizes are multiples of 32.
export function residence(
  threads: number,
  registers: number,
  sharedKiB: number,
) {
  const warps = threads / 32;
  const limits = [
    { label: 'Block slots', count: 16 },
    { label: 'Warp slots', count: Math.floor(64 / warps) },
    { label: 'Registers', count: Math.floor(65536 / (registers * threads)) },
    { label: 'Shared memory', count: Math.floor(64 / sharedKiB) },
  ];
  const blocks = Math.min(...limits.map((l) => l.count));
  return { warps, blocks, limits, occupancy: (blocks * warps) / 64 };
}

// All lanes active. Each lane loads one distinct 32-bit word.
export function sectors(stride: number, offset: number) {
  const rows = new Map<number, number[]>();
  for (let lane = 0; lane < 32; lane++) {
    const word = offset + lane * stride;
    const id = Math.floor(word / 8);
    const row = rows.get(id) ?? Array<number>(8).fill(-1);
    row[word % 8] = lane;
    rows.set(id, row);
  }
  return { rows: [...rows], useful: 128, requested: rows.size * 32 };
}

// Decimal TFLOP/s and TB/s. This bound assumes perfect overlap.
export function roofline(intensity: number, bandwidth: number, peak = 64) {
  const memory = intensity * bandwidth;
  return {
    bound: Math.min(memory, peak),
    peak,
    ridge: peak / bandwidth,
    memory,
  };
}
