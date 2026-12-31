'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Foundation, type Chapter, type Story } from '../foundations';
import { CabinAtDusk } from './cabin';
import { Bottleneck, Recap, Sampling, Training } from './experiments';
import { Decoder, Encoder, Loss, Overview, similar } from './journey';
import { opening, type Lights, type Weights } from './model';

const story: Story = {
  label: 'Two windows',
  title: (
    <>
      How much fits in <em>one number?</em>
    </>
  ),
  prompt: (
    <>
      On a scale from 0 for dark to 10 for bright, last night’s windows read
      <b> 8</b> on the left and <b>4</b> on the right. A painter hears only
      their average, <b>6</b>. Can she tell which side was brighter?
    </>
  ),
  art: (choice, play) => <CabinAtDusk swap={choice !== null} play={play} />,
  caption: 'Two lights across the lake',
  choices: [
    'Yes, she knows it was the left',
    'No, either side could be brighter',
  ],
  feedback: [
    'You saw the cabin. She only heard “6”. Look at tonight’s lights. The left is now 4 and the right is 8, yet the average is still 6.',
    'Exactly. Tonight the lights have swapped. The painter gets the same 6 even though the right side is now brighter.',
  ],
  next: 'Rebuild the picture',
};

const sources = [
  [
    'Goodfellow, Bengio & Courville · Deep Learning, chapter 14, Autoencoders',
    'https://www.deeplearningbook.org/contents/autoencoders.html',
  ],
  [
    'Hinton & Salakhutdinov · Reducing the Dimensionality of Data with Neural Networks',
    'https://pubmed.ncbi.nlm.nih.gov/16873662/',
  ],
  [
    'Radford et al. · Learning Transferable Visual Models From Natural Language Supervision',
    'https://proceedings.mlr.press/v139/radford21a.html',
  ],
  [
    'Kingma & Welling · Auto-Encoding Variational Bayes',
    'https://arxiv.org/abs/1312.6114',
  ],
  [
    'Rombach et al. · High-Resolution Image Synthesis with Latent Diffusion Models',
    'https://arxiv.org/abs/2112.10752',
  ],
] as const;

