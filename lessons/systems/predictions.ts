import type { Question } from '../../components/prediction';

// A small set of transfer questions, keyed by stable lesson and chapter IDs.
export const predictions: Partial<Record<string, Question>> = {
  'position/rotation': [
    'Move two words three places to the right, keeping both original vectors fixed. What happens to their RoPE score?',
    ['It changes', 'It stays the same'],
    1,
    'Each pair turns by the same extra angle on both sides. Their lengths and the angle between them stay the same, so the dot product does too. Editing the query itself can change that angle.',
  ],
  'reach/paths': [
    'With a width of four, a local layer can look back three places. How soon can token 11 use a message from token 5?',
    ['In one layer', 'After two layers'],
    1,
    'In layer 1, token 8 can read token 5. In layer 2, token 11 can read token 8. Those two hops allow the message through. How much survives depends on the attention weights.',
  ],
  'gradients/slope': [
    'At even odds both questions have the same loss. Should we move the score for 4 the same way for both?',
    ['No', 'Yes'],
    0,
    'For 2 + 2 we want more probability on 4. For 2 + 3 we want less. The height of the curve is the same at even odds, but its tilt reverses.',
  ],
  'finetuning/lora': [
    'Both adapter matrices start at zero. Can a larger learning rate get the first update moving here?',
    ['Yes', 'No'],
    1,
    'Each factor’s gradient contains the other factor. With both zero, the optimiser has zero to multiply by the learning rate. A nonzero starting A gives B a signal.',
  ],
  'preferences/dpo': [
    'Both models give the chosen answer 90%. Has the writer gained ground on the reference?',
    ['They are level', 'Yes'],
    0,
    'Each assigns 9-to-1 odds. Their log odds cancel, leaving zero margin. The preference label still asks the writer to move.',
  ],
  'inference/cache': [
    'Two users have the same last word but different earlier words. Can the server safely reuse the full cached prefix?',
    ['No', 'Yes'],
    0,
    'Earlier context can change the hidden state of the last word. Its deeper keys and values can differ even when its spelling matches.',
  ],
  'flash/online': [
    'A new maximum cuts both running totals in half. Before adding the new tile, what happens to the old weighted average?',
    ['It stays the same', 'It halves'],
    0,
    'The average is one total divided by the other. Halving both leaves the ratio alone, just as 6 ÷ 2 and 3 ÷ 1 both give 3. Adding the new tile can then change the average.',
  ],
  'quantization/scales': [
    'Split one group of eight weights into four pairs. What takes up more room if the codes stay four bits wide?',
    ['Weight codes', 'Scales'],
    1,
    'Eight codes still use four bytes. Four groups need four scales in place of one. The extra metadata can outweigh the savings on tiny examples.',
  ],
  'ranking/reranking': [
    'The best page came fourth. You can afford to rescore three pages. Can a perfect reranker put it first?',
    ['Yes', 'No'],
    1,
    'The reranker only sees the first three. Recovering the page means changing the first search or paying for a larger candidate set.',
  ],
  'evaluations/coverage': [
    'Keep the model and its threshold fixed. Can the number of missed violations per 100 requests rise?',
    ['Yes', 'No'],
    0,
    'A larger share of difficult cases can raise the average even if each group’s own rate stays fixed. Check the mix of cases as well as the model.',
  ],
  'robot-evaluation/trials': [
    'Would more trials on one floor establish how often the robot succeeds on a different surface?',
    ['Yes', 'No'],
    1,
    'Repetition narrows uncertainty about the tested floor. It cannot tell you how much grip a different surface offers.',
  ],
};
