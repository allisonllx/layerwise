const full = ['A', 'B', 'B', 'C', 'C', 'D', 'E', ''];
export const width = 2;
export const newcomer = 'F';
export function release(pool: string[], owner: string) {
  return pool.map((id) => (id === owner ? '' : id));
}
const afterB = release(full, 'B');
const holes = release(afterB, 'D');

export function place(pool: string[], count: number, contiguous: boolean) {
  const free = pool.flatMap((id, i) => (id ? [] : [i]));
  const start = free.findIndex(
    (addr, i) => free[i + count - 1] === addr + count - 1,
  );
  const first = contiguous ? start : 0;
  if (first < 0 || free.length < count) return [];
  return free.slice(first, first + count);
}

function reserve(pool: string[], table: number[]) {
  return pool.map((id, i) => (table.includes(i) ? newcomer : id));
}

export function admission(frame: number, count: number) {
  const pool = frame === 0 ? full : frame === 1 ? afterB : holes;
  let longest = 0,
    run = 0;
  for (const id of pool) {
    run = id ? 0 : run + 1;
    longest = Math.max(longest, run);
  }
  const allocate = (contiguous: boolean) => {
    const table = frame === 3 ? place(pool, count, contiguous) : [];
    return { slots: reserve(pool, table), admitted: table.length > 0 };
  };
  return {
    free: pool.filter((id) => !id).length,
    longest,
    contiguous: allocate(true),
    paged: allocate(false),
  };
}

export const capacity = holes.filter((id) => !id).length * width;

export function append(frame: number) {
  const finished = frame > capacity;
  const tokens = finished ? 0 : frame;
  const table = place(holes, Math.ceil(tokens / width), false);
  const pool = reserve(holes, table);
  const logical = Math.floor((tokens - 1) / width);
  const address = tokens
    ? { logical, physical: table[logical], offset: (tokens - 1) % width }
    : null;
  return {
    tokens,
    finished,
    table,
    pool,
    address,
    tail: table.length * width - tokens,
  };
}

export const prompt = ['The', 'cat', 'sat', 'on', 'the', 'warm', 'red', 'rug'];
export const replacements = { cat: 'fox', warm: 'soft', rug: 'mat' };

export function sharing(
  change: keyof typeof replacements,
  size: number,
  ended: boolean,
) {
  const other = prompt.map((word) =>
    word === change ? replacements[change] : word,
  );
  const common = prompt.findIndex((word, i) => word !== other[i]);
  const shared = Math.floor(common / size);
  const n = prompt.length / size;
  const first = Array.from({ length: n }, (_, i) => i);
  const second = first.map((i) => (i < shared ? i : n + i - shared));
  const active = ended ? [second] : [first, second];
  const refs = Array.from(
    { length: 2 * n - shared },
    (_, i) => active.filter((row) => row.includes(i)).length,
  );
  const used = refs.filter(Boolean).length;
  return {
    other,
    first,
    second,
    refs,
    used,
    common,
    shared,
    saved: n * active.length - used,
  };
}
