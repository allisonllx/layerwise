export const prompt = ['We', 'took', 'the', 'canoe', 'to', 'the'];
export const reply = ['bank', 'and', 'tied', 'it', 'up', '.'];

// A frame represents a completed pass. The sampled token has no KV entry yet.
export function generation(frame: number, cached: boolean) {
  const inputs = prompt.concat(reply.slice(0, frame));
  const reused = cached && frame > 0 ? inputs.length - 1 : 0;
  return {
    inputs,
    reused,
    emitted: reply[frame],
    stored: cached ? inputs.length : 0,
    processed: cached
      ? inputs.length
      : (frame + 1) * (prompt.length + frame / 2),
  };
}

export const budgetMiB = 1024;
export function footprint(tokens: number, heads: number) {
  const bytesPerToken = 2 * 32 * heads * 128 * 2;
  const usedMiB = (tokens * bytesPerToken) / 2 ** 20;
  return { bytesPerToken, usedMiB, remainingMiB: budgetMiB - usedMiB };
}

// Idealized dense part only. 2 billion weights, two bytes per weight and
// two floating point operations per multiply-add, read once per model pass.
export function clock(
  promptTokens: number,
  outputs: number,
  queuedMs: number,
  teraFlops: number,
) {
  const transferMs = (4e9 / 1e12) * 1000;
  const arithmeticMs = (tokens: number) =>
    ((tokens * 4e9) / (teraFlops * 1e12)) * 1000;
  const computeMs = arithmeticMs(promptTokens);
  const prefillMs = Math.max(transferMs, computeMs);
  const decodeMs = Math.max(transferMs, arithmeticMs(1));
  const ttft = queuedMs + prefillMs;
  const times = Array.from({ length: outputs }, (_, i) => ttft + i * decodeMs);
  const duration = times[outputs - 1];
  return {
    times,
    transferMs,
    computeMs,
    prefillMs,
    ttft,
    duration,
    gap: outputs === 1 ? null : (duration - ttft) / (outputs - 1),
    rate: (1000 * outputs) / duration,
  };
}
