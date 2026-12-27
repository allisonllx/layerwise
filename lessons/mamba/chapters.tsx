import type { ReactNode } from 'react';
import type { mambaChapterIds } from '../../lib/lesson-catalog';

export type ChapterId = (typeof mambaChapterIds)[number];
type Chapter = {
  label: string;
  title?: ReactNode;
  play?: string;
  lead?: string;
  body?: string;
  prompt?: string;
  panel?: string;
  caption?: string;
  next?: string;
  note?: [string, string];
  prediction?: [string, string[], number, string];
  calculation?: number;
};

export const chapters: Record<ChapterId, Chapter> = {
  task: { label: 'First look' },
  state: {
    label: 'Memory',
    title: (
      <>
        What if you only have <em>one sticky note?</em>
      </>
    ),
    play: 'Remember one letter at a time',
    lead: 'Imagine the cards slide past one at a time. Once a card goes by, you can’t look back. You get one sticky note and room for one letter.',
    body: 'Let’s try the simplest rule. Every time a letter arrives, erase the old one and write down the new one. When the question mark comes, read your note.',
    prompt:
      'Press Play. Watch what happens to the B when the last C comes along.',
    panel: 'Write down every letter',
    caption:
      'The note is our state. It’s the information we carry from one position to the next.',
    next: 'Change the rule',
    note: [
      'Would a bigger note help?',
      'You could copy the whole sequence if you had enough paper. But our question only needs one letter. We can solve it by changing when we write.',
    ],
  },
  selection: {
    label: 'Selection',
    title: (
      <>
        When should we <em>leave the note alone?</em>
      </>
    ),
    play: 'Compare two ways to update memory',
    lead: 'The last C erased a perfectly good answer. What if we only pick up the pencil when we see a star?',
    body: 'Give two people the same cards. One writes every letter. The other writes only starred letters. Each person still has room for just one letter.',
    prompt:
      'Play both rules together. Try the longer gap and watch which note changes.',
    panel: 'Same cards, different notes',
    caption:
      'We wrote both rules ourselves. The second one uses a clue on the current card to decide whether to update its state.',
    next: 'Move the stars',
    prediction: [
      'If an unstarred C follows a starred B, what should the second note say?',
      ['B', 'C'],
      0,
      'The C has no star, so the B stays on the note.',
    ],
  },
  output: {
    label: 'Reading the note',
    title: (
      <>
        Where did the <em>answer</em> come from?
      </>
    ),
    play: 'Move a star and check the answer',
    lead: 'Let’s give the computer a version of our note. We’ll use three boxes, one each for A, B and C. A 1 in a box tells us which letter is on the note.',
    body: 'Whenever a starred letter arrives, we put a 1 in its box and clear the others. At the question mark we look for the 1. If no letter had a star, all three boxes stay empty.',
    prompt:
      'Tap a letter to add or remove its star. Can you change the answer without moving a single letter?',
    panel: 'Edit the stars on your cards',
    caption:
      'Keep your changes. We’ll use these cards in a small Mamba block next.',
    next: 'Give Mamba the cards',
    note: [
      'Could a network learn this game?',
      'We could show it many sequences with the right letter at the end of each one. A prediction layer would score the letters. Training would adjust the weights when the model gave the correct letter a low score. Our little game uses an explicit rule so we can see why it works.',
    ],
  },
  sequence: {
    label: 'Inputs',
    title: (
      <>
        How does Mamba <em>see a card?</em>
      </>
    ),
    play: 'Give each card two numbers',
    lead: 'The star rule worked because we knew exactly what to remember. In a sentence, nobody puts a star on the words that will matter later.',
    body: 'Mamba is a model that reads a sequence and learns what to carry forward. Let’s look inside one small part of it, called a block. We chose its weights by hand so we can follow the math. It hasn’t learned to play our game.',
    prompt:
      'Pick a card. Follow its letter and star into the two input numbers.',
    panel: 'From a card to a pair of numbers',
    caption:
      'We send the letters through the block and stop at the question mark. The star is now just a number the block can use.',
    next: 'See the block',
    calculation: 0,
    note: [
      'Why these numbers?',
      'We chose short codes so you can check the sums. Larger language models learn a list of numbers called an embedding for each token. The values in an embedding can pick up patterns in how words are used.',
    ],
  },
  overview: {
    label: 'The big picture',
    title: (
      <>
        Where does the <em>memory</em> live?
      </>
    ),
    play: 'Find the memory inside Mamba',
    lead: 'Every card takes a trip through the same block. A few numbers from that trip travel on to the next card. Those numbers are the state.',
    body: 'Think of four people reading the same cards. Each gets a sticky note with room for two numbers. We’ll call each reader a channel and each space on the note a cell. That gives us eight cells in all.',
    prompt:
      'Pick the state update. Then pick the gate. Which one changes what the next card inherits?',
    panel: 'One pass through the block',
    caption:
      'We’ll follow one channel first. The other three do the same kinds of calculations with their own values.',
    next: 'Look one card back',
    note: [
      'How does this compare with attention?',
      'In the Transformer lesson, a token could look back at individual earlier tokens. Here each position receives a fixed-size summary of the past, plus a short window of recent inputs. Some details can get lost.',
    ],
  },
  'local-context': {
    label: 'Local context',
    title: (
      <>
        What came <em>just before?</em>
      </>
    ),
    play: 'Mix two neighboring cards',
    lead: 'Think about the word “bank”. Reading “river” just before it helps you make sense of it. Mamba has a short path for picking up clues from nearby inputs.',
    body: 'First we combine the letter code and star into a number for each channel. In this example, we take 80% of the current number and 20% of the previous one. This sliding calculation is a convolution.',
    prompt:
      'Pick the first card, then the second. Where does the previous number come from each time?',
    panel: 'A window two cards wide',
    caption:
      'A curve called SiLU shrinks small inputs and lets large positive ones through almost unchanged. We’ll use the result, u, to update memory.',
    next: 'Try a different star',
    calculation: 1,
    note: [
      'Where did 80% and 20% come from?',
      'We chose those weights for the demonstration. A trained block learns convolution weights for each channel. They can be negative and don’t have to add up to one. The window only looks back, so the convolution is causal.',
    ],
  },
  controls: {
    label: 'Selective updates',
    title: (
      <>
        What difference does <em>a star</em> make?
      </>
    ),
    play: 'Change one input and compare',
    lead: 'In our game, the star meant “replace the letter”. Here it changes the number going into the block. That can change how much of the old state survives and what we add.',
    body: 'We’ll run the same cards twice and change one star. From the processed input u, the block computes a step size Δ and write weights B. This B is a number for a cell, separate from the letter on a card. A larger step leaves less of the old memory. The write weights help decide what replaces it. Both runs start this card with the same memory.',
    prompt:
      'Pick a card and compare the two columns. Does the block still add something when the star is missing?',
    panel: 'One card, with and without its star',
    caption:
      'The same weights produce different updates for different inputs. That’s what makes this a selective state space model.',
    next: 'Update one cell',
    calculation: 2,
    note: [
      'What sets the amounts?',
      'The processed input u gives us a step size Δ and two write coefficients B. A larger Δ leaves less of the old state because the decay rate A is negative. The new contribution is Δ × B × u. These letters name parts of the equation, separate from the letters on the cards.',
    ],
  },
  update: {
    label: 'State update',
    title: (
      <>
        What stays and <em>what gets added?</em>
      </>
    ),
    play: 'Update a single memory cell',
    lead: 'Let’s follow the shaded column from the last page. Its final number lands in one of the eight cells below. We’ve highlighted that cell for you.',
    body: 'Start with the value left by the previous card. Multiply it by the fraction we keep, then add the new contribution. That sum becomes the starting value for the next card.',
    prompt:
      'Step through the cards. Check that “After” on one card becomes “Before” on the next.',
    panel: 'Inside the running state',
    caption:
      'Each card updates all eight cells. Choosing a cell changes which calculation you see.',
    next: 'Trace an earlier card',
    calculation: 3,
    prediction: [
      'A cell holds 10. We keep half and add 2. What does it hold now?',
      ['5', '7'],
      1,
      'Half of 10 is 5. Adding 2 leaves 7 for the next card.',
    ],
  },
  history: {
    label: 'Memory over time',
    title: (
      <>
        How much of the <em>first card</em> is left?
      </>
    ),
    play: 'Trace a contribution across the sequence',
    lead: 'Say the first card adds 8 to a cell. If each new card keeps half of what came before, that original 8 dwindles to 4, then 2.',
    body: 'Mamba can keep a different fraction each time. We can follow the part written at each position and see how much of it still contributes to the cell you picked.',
    prompt:
      'Try the longer gap. Move along the row and watch the first contribution shrink.',
    panel: 'What’s in this cell now?',
    caption:
      'We’ve separated the contributions so you can see them. The block only carries their sum in this cell.',
    next: 'Read the state',
    calculation: 3,
    note: [
      'Is this a list of remembered letters?',
      'Each bar shows what remains of one numerical addition. The addition itself can include a clue from the preceding card through the convolution. You can’t generally work backwards from the sum to recover every letter.',
    ],
  },
  readout: {
    label: 'Reading the state',
    title: (
      <>
        Which parts of memory <em>help now?</em>
      </>
    ),
    play: 'Read two cells together',
    lead: 'We’ve followed one cell for a while. Look at its neighbor in the same channel. Now we have two numbers on our sticky note. How much should each one count for this card?',
    body: 'The block combines the four processed inputs to get two reading weights, together called C. Multiply each cell by its weight and add the results. That sum is the readout.',
    prompt:
      'Change the channel. The two cells change, but do the reading weights change too?',
    panel: 'Two cells, one readout',
    caption:
      'In this block, all four channels share the same two reading weights at a given position. Moving to a new card can change those weights.',
    next: 'Follow the output',
    calculation: 4,
    note: [
      'Does reading erase the state?',
      'No. The readout uses the updated state to make an output for this position. The same state travels on to the next position.',
    ],
  },
  gate: {
    label: 'Output gate',
    title: (
      <>
        What leaves <em>the block?</em>
      </>
    ),
    play: 'Follow the output gate',
    lead: 'We can hand the sticky note to the next card now. But we still have to produce an output for this card. That’s where the other branch of the diagram comes in.',
    body: 'First we add a little of the current input, u, to the readout. That gives the input a shortcut around the memory cells. The other branch gives us a number called the gate. We multiply the sum by that number.',
    prompt:
      'Bypass the gate, then put it back. Watch the output change while the state stays put.',
    panel: 'Try the same update with two outputs',
    caption:
      'Two weighted sums combine the four channels into two output features. A trained model could use features like these to score possible answers.',
    next: 'Put it together',
    calculation: 4,
    note: [
      'Is the gate a percentage?',
      'The gate can be negative or greater than one. We calculate it by mixing the letter code and star with their own weights, then applying SiLU. Bypassing it means multiplying by 1 in every channel.',
    ],
  },
  block: {
    label: 'The whole block',
    title: (
      <>
        Back to <em>the sticky note</em>
      </>
    ),
    play: 'Put the Mamba block together',
    lead: 'We started with a note that could hold one letter. Changing when we wrote on it was enough to solve the game.',
    body: 'Mamba carries numbers instead. Each new input helps decide how much of the old state survives, what gets added and which parts to read. The gate shapes the output for this position.',
    prompt:
      'Pick any part of the diagram to revisit its calculation with your cards.',
    panel: 'Your cards through Mamba-1',
    prediction: [
      'A cell holds 8. Two blank cards each keep a quarter of the old value and add nothing. What survives?',
      ['0.5', '2', '4'],
      0,
      'The first update leaves 8 × ¼ = 2. The next keeps a quarter of that, leaving 0.5. A long wait can erase a clue even without a new one.',
    ],
    caption:
      'These two output numbers are features. To answer the letter question we’d still need a prediction layer and training examples.',
    note: [
      'What stays the same as a sequence grows?',
      'This mixer still has eight state cells and a small buffer for the convolution. A longer sequence takes more steps. Real models can stack many blocks and use much wider states.',
    ],
  },
};
