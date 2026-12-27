export const pages = [
  ['First guess'],
  [
    'Encode',
    <>
      Two ways to
      <br />
      say <em>“cat”</em>
    </>,
    'You can spot the cat in a second. How could a computer tell that a patch of pixels goes with the word “cat”?',
    'CLIP uses two encoders. One reads the picture and the other reads the caption. Each turns what it sees into a list of numbers called a vector. The settings that shape those numbers are called weights.',
    'Run both encoders and compare the bars.',
    'Image & text encoders',
    'Even a good match can give us two slightly different lists.',
  ],
  [
    'Compare',
    <>
      Which way do the
      <br />
      arrows <em>point?</em>
    </>,
    'Picture each list of numbers as an arrow. If two arrows point in nearly the same direction, CLIP gives the pair a high score.',
    'Keep an eye on the arrow for the cat picture. Which caption comes closest to it? That’s how the model made its first guess.',
    'Compare all three angles. A score of 1 means the directions match exactly.',
    'Cosine similarity',
    'Each pair gets its own score. There’s no reason for the scores to add up to 100%.',
  ],
  [
    'Find pairs',
    <>
      Who knows the
      <br />
      <em>right answer?</em>
    </>,
    'We already have the answer key. It’s the caption that came with each picture.',
    'Read across a row to find a caption for a picture. Read down a column to find a picture for a caption. CLIP learns by comparing the original pair with the other options. That’s contrastive learning.',
    'Select a row or column, then shuffle the captions.',
    'Three pairs · nine scores',
    'We ask three times in each direction, once for each picture and once for each caption.',
  ],
  [
    'Measure loss',
    <>
      How wrong was
      <br />
      that <em>guess?</em>
    </>,
    'A similarity of 0.742 doesn’t mean 74.2%. For the cat picture, multiply each caption’s score by 5 to accentuate the gaps. Softmax raises e (about 2.718) to each result and divides by the total. “Cat” gets just 25.6%.',
    'That small share costs the model a penalty of 1.363. We call this penalty the loss. We work it out for each of the six guesses and take the average.',
    'Slide from 10% to 90%. Watch the penalty fall.',
    'Cross-entropy loss',
    'Choose “Trace the loss” to follow the six guesses into one average.',
  ],
  [
    'Train',
    <>
      What changes
      <br />
      when we <em>train?</em>
    </>,
    '“Bicycle” still wins for the cat picture. What would it take to change that?',
    'Backpropagation works out how a small change to each weight would affect the loss. An optimizer uses that information to adjust both encoders. That’s one update. Now we can score the pairs again.',
    'Advance one update at a time or press Play.',
    'Training · both encoders',
    'Playback pauses when a different caption takes the lead. Drag the slider to revisit any update.',
  ],
  [
    'Test',
    <>
      What about a<br />
      <em>new cat?</em>
    </>,
    'The model has seen the same three pictures 40 times. Can it recognize a cat it’s never seen before?',
    'We saved this orange cat for the test. Whatever step you tried, we now jump to the weights after 40 updates and freeze them. The model ranks the captions you give it. Using a trained model this way is called inference.',
    'Remove “cat”, then add it back.',
    'Inference · fixed weights',
    'What if none of the captions fit? One of them will still come first.',
  ],
  [
    'Recap',
    <>
      What did
      <br />
      CLIP <em>learn?</em>
    </>,
    'Remember when the model picked “bicycle” for the cat? Look at the same pair after 40 updates.',
    'Each time the model gave the right caption too little credit, the loss told us how far off it was. Adjusting the encoders brought the arrows for matching pictures and words closer together.',
    'Compare the starting and final guesses for each training picture.',
    'Before & after',
    'The model picked the right caption for one new cat. We’d need many more examples to know how often it gets this right.',
  ],
] as const;
export const predictions: Partial<
  Record<number, readonly [string, string[], number, string]>
> = {
  3: [
    'If you shuffle the captions, which cells are correct?',
    ['The same diagonal cells', 'The cells with the original pairs'],
    1,
    'Look for the check marks. They follow the original pairs, even when you move the captions.',
  ],
  5: [
    'Will one update put “cat” in first place?',
    ['Yes, one is enough', 'No, it takes a few more'],
    1,
    'After one update, “cat” rises to 34.0%. “Bicycle” still has 55.3%. Try two more updates.',
  ],
  7: [
    'Two photos show the same kind of bird. Both have the caption “a gull”. Can the words alone tell us which caption belongs to which photo?',
    ['Yes, after enough training', 'No, the texts are identical'],
    1,
    'The text encoder gives the same vector to both captions. Each picture must tie on those two scores, even though the training pairs mark only one match per row.',
  ],
  6: [
    'What changes if you remove “cat”?',
    ['The remaining shares', 'The encoder weights'],
    0,
    'The two captions left on the list now split the whole 100%. Neither raw score changed.',
  ],
};
export const more = [
  'Look inside',
  'Compare the vectors',
  'Find the pairs',
  'Measure the mistake',
  'Train the model',
  'Try a new image',
  'Put it together',
];

export const playbookTitles = [
  'First guess',
  'Meet the encoders',
  'Compare the arrows',
  'Find the pairs',
  'Score the mistake',
  'Teach the model',
  'Try a new cat',
  'One last look',
];
