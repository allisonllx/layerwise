// One dense decoder replica, tied embedding and output matrix. Decimal
// device rates, binary storage capacities. All times are milliseconds.
export const shapes = {
  Compact: { layers: 16, d: 2048, ff: 5632, heads: 16, kv: 4, vocab: 32000 },
  Large: { layers: 32, d: 4096, ff: 11008, heads: 32, kv: 8, vocab: 32000 },
};
export type Device = {
  model: keyof typeof shapes;
  weights: 1 | 2;
  tflops: number;
  bandwidth: number; // TB/s
};
export const startup = 0.05;
export const tile = 64;
export const pageSize = 16;
export const MiB = 2 ** 20;

export function layout(device: Device) {
  const { layers, d, ff, heads, kv, vocab } = shapes[device.model];
  const k = (d * kv) / heads;
  const parameters =
    layers * (d * (d + 2 * k) + d * d + 3 * d * ff) + d * vocab;
  return {
    parameters,
    weightBytes: parameters * device.weights,
    kvBytes: layers * 2 * k * 2,
    k,
  };
}

export function stage(
  name: string,
  flops: number,
  bytes: number,
  device: Device,
) {
  const math = flops / (device.tflops * 1e9);
  const memory = bytes / (device.bandwidth * 1e9);
  return { name, flops, bytes, math, memory, ms: Math.max(math, memory) };
}

export type Input = {
  context: number;
  tokens: number;
  decode: boolean;
  emit: boolean;
};

// Query tile t reads the causal prefix through its final key once. Within
// the tile we count only useful query/key pairs (no masked padding FLOPs).
export function attentionCounts(context: number, tokens: number) {
  const full = Math.floor(tokens / tile);
  return {
    pairs: context * tokens + (tokens * (tokens + 1)) / 2,
    reads:
      full * context +
      (tile * full * (full + 1)) / 2 +
      (tokens % tile ? context + tokens : 0),
  };
}

export function cost(inputs: Input[], device: Device) {
  const { layers, d, ff, vocab } = shapes[device.model];
  const { k, kvBytes } = layout(device);
  const n = inputs.reduce((s, w) => s + w.tokens, 0);
  const emitted = inputs.filter((w) => w.emit).length;
  if (
    !n ||
    inputs.some(
      (w) =>
        !Number.isSafeInteger(w.context) ||
        w.context < 0 ||
        !Number.isSafeInteger(w.tokens) ||
        w.tokens < 1 ||
        (w.decode && (w.tokens !== 1 || !w.emit)),
    ) ||
    ![device.tflops, device.bandwidth].every((x) => Number.isFinite(x) && x > 0)
  )
    throw new RangeError('Invalid call');
  let weights = 0;
  let kvRead = 0;
  function linear(
    name: string,
    rows: number,
    x: number,
    y: number,
    repeats = layers,
  ) {
    const matrix = x * y * repeats;
    weights += matrix * device.weights;
    return stage(
      name,
      2 * rows * matrix,
      device.weights * matrix + 2 * rows * (x + y) * repeats,
      device,
    );
  }
  function attention(decode: boolean) {
    let rows = 0,
      reads = 0,
      pairs = 0;
    for (const w of inputs) {
      if (w.decode !== decode) continue;
      const counts = attentionCounts(w.context, w.tokens);
      rows += w.tokens;
      reads += counts.reads;
      pairs += counts.pairs;
    }
    kvRead += kvBytes * reads;
    return stage(
      decode ? 'Decode attention' : 'Prefill attention',
      4 * d * layers * pairs,
      kvBytes * reads + 4 * rows * d * layers,
      device,
    );
  }
  // Summing over identical layers inside a single stage preserves the
  // max because both FLOPs and traffic scale by the same layer count.
  const stages = [
    linear('Q, K and V', n, d, d + 2 * k),
    attention(false),
    attention(true),
    linear('Attention output', n, d, d),
    linear('MLP gate and up', n, d, 2 * ff),
    stage('Gating traffic', 0, 6 * n * ff * layers, device),
    linear('MLP down', n, ff, d),
  ].filter((s) => s.ms > 0);
  if (emitted) stages.push(linear('Vocabulary', emitted, d, vocab, 1));
  const kvWrite = kvBytes * n; // already included in QKV output writes
  const bytes = stages.reduce((s, c) => s + c.bytes, 0);
  const activations = bytes - weights - kvWrite - kvRead;
  const total = (compute: number, bandwidth: number) =>
    startup +
    stages.reduce(
      (s, c) => s + Math.max(c.math / compute, c.memory / bandwidth),
      0,
    );
  return {
    stages,
    weights,
    kvRead,
    kvWrite,
    activations,
    bytes,
    ms: total(1, 1),
    doubleCompute: total(2, 1),
    doubleBandwidth: total(1, 2),
  };
}