export default function Lesson() {
  const [input, setInput] = useState<Lights>(opening);
  const [weights, setWeights] = useState<Weights>(similar.weights);
  const trial = { input, setInput, weights, setWeights };

  const chapters: Chapter[] = [
    {
      id: 'overview',
      label: 'The big picture',
      title: (
        <>
          Could a network <em>paint it back?</em>
        </>
      ),
      lead: 'A neural network connects simple calculations and learns by adjusting them to fit examples. An autoencoder is a network that learns to rebuild its input.',
      body: 'Shrink the cabin picture to two pixels, one brightness reading per window. Only one number, called a code, can pass between the two halves of our network. We’ll check the result against the original picture.',
      tryThis:
        'Follow the code from the original to the copy. Which window gets too bright?',
      panel: 'Two pixels, one code, two pixels',
      caption:
        'Only the two window readings go into this model. The rest of the cabin is there to help us see them.',
      figure: <Overview />,
      next: 'Make a code',
      note: {
        title: 'How is this different from CLIP?',
        body: (
          <>
            An image encoder learns what to keep from the task it trains on.{' '}
            <Link prefetch={false} href="/clip">
              CLIP
            </Link>{' '}
            learns to match pictures with captions. A caption like “a cabin at
            night” could fit either arrangement of lights. Here we compare the
            reconstruction with the original pixel by pixel.
          </>
        ),
      },
    },
    {
      id: 'encoder',
      label: 'The encoder',
      title: (
        <>
          How much should <em>each light count?</em>
        </>
      ),
      lead: 'The encoder multiplies each brightness by a number called a weight, then adds the two results. That sum is the code.',
      body: 'For this example, pick the left share in steps of 0.25. The right gets the rest. The shares add up to 1 so two equal lights always keep their brightness. Two 6s give 6 at any setting. With 0.5 each, we get the average.',
      tryThis:
        'Use 8 and 4. Move the left share from 0 to 1. When does the code equal 6?',
      panel: 'Mix the window readings',
      caption:
        'The thickness of each line shows its weight. The same settings carry through the next two chapters.',
      figure: <Encoder {...trial} />,
      next: 'Read the code',
      note: {
        title: 'Why call this a latent code?',
        body: 'The light readings come from the picture. The code is a representation the network computes inside itself, hidden from direct observation in the original picture. That is what latent means here. Larger encoders can use many layers and produce whole grids of numbers.',
      },
    },
    {
      id: 'decoder',
      label: 'The decoder',
      title: (
        <>
          One code goes in. <em>Two lights come out.</em>
        </>
      ),
      lead: 'The decoder has to guess both window readings from the code alone. Each output gets its own weight.',
      body: 'Our decoder multiplies the code by 1 for the left window. For the right we’ll try multipliers from 0 to 1 in steps of 0.25. A multiplier of 0.5 paints the right window half as bright as the left.',
      tryThis:
        'Set the left share to 1 and the right multiplier to 0.5. Try 8 and 4, then 4 and 8. Which pair comes back exactly?',
      panel: 'From the code to a copy',
      caption:
        'The left share changes the code itself. The right multiplier changes only the second output.',
      figure: <Decoder {...trial} />,
      next: 'Measure the miss',
      note: {
        title: 'Why fix one of the weights?',
        body: 'We chose a simple family of rules so you can try every setting. In this family the right output can never exceed the left. That limit comes from our choice of weights. Other autoencoders can learn both outputs freely and use more than multiplication and addition.',
      },
    },
    {
      id: 'loss',
      label: 'Reconstruction loss',
      title: (
        <>
          How far off is <em>the copy?</em>
        </>
      ),
      lead: 'For each window, subtract the original brightness from the rebuilt brightness. That difference is the error.',
      body: 'One window can be too dim by 2 and the other too bright by 2. Adding those errors would give zero. So we square each error, multiplying it by itself, then average the two squares. This reconstruction loss is called mean squared error.',
      tryThis:
        'Compare both rules on 8 and 4. Try 4 and 8 next. Does the same rule still win?',
      panel: 'Score one night',
      caption:
        'A smaller loss means a closer copy. Zero means both windows match on this particular night.',
      figure: <Loss {...trial} />,
      next: 'Learn from four nights',
      predict: [
        'One window misses by 2. The other matches. What is the mean squared error?',
        ['2', '4'],
        0,
        'The squared errors are 4 and 0. Divide their sum by 2 because the picture has two pixels.',
      ],
    },
    {
      id: 'training',
      label: 'Learning the code',
      title: (
        <>
          Can the network <em>find its own rule?</em>
        </>
      ),
      lead: 'Each picture is both the input and the target. The goal is to lower the average loss across four nights.',
      body: 'In one set of nights, both windows are dim or both are bright. In the other, the right is always half as bright as the left. Start both weights at 0. Try moving either or both by 0.25 up or down. Keep the best pair until no move lowers the loss.',
      tryThis:
        'Train on Similar lights. Then switch to Right at half and train again. Which weights change when the nights change?',
      panel: 'Train both halves',
      caption:
        'Losses are rounded to two decimal places for display. The search uses the full values.',
      figure: <Training />,
      next: 'Explore the average',
      note: {
        title: 'How do larger autoencoders train?',
        body: (
          <>
            With just two adjustable weights and five settings each, we can
            afford to test nearby choices. Larger networks typically use{' '}
            <Link prefetch={false} href="/training/gradients#backward">
              backpropagation
            </Link>{' '}
            to calculate how each weight affects the loss. Both halves learn
            from the same reconstruction error.
          </>
        ),
      },
    },
    {
      id: 'bottleneck',
      label: 'The bottleneck',
      title: (
        <>
          What did the average <em>leave out?</em>
        </>
      ),
      lead: 'Return to the model trained on Similar lights. Its narrow middle, the bottleneck, passes along the average. The painter loses which side is brighter.',
      body: 'With 8 and 4, the average is 6. The left light is 2 above it and the right is 2 below. Let’s send that offset as a second number. It’s half the difference, (8 − 4) ÷ 2. Add it to the average for the left and subtract it for the right.',
      tryThis:
        'Swap the lights with one number, then with two. Watch what happens to the sign of the difference.',
      panel: 'Change the size of the code',
      caption:
        'Two values can recover both readings exactly. At equal precision, they also take as much space per picture as the original pair.',
      figure: <Bottleneck />,
      next: 'Invent a code',
      note: {
        title: 'What counts as compression?',
        body: (
          <>
            We’re counting numbers passed per picture. The weights are shared by
            all pictures. Actual file size also depends on the bits used for
            each number and how they are stored. Our extra number carries
            contrast. A{' '}
            <Link prefetch={false} href="/neural-network#hidden">
              network that detects edges
            </Link>{' '}
            can use that same difference to find where brightness changes.
          </>
        ),
      },
    },
    {
      id: 'sampling',
      label: 'Unseen codes',
      title: (
        <>
          Could we start <em>with the code?</em>
        </>
      ),
      lead: 'Run the finished encoder on the four Similar lights nights. It gives only 2 and 8. Yet the decoder can turn 5 into a pair of windows too.',
      body: 'Sampling means drawing codes at random according to a rule. Give every whole number from 0 to 10 the same chance. Only 2 of those 11 choices match the finished encoder’s codes for these nights. We chose that rule ourselves. Reconstruction alone gives us no rule for how often to draw each code.',
      tryThis:
        'Draw a few random codes. How often do you land on one the encoder actually sent?',
      panel: 'Try a code',
      caption:
        'An unseen code can give a plausible picture. These four nights alone cannot tell us how common that picture is.',
      figure: <Sampling />,
      next: 'Return to the cabin',
      note: {
        title: 'Where do new codes come from?',
        body: (
          <>
            A variational autoencoder trains with an extra objective that shapes
            the codes around a chosen probability distribution, a rule for
            drawing random values. Latent diffusion takes another approach. It
            learns to turn noise into plausible codes, then uses a decoder to
            make pixels.
          </>
        ),
      },
    },
    {
      id: 'recap',
      label: 'Back at the cabin',
      title: (
        <>
          Can we recover <em>the brighter side?</em>
        </>
      ),
      lead: 'The painter who hears only the average still can’t tell. But one number can be enough if the windows follow a pattern the model has learned.',
      body: 'The encoder learned what to keep. The decoder learned how to rebuild the picture. Comparing the copy with the original trained both halves. What if we want a new picture from scratch? In Diffusion, a network learns to make pictures by removing noise.',
      tryThis:
        'Try a night neither model saw, 10 and 5. Then swap the lights to break the pattern.',
      panel: 'One picture, two trained models',
      caption:
        'Both use one number. Similar lights repeats the average. Right at half sends the left reading and halves it for the right.',
      figure: <Recap />,
      predict: [
        'Which training set prepares a model to rebuild 10 and 5 exactly?',
        ['Similar lights', 'Right at half'],
        1,
        'Sending 10 lets the decoder recover 5 by halving it. The other model paints both windows at 7.5.',
      ],
      note: {
        title: 'Where does Diffusion fit?',
        body: (
          <>
            In the next lesson,{' '}
            <Link prefetch={false} href="/diffusion#one-pixel">
              Diffusion
            </Link>{' '}
            works directly on noisy pixels. In latent diffusion, the same idea
            operates on a smaller code instead. A trained decoder turns the
            resulting code into a picture.
          </>
        ),
      },
    },
  ];

  return (
    <Foundation
      slug="autoencoder"
      story={story}
      chapters={chapters}
      sources={sources}
    />
  );
}
