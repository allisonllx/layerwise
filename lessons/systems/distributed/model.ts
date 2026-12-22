// Equal-sized, independent jobs. Each job is one row-parallel linear map.
// Exchange complete partial outputs, simultaneously in both directions.
export function placement(jobs: number, gbps: number) {
  const exchange = 0.1 + 8 / gbps;
  return {
    exchange,
    replicas: Math.ceil(jobs / 2) * 8,
    shards: jobs * (4 + exchange),
  };
}

// Forward-only pipeline. Each stage takes one tick. -1 means empty.
export function pipeline(stages: number, batches: number) {
  const ticks = batches + stages - 1;
  const rows = Array.from({ length: stages }, (_, stage) =>
    Array.from({ length: ticks }, (_, tick) => {
      const job = tick - stage;
      return job >= 0 && job < batches ? job : -1;
    }),
  );
  return { ticks, rows, empty: stages * (ticks - batches) };
}

// Two ranks with eight input tokens each. A top-1 router visits tokens
// alternately from ranks 0 and 1, assigning the first a to expert A.
export function route(a: number) {
  const tokens = Array.from({ length: 16 }, (_, i) => ({
    id: i + 1,
    from: i % 2,
    to: i < a ? 0 : 1,
  }));
  const arrivals = [0, 1].map((dest) => tokens.filter((t) => t.to === dest));
  const remote = tokens.filter((t) => t.from !== t.to).length;
  const ticks = Math.max(a, 16 - a);
  return { tokens, arrivals, ticks, remote, idle: 2 * ticks - 16 };
}

// 32 layers, 8 KV heads, 128 channels, two bytes per element in both K and V.
export function handoff(tokens: number, gbps: number, wait: number) {
  const bytes = tokens * 32 * 8 * 128 * 2 * 2;
  const transfer = 0.2 + bytes / (gbps * 1e6);
  const local = wait + 3;
  const split = transfer + 3;
  return { bytes, transfer, local, split };
}
