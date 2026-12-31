'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Foundation, type Chapter, type Story } from '../foundations';
import {
  AttentionLab,
  CostLab,
  PatchLab,
  PositionLab,
  ProjectionLab,
  RaceAgain,
  redExample,
  ReadoutLab,
  ShortcutLab,
  type Frame,
} from './figures';
import { type Slot } from './model';
import { Valley } from './valley';

const story: Story = {
  label: 'Balloon race',
  title: (
    <>
      Which balloon is <em>higher?</em>
    </>
  ),
  playTitle: 'Who’s higher in the sky?',
  prompt:
    'Imagine the balloons trading places in this picture. Which clue would let a computer tell the two pictures apart?',
  art: (choice) => (
    <Valley hero red={choice === null ? 'A' : 'D'} guides={choice !== null} />
  ),
  caption: 'Two balloons over the valley',
  choices: ['How much red there is', 'Where the red appears'],
  feedback: [
    'Look again. The red balloon moved down, but it still contains just as much red. Counting red pixels would miss the swap.',
    'Yes. Red moved from the top left to the bottom right. A computer needs to connect a colour to a place.',
  ],
  next: 'Look at the pixels',
};

export default function Lesson() {
  const [slot, select] = useState<Slot>('A');
  const [red, move] = useState<'A' | 'D'>('A');
  const [positions, enable] = useState(true);
  const frame: Frame = {
    red,
    positions,
    swap: () => move(red === 'A' ? 'D' : 'A'),
    toggle: () => enable(!positions),
  };

  const chapters: Chapter[] = [
    {
      id: 'patches',
      label: 'Patches',
      title: (
        <>
          How do we read <em>a picture?</em>
        </>
      ),
      playTitle: 'Cut the sky into squares',
      lead: 'Back to the first picture, with red on top. We’ve drawn it again with just 16 tiny squares called pixels. Each one holds a single colour reading.',
      body: 'A Vision Transformer (ViT) starts by cutting a picture into larger squares called patches. Here each patch holds 2 × 2 pixels. Read across the top of the picture, then the bottom, to line up four patches in order, A, B, C and D.',
      tryThis:
        'Pick the bottom right patch in the pixel grid. Can you find the three blue pixels in its list?',
      panel: 'From picture to pixels',
      caption:
        'A, B, C and D name places in the grid. We’ll keep these names as the balloons move.',
      figure: <PatchLab slot={slot} select={select} />,
      next: 'Make a patch token',
      note: {
        title: 'What would a camera give us?',
        body: 'A colour photo usually has three readings per pixel, one each for red, green and blue. A 2 × 2 patch would give us 2 × 2 × 3 = 12 numbers. We made up a small image with one reading per pixel so we can follow all the arithmetic.',
      },
    },
    {
      id: 'projection',
      label: 'Patch tokens',
      title: (
        <>
          One patch, <em>two numbers</em>
        </>
      ),
      playTitle: 'Turn four pixels into a token',
      lead: 'The Transformer works on a sequence of tokens. Each token is a short list of numbers. Let’s turn the four pixels in your selected patch into one token.',
      body: 'Multiply each pixel by a weight of 0.5 and add the four parts. Red pixels push the answer up and blue pixels pull it down. This is the first number in the token. Leave the second at zero for height. Using the same weights on every patch is called a shared projection.',
      tryThis:
        'Compare A and D. Their first numbers point in opposite directions, even though the weights stayed the same.',
      panel: 'One set of weights',
      caption:
        'This toy model has never been trained. We picked its weights by hand. A ViT learns a set of weights for each number in a patch token during training.',
      figure: <ProjectionLab slot={slot} select={select} />,
      next: 'Trade places',
      note: {
        title: 'Is that like a CNN filter?',
        body: (
          <>
            Yes. A{' '}
            <Link href="/cnn#convolution" prefetch={false}>
              convolution
            </Link>{' '}
            can do this exact calculation with two 2 × 2 filters. Move each
            filter two pixels at a time so the patches don’t overlap. A real
            projection can give a different weight to each pixel within a patch,
            so the arrangement inside it can matter.
          </>
        ),
      },
    },
    {
      id: 'position',
      label: 'Position',
      title: (
        <>
          Does red know <em>where it is?</em>
        </>
      ),
      playTitle: 'Give each square a height',
      lead: 'A, B, C and D are labels for us. The model uses attention, a way to mix the numbers inside tokens by giving each one a share.',
      body: 'Without positions, swapping balloons just changes the order of the parts in a sum. The total stays the same. Give the model a clue by adding [0, +1] to each top token and [0, −1] to each bottom token. The zero leaves the colour alone. The second number records the row.',
      tryThis:
        'Turn height off and swap balloons. Compare the two numbers attached to red. Turn height back on to see the difference.',
      panel: 'Colour plus position',
      caption:
        'Your balloon positions and height setting carry through to the class scores.',
      figure: <PositionLab {...frame} />,
      next: 'Gather the clues',
      note: {
        title: 'How does a trained ViT learn positions?',
        body: 'The original ViT learns a separate list of numbers for each place in the grid. As training changes these numbers, the model can learn which patches tend to be neighbours. We only need two different rows here.',
      },
    },
    {
      id: 'attention',
      label: 'Attention',
      title: (
        <>
          Which patches get <em>the most say?</em>
        </>
      ),
      playTitle: 'Split the attention five ways',
      lead: 'Add a fifth token called Class to gather clues for the whole picture. We chose [1, 0] so Class looks for red (+1) and starts with no height (0).',
      body: 'An attention head is one set of rules for making a mix. Here the receiver’s first number is its query. Each source’s first number is its key. Multiply query by key to score the match. A calculation called softmax turns each match into a positive amount and divides by the total to get a share.',
      tryThis:
        'All five mixes happen at once. Inspect B’s mix, then the blue patch’s. Which key gets the largest share?',
      panel: 'One attention head',
      caption:
        'The number e is about 2.72. A match of 0 gives an amount of 1. Each extra point multiplies the amount by e. The table rounds for display.',
      figure: <AttentionLab {...frame} />,
      next: 'Use the shares',
      note: {
        title: 'How can I check the amounts?',
        body: (
          <>
            Use e<sup>x</sup> on a scientific calculator. The EXP key often
            enters powers of ten instead. For Class and red, the match is 1 ×
            1.5 = 1.5. Its amount is exp(1.5) ≈ 4.48. Dividing by about 9.42
            gives red 47.6% of the mix. A trained attention head learns separate
            projections for queries and keys. Here each has just one number, so
            the usual scaling factor is 1.
          </>
        ),
      },
    },
    {
      id: 'readout',
      label: 'Class scores',
      title: (
        <>
          Who comes <em>out on top?</em>
        </>
      ),
      playTitle: 'Make the call',
      lead: redExample(frame),
      body: 'Add all five parts to the starting height of Class, zero. Our classifier uses the result as the score for red and its opposite as the score for blue. The higher score wins.',
      tryThis:
        'Swap with height on, then with it off. Can the model pick a winner just by paying attention to red?',
      panel: 'The class token’s mix',
      caption:
        'The two scores use weights of +1 and −1. They rank the answers, so a negative score is fine.',
      figure: <ReadoutLab {...frame} />,
      predict: [
        'Class gives itself nearly 29% of the mix. How much height does that contribute?',
        ['About 0.29', 'Zero'],
        1,
        'The starting height of Class is zero. Even a large share times zero gives zero.',
      ],
      next: 'Try a sunset',
      note: {
        title: 'What happens in a full ViT?',
        body: (
          <>
            Several attention heads make different mixes in parallel. As in{' '}
            <Link href="/transformer#residual" prefetch={false}>
              Inside a Transformer
            </Link>
            , the model adds their combined update to each token. A small
            network then updates each token separately. ViT rescales the numbers
            before these steps and repeats the block many times. A classifier
            reads the final, rescaled class token. Here we follow just one head
            and one addition.
          </>
        ),
      },
    },
    {
      id: 'shortcut',
      label: 'A shortcut',
      title: (
        <>
          Can a sunset <em>win the race?</em>
        </>
      ),
      playTitle: 'Fool the balloon judge',
      lead: 'We’ve reset the race for you. Red is on top and height is on. What happens if the sky below turns red too?',
      body: 'Our handpicked weights use colour as a shortcut. Training adjusts a model’s parameters using errors on labelled pictures. Those parameters include patch weights, position codes, the starting class token and the weights for attention and classification. A trained model can still pick up a shortcut.',
      tryThis:
        'Light up C one pixel at a time. Find the first step where the model says blue is higher.',
      panel: 'Same race, different light',
      caption:
        'Only the input pixels change. To distinguish a balloon from the sun, it might help to see a tiny detail like the basket.',
      figure: <ShortcutLab />,
      next: 'Count the patches',
      note: {
        title: 'Would more training examples help?',
        body: 'Scenes with red sunsets at different heights could reveal the shortcut. If a patch contains exactly the same pixels for a sun and a balloon, the patch alone cannot tell them apart. A model would need another clue, such as a visible basket or the surrounding sky.',
      },
    },
    {
      id: 'cost',
      label: 'Patch size',
      title: (
        <>
          Why group pixels <em>at all?</em>
        </>
      ),
      playTitle: 'How small should a patch be?',
      lead: 'A smaller patch could let attention pick out the basket separately. Try a 224 × 224 picture. With patches 16 pixels wide, we get 14 across and 14 down.',
      body: 'A layer is one stage of processing. In a full attention layer every token scores every token, including itself. Halve the patch width and the patch count quadruples. The number of scores grows almost sixteenfold.',
      tryThis:
        'Switch from 16 to 8 pixels. Compare the dark square’s reach with a local CNN filter, which combines just the nearby squares.',
      panel: 'One layer, one head',
      caption:
        'The count covers attention scores. Other work, such as making patch tokens, also takes time.',
      figure: <CostLab />,
      next: 'Race again',
      note: {
        title: 'Why almost sixteen times?',
        body: 'At 16 pixels we have 196 patch tokens. At 8 pixels we have 784. Four times as many queries and four times as many keys would give exactly 4 × 4 = 16 times as many scores. Adding one class token to both lists makes the actual ratio slightly smaller.',
      },
    },
    {
      id: 'recap',
      label: 'Recap',
      title: (
        <>
          Back over <em>the valley</em>
        </>
      ),
      playTitle: 'Give the balloons a new route',
      lead: 'The patch weights measure colour. Position supplies height. Colour determines each patch’s share of attention. Class uses those shares to mix the heights, then the classifier scores the two answers.',
      body: 'We built a classifier with just two possible answers. The same type of image encoder can serve a different purpose. In CLIP, a picture and a sentence each become a list of numbers that we can compare.',
      tryThis:
        'Move red to any corner. Blue goes to the opposite one. Watch which part of the red token changes and what happens to its share.',
      panel: 'Choose the red corner',
      caption:
        'This toy model reads only the row. A ViT with a position code for every patch could also use left and right.',
      figure: <RaceAgain />,
      predict: [
        'If we mirror the first picture left to right, what happens to the scores?',
        ['They swap', 'They stay the same'],
        1,
        'Red moves from A to B. Its colour and height stay the same, so it contributes exactly the same amount.',
      ],
    },
  ];
  return (
    <Foundation
      slug="vit"
      story={story}
      chapters={chapters}
      sources={[
        [
          'Dosovitskiy et al. · An Image is Worth 16×16 Words',
          'https://arxiv.org/abs/2010.11929',
        ],
        [
          'Vaswani et al. · Attention Is All You Need',
          'https://arxiv.org/abs/1706.03762',
        ],
        [
          'Radford et al. · Learning Transferable Visual Models From Natural Language Supervision',
          'https://arxiv.org/abs/2103.00020',
        ],
      ]}
    />
  );
}
