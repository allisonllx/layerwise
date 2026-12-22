export type Policy = 'Whole prompt' | 'Decode first' | 'Prompt first';
export type Call = {
  start: number;
  end: number;
  prompt: number;
  decode: number;
  first: boolean;
};

export function run(tokens: number, budget: number, priority: Policy) {
  if (![tokens, budget].every((v) => Number.isSafeInteger(v) && v >= 1))
    throw new RangeError('Expected positive token counts');
  const calls: Call[] = [];
  let now = 0;
  let ttft = 0;
  let remaining = tokens;
  let gap = 0;
  let last = 0;
  const replies = 6;
  let left = replies;
  while (left || remaining) {
    let prompt, decode;
    if (priority === 'Whole prompt') {
      prompt = remaining;
      decode = Number(!remaining);
    } else if (priority === 'Decode first') {
      decode = Number(left > 0);
      prompt = Math.min(remaining, budget - decode);
    } else {
      prompt = Math.min(remaining, budget);
      decode = Number(left > 0 && budget > prompt);
    }
    const end = now + 2 + prompt + decode;
    remaining -= prompt;
    left -= decode;
    const first = prompt > 0 && remaining === 0;
    if (first) ttft = end;
    if (decode) {
      gap = Math.max(gap, end - last);
      last = end;
    }
    calls.push({ start: now, end, prompt, decode, first });
    now = end;
  }
  return {
    calls,
    gap,
    ttft,
    duration: now,
    rate: (1000 * (replies + 1)) / now,
  };
}
