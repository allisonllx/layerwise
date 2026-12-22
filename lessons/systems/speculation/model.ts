// Single-token greedy choices for every prefix reached in the three draft runs.
const table: Record<string, string> = {
  The: 'cat',
  'The cat': 'sat',
  'The dog': 'ran',
  'The dog sat': 'on',
  'The dog sat on': 'the',
  'The dog sat on the': 'rug',
  'The cat sat': 'on',
  'The cat sat by': 'the',
  'The cat sat by the': 'door',
  'The cat sat on': 'the',
  'The cat sat on the': 'mat',
};
export const proposals = {
  Early: ['dog', 'sat', 'on', 'the'],
  Late: ['cat', 'sat', 'by', 'the'],
  None: ['cat', 'sat', 'on', 'the'],
};
export function verify(draft: string[]) {
  const target = Array.from({ length: draft.length + 1 }, (_, i) => {
    const token = table[['The', ...draft.slice(0, i)].join(' ')];
    if (!token) throw new RangeError('Unknown prefix');
    return token;
  });
  const mismatch = draft.findIndex((word, i) => target[i] !== word);
  const kept = mismatch === -1 ? draft.length : mismatch;
  const output = [...draft.slice(0, kept), target[kept]];
  return { target, kept, output, discarded: draft.length - kept };
}

// Time measured in ordinary target steps. Acceptance is conditional on reaching a position.
export function estimate(
  k: number,
  p: number,
  draftCost: number,
  extraCost: number,
) {
  let tokens = 1;
  for (let i = 1; i <= k; i++) tokens += p ** i;
  const verification = 1 + k * extraCost;
  const cost = verification + k * draftCost;
  return { tokens, verification, cost, speed: tokens / cost };
}
