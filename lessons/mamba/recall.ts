export type RecallToken = { letter: string; marked: boolean };
export const recallExamples: { name: string; tokens: RecallToken[] }[] = [
  {
    name: 'Two starred letters',
    tokens: [
      { letter: 'A', marked: true },
      { letter: 'C', marked: false },
      { letter: 'B', marked: true },
      { letter: 'C', marked: false },
      { letter: '?', marked: false },
    ],
  },
  {
    name: 'Same letters, only A is starred',
    tokens: [
      { letter: 'A', marked: true },
      { letter: 'C', marked: false },
      { letter: 'B', marked: false },
      { letter: 'C', marked: false },
      { letter: '?', marked: false },
    ],
  },
  {
    name: 'A longer gap',
    tokens: [
      { letter: 'B', marked: true },
      { letter: 'C', marked: false },
      { letter: 'A', marked: false },
      { letter: 'C', marked: false },
      { letter: 'A', marked: false },
      { letter: 'C', marked: false },
      { letter: '?', marked: false },
    ],
  },
];
/** Explicit hand-written teaching rules, not a trained model or exact Mamba recurrence. */
export function recallState(
  tokens: RecallToken[],
  count: number,
  selective: boolean,
) {
  let remembered: string | null = null;
  for (const token of tokens.slice(0, count)) {
    if (token.letter !== '?' && (!selective || token.marked))
      remembered = token.letter;
  }
  return remembered;
}
export const recallVector = (letter: string | null) =>
  ['A', 'B', 'C'].map((v) => (v === letter ? 1 : 0));

// Short, distinct codes for the arithmetic walkthrough. The question mark
// is where we check the game, not a fifth input to the mixer.
export const cardCodes: Record<string, number> = { A: 0.5, B: 1, C: 0.2 };
export function encodeCards(tokens: RecallToken[]) {
  const cards = tokens.filter((t) => t.letter !== '?');
  return {
    name: 'Your cards',
    values: cards.map((t) => cardCodes[t.letter]),
    marks: cards.map((t) => Number(t.marked)),
  };
}
