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
export const conceptSteps = [
  {
    id: 'task',
    name: 'Why remember?',
    question: 'How can you answer after the clue has passed?',
    watch: 'Follow the starred letters. At ?, name the most recent one.',
    takeaway: 'A useful answer can depend on an earlier input.',
    text: 'The question mark contains no clue by itself. Something from earlier in the sequence must still be available.',
  },
  {
    id: 'state',
    name: 'Carry a state',
    question: 'What could the model carry to the next position?',
    watch:
      'A state is a small set of numbers that travels forward and changes as inputs arrive.',
    takeaway: 'A state carries information from one position to the next.',
    text: 'Our first rule replaces the state with every letter. It remembers something, but a later unstarred letter overwrites the useful one.',
  },
  {
    id: 'selection',
    name: 'Choose the update',
    question: 'Does every input deserve the same update?',
    watch:
      'Compare copying every letter with updating only when a starred letter arrives.',
    takeaway: 'The current input can change how memory is updated.',
    text: 'A starred letter replaces our teaching state; an unstarred letter leaves it alone. This solves this small task. Mamba learns numerical, input-dependent updates rather than using this hand-written star rule.',
  },
  {
    id: 'block',
    name: 'Connect this to Mamba',
    question: 'Where does that idea live inside Mamba?',
    watch:
      'Find the running state inside the block. The other operations prepare its inputs and shape its output.',
    takeaway:
      'Mamba is a sequence-model architecture built around selective state updates.',
    text: 'It combines short-range convolution, an input-dependent state-space update and output gating. One block produces representations; a task head turns them into predictions.',
  },
  {
    id: 'output',
    name: 'Read an answer',
    question: 'How does a memory become a prediction?',
    watch:
      'Read the three teaching-state coordinates at ?. Then distinguish this rule from a trained model.',
    takeaway:
      'The state is an internal representation; the output depends on the task.',
    text: 'Our scripted reader picks the stored letter. A trained model learns its representations and prediction head from a loss. A language-model head, for example, produces scores for possible next tokens.',
  },
];
