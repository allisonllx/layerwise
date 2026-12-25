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
  const { host, storage, rebuild } = costs(512, bandwidth);
  const transfer = host + (policy === 'Storage' ? storage : 0);
  const ledger = events.map(({ hit, prefix, evicted }) => {
    const write = !!evicted && policy !== 'Discard' && !backing.has(evicted);
    if (write) backing.add(evicted);
    const action = hit ? 'GPU hit' : backing.has(prefix) ? 'Read' : 'Build';
    const cost =
      (write ? transfer : 0) +
      (hit ? 0 : action === 'Read' ? transfer : rebuild);
    return { prefix, evicted, write, action, cost };
  });
  const reads = ledger.filter((e) => e.action === 'Read').length;
  const writes = ledger.filter((e) => e.write).length;
  const builds = ledger.filter((e) => e.action === 'Build').length;
  const read = reads * transfer,
    write = writes * transfer,
    compute = builds * rebuild;
  return {
    reads,
    writes,
    transfer,
    ledger,
    builds,
    read,
    write,
    compute,
    total: read + write + compute,
  };
}
