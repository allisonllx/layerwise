export const pages = [
  ['Two meanings'],
  [
    'The big picture',
    <>
      Where does the <em>clue</em> come in?
    </>,
    'You used one word to make sense of another. Where could a Transformer do that?',
    'Inside a Transformer block, attention gathers clues from the sentence. Then a small network called an MLP works on each word separately. Together they turn the starting numbers for “bank” into numbers that reflect the words around it.',
    'Pick a box to see what happens to “bank” there.',
    'From a sentence to a guess',
    'We’ll follow one block. A larger Transformer can pass the result through many more blocks before it makes a prediction.',
  ],
  [
    'Tokens',
    <>
      Where does <em>“bank”</em> begin?
    </>,
    'You can picture two different places when you read “bank”. For the model, that word starts out exactly the same in both sentences.',
    'A Transformer reads chunks of text called tokens. Here each word gets one token. Each token starts with a list of numbers, its embedding. We add another list to tell the model where the word sits.',
    'Pick the two copies of “the”. Which numbers change?',
    'A word and its position',
    'Real tokenizers can split a word into smaller pieces. We’ll stick to whole words here.',
  ],
  [
    'Self-attention',
    <>
      Which words <em>help?</em>
    </>,
    'If you could keep just one clue about “bank”, would you keep “took” or the thing you took?',
    'Self-attention lets a token gather information from words in its own sentence, including itself. Each gets a share, called a weight. A bigger share lets more of that token’s information through.',
    'Give the more useful clue a bigger share. Watch what reaches “bank”.',
    'Try setting the weights',
    'For this sketch we picked two words and made up their values. Next, the model will do the weighing.',
  ],
  [
    'Queries, keys & values',
    <>
      How does a word <em>get a score?</em>
    </>,
    'Imagine looking through your notes. You skim the headings to decide which pages to read.',
    'The query is what “bank” is looking for. Each token has a key, like a heading, and a value, like the notes underneath. The model compares the query with each key to score the match. It represents all three as lists of numbers.',
    'Pick another word. Its key and value change. The query still comes from “bank”.',
    'One query, seven keys',
    'These numbers come from a tiny untrained Transformer. Don’t expect it to pick up the same clues you did.',
  ],
  [
    'The causal mask',
    <>
      Can a word <em>peek ahead?</em>
    </>,
    'Imagine stopping after “We took”. If you’re trying to guess the next word, seeing it would give away the answer.',
    'A causal mask blocks every later token. A calculation called softmax turns the remaining scores into shares that add up to 100%. A higher score gets a larger share.',
    'Move along the sentence. See when the word “bank” first gets a share.',
    'From scores to weights',
    'Select “bank” to see the weights we’ll use next. We round the percentages for display.',
  ],
  [
    'Mixing values',
    <>
      What makes it <em>through?</em>
    </>,
    'A weight tells us how much to take. A value tells us what we’re taking.',
    'For “bank”, multiply each value by its weight and add the pieces. That gives us one mix. This model makes three mixes in parallel, each with its own queries, keys and values. We call each one an attention head.',
    'Switch heads and compare the totals. Can a word with a positive weight contribute a negative number?',
    'Inside an attention head',
    'Head 1 uses the weights you saw for “bank”. The other heads work out their own weights.',
  ],
  [
    'Adding context',
    <>
      What changed for <em>“bank”?</em>
    </>,
    'Now “bank” has information from the rest of the sentence. How does it keep what it started with?',
    'The model joins the three heads and combines their numbers to make an update. It adds that update to the original numbers for “bank”. This shortcut is a residual connection. The feed-forward network (MLP) then works on each token separately and adds a second update.',
    'Switch between “canoe” and “cash”. The starting number stays put. Which update changes first?',
    'Follow one number',
    'The starting list plus both updates gives us the output of one Transformer block. Larger models repeat this process many times.',
  ],
  [
    'Prediction',
    <>
      What comes <em>next?</em>
    </>,
    'Try finishing “We took the canoe to the bank …” in your head. Would you write the same ending if you’d taken cash?',
    'Our model uses the updated numbers for “bank” to score each possible next token. Softmax turns those scores into probabilities. Here the model has only 12 choices and has never trained on text.',
    'Swap the clue one last time. Look closely at the percentages, even if the top guess stays the same.',
    'Next token · top five',
    'Attention lets context affect the prediction. Training on many examples helps a model learn which clues matter.',
  ],
  [
    'Learning from labels',
    <>
      Can we teach it <em>which bank?</em>
    </>,
    'You chose a meaning. Our model guessed the next word. Even a perfect answer to one question might tell us little about the other.',
    'Keep the Transformer frozen. Give a new classifier two labelled examples, one for each meaning. It sees just the first number for “bank”. It can change one weight to turn that number into odds for river or money.',
    'Try a few training steps. Then give the classifier the number from before attention. Can it still separate the two sentences?',
    'Two examples · one trainable weight',
    'These are the very sentences we trained on. To test whether it learned a useful rule, we’d need fresh clues like “kayak” or “cheque”.',
  ],
  [
    'The whole Transformer',
    <>
      How does it <em>fit together?</em>
    </>,
    'Remember the two banks? Attention gave “bank” a slightly different set of numbers each time. A separate classifier could use that difference. Our untrained next-word predictor still prefers “cat” for both.',
    'The MLP worked on that new mix of information. At each plus sign, the model added the update to the numbers it started that part with. The result went on to shape the next guess.',
    'Pick a box, then choose a calculation to follow it in detail.',
    'Inside our Transformer',
    'Each side path is a residual connection. It carries a copy of the input.',
  ],
] as const;

export const predictions = {
  10: [
    'Two new sentences give the classifier exactly the same input number, but one means river and one means money. Could a different weight separate them?',
    ['Yes, with enough steps', 'No, both get the same score'],
    1,
    'The same input times the same weight gives the same result. You’d need a different clue or a representation that separates these sentences.',
  ],
  2: [
    'If “cash” replaces “canoe”, what happens to the starting numbers for “bank”?',
    ['They change', 'They stay the same'],
    1,
    '“Bank” is still the seventh word. Its neighbours haven’t contributed anything yet.',
  ],
  5: [
    'At the first word, where does all the weight go?',
    ['To “We”', 'Nowhere'],
    0,
    'The mask hides every word after “We”. That leaves one visible token, so it gets 100%.',
  ],
  7: [
    'What if the attention update were zero?',
    ['The original numbers disappear', 'The original numbers carry through'],
    1,
    'Adding zero leaves the input intact. The second network still gets to use it.',
  ],
} as const;
export const more = [
  'See the map',
  'Meet the tokens',
  'Try attention',
  'See how scores work',
  'Turn scores into shares',
  'Mix the values',
  'Add the context',
  'Guess the next word',
  'Teach the two meanings',
  'See the whole block',
];
export const playbookTitles = [
  'Two meanings',
  'Meet the Transformer',
  'Meet the tokens',
  'Weigh the clues',
  'Score a match',
  'Hide the future',
  'Mix the values',
  'Keep the original',
  'Predict the next token',
  'Learn from two labels',
  'Put the block together',
];
