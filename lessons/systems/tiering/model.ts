export const traces = {
  Returning: 'ABACABDAB',
  Unique: 'ABCDEFGHI',
};

export const paths = ['Discard', 'Host', 'Storage'] as const;
type Policy = (typeof paths)[number];

export function trace(requests: string, capacity: number) {
  const stack: string[] = [];
  let hits = 0;
  return Array.from(requests, (prefix) => {
    const found = stack.indexOf(prefix);
    const hit = found >= 0;
    if (hit) {
      hits++;
      stack.splice(found, 1);
    }
    const evicted = stack.length === capacity ? stack.pop() : undefined;
    stack.unshift(prefix);
    return { prefix, hit, hits, evicted, cache: [...stack] };
  });
}

export const bytesPerToken = 32 * 2 * 8 * 128 * 2;

// Each hop is serial and symmetric. Time in ms, bandwidth in GiB/s.
function hop(bytes: number, bandwidth: number, setup: number) {
  return setup + (1000 * bytes) / 2 ** 30 / bandwidth;
}
export function costs(tokens: number, bandwidth: number) {
  const bytes = tokens * bytesPerToken;
  const host = hop(bytes, bandwidth, 0.2);
  const storage = hop(bytes, 4, 1);
  return { mib: bytes / 2 ** 20, host, storage, rebuild: (20 * tokens) / 512 };
}

export function price(
  events: ReturnType<typeof trace>,
  policy: Policy,
  bandwidth: number,
) {
  const backing = new Set<string>();
  let reads = 0,
    writes = 0,
    builds = 0;
  for (const { hit, prefix, evicted } of events) {
    if (hit) continue;
    if (evicted && policy !== 'Discard' && !backing.has(evicted)) {
      backing.add(evicted);
      writes++;
    }
    if (backing.has(prefix)) reads++;
    else builds++;
  }
  const { host, storage, rebuild } = costs(512, bandwidth);
  const transfer = host + (policy === 'Storage' ? storage : 0);
  const read = reads * transfer,
    write = writes * transfer,
    compute = builds * rebuild;
  return {
    reads,
    writes,
    builds,
    read,
    write,
    compute,
    total: read + write + compute,
  };
}
