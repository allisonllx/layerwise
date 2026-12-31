'use client';
import { useState } from 'react';
import { Foundation, type Chapter, type Story } from '../foundations';
import { Headland } from './headland';
import { Inputs, Single, Hidden, original } from './pixels';
import { Output, Loss, Training, Grey, ReturnTrip } from './readout';

const story: Story = {
  label: 'At the coast',
  title: (
    <>
      Which side has <em>an edge?</em>
    </>
  ),
  prompt: (
    <>
      You’re tracing a lighthouse in a photo. Read each little strip from left
      to right. On the west side the bright sky gives way to the dark tower. On
      the east side it gets bright again. Which change should your pencil mark?
    </>
  ),
  caption: 'Two sides of the same tower',
  art: (guess, play) => <Headland play={play} guess={guess} />,
  choices: ['Just the west side', 'Just the east side', 'Both sides'],
  feedback: [
    'You caught the drop from light to dark. Keep going across the tower and there’s another edge where the sky returns.',
    'You caught the jump from dark to light. The light drops just as sharply on the other side.',
    'Yes. You care how much the brightness changes, whichever way it goes. Let’s see why that’s tricky for one simple rule.',
  ],
  next: 'Give the picture to a network',
};

export default function Lesson() {
  const [index, pick] = useState(0);
  const [knobs, edit] = useState(original);
  const [model, adjust] = useState({ weight: 4, bias: -2 });
  const sample = { index, pick };
  const chapters: Chapter[] = [
    {
      id: 'overview',
      label: 'Two pixels',
      title: (
        <>
          What can a network <em>see?</em>
        </>
      ),
      lead: 'A picture is a grid of tiny squares called pixels. A neural network connects small calculations called neurons. It takes two neighbouring pixels and predicts whether an edge runs between them.',
      body: 'We’ll call the dark tower 0 and the bright sky 1. These are our inputs. We also give each example a target, the answer we want the network to learn. Here 1 means edge and 0 means flat.',
      tryThis:
        'Find two pairs that contain the same amount of light but have their pixels in the opposite order.',
      panel: 'Four training examples',
      caption:
        'The two readings go in. The target lets us check the answer that comes out.',
      figure: <Inputs {...sample} />,
      next: 'Try one rule',
      note: {
        title: 'Why only two brightness levels?',
        body: 'We simplified the photograph to make it possible to list every pair. Real pixels can take many values. We’ll try unfamiliar shades after training.',
      },
    },
    {
      id: 'neuron',
      label: 'One neuron',
      title: (
        <>
          How do we score <em>a pair?</em>
        </>
      ),
      lead: 'A neuron starts by multiplying each input by a number called its weight. It adds the products and an extra number called the bias. The result is a score.',
      body: 'To spot a drop in light, start with left minus right. That’s a left weight of 1 and a right weight of −1. Add a bias of −0.5 so a drop must exceed half a unit. We’ll call any score above zero an edge.',
      tryThis:
        'Compare West with East. Flip the signs by setting the left weight to −1 and the right weight to 1. Keep the bias at −0.5. Which side does the neuron miss now?',
      panel: 'One weighted sum',
      caption:
        'You control the rule by hand. Changing the bias shifts the score of every pair by the same amount.',
      figure: <Single selection={sample} knobs={knobs} edit={edit} />,
      next: 'Check all four pairs',
    },
    {
      id: 'limit',
      label: 'One rule falls short',
      title: (
        <>
          Can you get <em>all four?</em>
        </>
      ),
      lead: 'Try to keep both edges positive and both flat pairs at zero or below. Getting three right is possible. What happens when you fix the fourth?',
      body: 'Look at the two totals. West and East together use each weight once and the bias twice. So do Tower and Sky together. The totals must match, but we need one positive and the other zero or below.',
      tryThis:
        'Change just one weight. Watch the two totals move together, even when a decision flips.',
      panel: 'One rule · four decisions',
      caption:
        '✓ means the decision matches our target. The equal totals rule out a perfect answer even with finer dials.',
      figure: <Single selection={sample} knobs={knobs} edit={edit} all />,
      next: 'Give each direction a detector',
      note: {
        title: 'Why this is called XOR',
        body: (
          <>
            “Exclusive or” gives 1 when exactly one input is 1. Both sides of
            the tower do that. Two dark pixels have no 1s and two bright pixels
            have two, so both get 0.
          </>
        ),
      },
    },
    {
      id: 'hidden',
      label: 'A hidden layer',
      title: (
        <>
          Keep the <em>useful half.</em>
        </>
      ),
      lead: 'Go back to the two opposite rules from chapter 3. This time we’ll use them together. One neuron takes left minus right to find a fall. The other takes right minus left to find a rise. We set both biases to zero to measure the whole jump.',
      body: 'The two scores always cancel when we add them. So each neuron applies a rule called ReLU first. It passes positive numbers through and turns negative ones into zero. This pair of neurons forms a hidden layer, an intermediate step between the inputs and the answer.',
      tryThis:
        'Pick a side of the tower. Skip ReLU, then put it back. Swap sides and watch the other neuron take over.',
      panel: 'Trace the signal',
      caption:
        'Both neurons read both pixels. With ReLU, their sum is the size of the jump, which we’ll call contrast.',
      figure: <Hidden {...sample} />,
      next: 'Turn contrast into a prediction',
      note: {
        title: 'Why does ReLU change what we can represent?',
        body: (
          <>
            ReLU stands for rectified linear unit. Its rule, max(0, score),
            bends at zero. By adding two such bends facing opposite ways we get
            the absolute difference |left − right|. This trick of learning
            through intermediate features is a central idea in neural networks.
          </>
        ),
      },
    },
    {
      id: 'output',
      label: 'The output',
      title: (
        <>
          How strong is the <em>evidence?</em>
        </>
      ),
      lead: 'From here on we keep ReLU on. The two hidden responses add up to contrast. A final neuron multiplies that by a weight and adds a bias. That’s the whole path through our neural network.',
      body: 'Try a weight of 4 and bias of −2. An edge scores 2 and a flat pair scores −2. A smooth rule called sigmoid turns each score into the probability of an edge. A score of zero gives 50%. We call an edge above 50% and call it flat at or below 50%.',
      tryThis:
        'Choose Sky. Can changing the weight alone ever make the network say “edge” here?',
      panel: 'The output neuron',
      caption:
        'We picked 4 and −2 to put the cutoff halfway between contrast 0 and 1. Both directions get the same weight.',
      figure: <Output {...sample} model={model} edit={adjust} />,
      next: 'Measure a mistake',
      note: {
        title: 'How does sigmoid give 88.1%?',
        body: (
          <>
            For a score s the rule is 1 ÷ (1 + e<sup>−s</sup>), where e is about
            2.718. At 2, the denominator is about 1.135. Its reciprocal is about
            0.881. That’s our model’s estimate. We haven’t tested whether that
            level of confidence is justified on real pictures.
          </>
        ),
      },
    },
    {
      id: 'loss',
      label: 'Measuring loss',
      title: (
        <>
          What helps <em>Sky?</em>
        </>
      ),
      lead: 'Sky is flat. Lower the bias and the network grows more confident that the two bright pixels belong together. What happens at the sides of the tower?',
      body: 'Each pair gets a penalty called loss. The more probability the network gives the correct answer, the smaller the penalty. We average all four penalties to see how well one setting works across the picture.',
      tryThis:
        'Choose “Try Sky at 4 and −2”. Lower the bias to −3. Compare Sky’s loss with the mean, then pick West to see what changed there.',
      panel: 'One pair and all four',
      caption:
        'Each pair counts equally. A lower bias makes every pair look less likely to be an edge.',
      figure: <Loss {...sample} model={model} edit={adjust} />,
      next: 'Let the output neuron learn',
    },
    {
      id: 'training',
      label: 'Training',
      title: (
        <>
          What does the network <em>learn?</em>
        </>
      ),
      lead: 'The hidden detectors already measure contrast. We’ll keep them fixed and give the output neuron a fresh start. With its weight and bias both at zero, it gives every pair a 50% chance of being an edge.',
      body: 'On each training step, the network uses all four predictions to adjust the output weight and bias together. The aim is to lower mean loss.',
      tryThis:
        'Train one step. Which pairs still sit at 50%? Take a second step and see what had to change for them to move.',
      panel: 'Training the output neuron',
      caption:
        'Each bar shows mean loss, starting before training. The table shows the chance of an edge for each pair. Numbers are rounded for display.',
      figure: <Training />,
      next: 'Try unfamiliar shades',
    },
    {
      id: 'test',
      label: 'Unseen inputs',
      title: (
        <>
          Does a faint edge <em>count?</em>
        </>
      ),
      lead: 'We’ve finished all 20 steps for you, even if you stopped early. So far every jump was either 0 or 1. On a foggy morning the tower might read 0.4 and the sky 0.6.',
      body: 'The network can still calculate a score. But our four examples never said how faint an edge should count. A photographer tracing fine detail might want a different answer from someone trying to ignore specks of noise.',
      predict: [
        'Two new strips read 0.1 then 0.4, and 0.8 then 0.5. Which gets a higher edge probability?',
        ['First strip', 'Second strip', 'They tie'],
        2,
        'Both change by 0.3. One detector fires on the rise and the other on the fall. The output uses their sum.',
      ],
      tryThis:
        'Start with a faint edge. Widen the gap until the decision changes. What happens when you swap sides?',
      panel: 'New pixels · fixed network',
      caption:
        'Only the pixels change here. The network keeps its final weight and bias.',
      figure: <Grey />,
      next: 'Return to the tower',
      note: {
        title: 'How can I find the threshold?',
        body: 'At the dividing line, weight × contrast + bias = 0. After training, weight is about 5.473 and bias is about −2.518. Divide 2.518 by 5.473 to get a contrast near 0.46.',
      },
    },
    {
      id: 'recap',
      label: 'Back at the coast',
      title: (
        <>
          Two sides, <em>one answer.</em>
        </>
      ),
      lead: 'Your pencil should mark both sides. A single weighted sum couldn’t separate both edges from both flat strips. ReLU let each hidden detector pass just one direction of change. Adding their answers gave us the size of the jump.',
      body: 'We designed those detectors and let the output learn from mistakes. But a pair of pixels can’t tell us whether the edge belongs to a lighthouse, a cloud or a letter. What if we slid the same detector across a whole picture?',
      tryThis:
        'Trace each side through the trained network. Find the first place their answers agree again.',
      panel: 'From light to a decision',
      caption:
        'This small network learned a decision on four examples. Those examples alone can’t establish what happens on photographs.',
      figure: <ReturnTrip />,
    },
  ];
  return (
    <Foundation
      slug="neural-network"
      story={story}
      chapters={chapters}
      sources={[
        [
          'Goodfellow, Bengio & Courville · Deep Feedforward Networks, especially §6.1',
          'https://www.deeplearningbook.org/contents/mlp.html',
        ],
        [
          'Dive into Deep Learning · Multilayer perceptrons',
          'https://d2l.ai/chapter_multilayer-perceptrons/mlp.html',
        ],
        [
          'PyTorch · ReLU',
          'https://docs.pytorch.org/docs/stable/generated/torch.nn.ReLU.html',
        ],
        [
          'PyTorch · Binary cross-entropy with logits',
          'https://docs.pytorch.org/docs/stable/generated/torch.nn.BCEWithLogitsLoss.html',
        ],
      ]}
    />
  );
}
