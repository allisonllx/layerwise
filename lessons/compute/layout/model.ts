export type View = 'Original' | 'Transpose' | 'Packed copy';

const sequence = (length: number) => Array.from({ length }, (_, i) => i);

export function tensor(
  columns: number,
  start: number,
  index: number,
  view: View,
) {
  const packed = view === 'Packed copy';
  const width = view === 'Original' ? columns : 12 / columns;
  const height = 12 / width;
  const rowStride = view === 'Transpose' ? 1 : width;
  const colStride = view === 'Transpose' ? columns : 1;
  const offset = packed ? 0 : start;
  const storage = packed
    ? sequence(12).map(
        (i) => 10 + start + (i % width) * columns + Math.floor(i / width),
      )
    : sequence(16).map((i) => 10 + i);
  const cells = sequence(12).map((i) => {
    const row = Math.floor(i / width);
    const col = i % width;
    const slot = offset + row * rowStride + col * colStride;
    return { row, col, slot, value: storage[slot] };
  });
  return {
    cells,
    storage,
    offset,
    width,
    height,
    rowStride,
    colStride,
    selected: cells[index],
  };
}

// Coordinates refer to the input tile. A warp has fixed threadIdx.y.
export function transpose(block: number, warp: number, readRows: boolean) {
  const bx = block % 2,
    by = Math.floor(block / 2);
  const lanes = sequence(32).map((lane) => {
    const row = by * 32 + (readRows ? warp : lane);
    const col = bx * 32 + (readRows ? lane : warp);
    return { row, col, read: 64 * row + col, write: 64 * col + row };
  });
  const count = (key: 'read' | 'write') =>
    new Set(lanes.map((l) => Math.floor(l[key] / 8))).size;
  return { bx, by, lanes, reads: count('read'), writes: count('write') };
}

export type Pattern = 'Column' | 'Row' | 'Broadcast';

export function banks(pad: number, pattern: Pattern) {
  const pitch = 32 + pad;
  const groups = sequence(32).map(() => new Set<number>());
  const lanes = sequence(32).map((lane) => {
    const row = pattern === 'Column' ? lane : 0;
    const col = pattern === 'Row' ? lane : 0;
    const word = pitch * row + col;
    const bank = word % 32;
    groups[bank].add(word);
    return { row, col, word, bank };
  });
  const counts = groups.map((group) => group.size);
  return {
    lanes,
    counts,
    bytes: pitch * 32 * 4,
    degree: Math.max(...counts),
    used: counts.filter(Boolean).length,
  };
}
