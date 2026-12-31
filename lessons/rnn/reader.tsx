'use client';

import Link from 'next/link';
import { Foundation, type Chapter, type Story } from '../foundations';
import {
  Calendar,
  CompareOrder,
  OneDay,
  Rain,
  Readout,
  Unroll,
} from './garden';
import { Gate, Learning, LongGap } from './learning';
import { Windowsill } from './windowsill';

const story: Story = {
  label: 'Two flowerpots',
  title: (
    <>
      Which pot is <em>drier?</em>
    </>
  ),
  prompt: (
    <>
      It’s Wednesday. Both pots started dry. You gave one{' '}
      <strong>four scoops</strong> of water on Monday and the other four on
      Tuesday. They’ve had the same sun. Which pot has less water left?
    </>
  ),
  art: (choice, play) => <Windowsill reveal={choice !== null} play={play} />,
  caption: 'The same water, a day apart',
  choices: ['The Monday pot', 'The Tuesday pot'],
  feedback: [
    'Yes. The Monday pot had an extra day to dry. You used the order of events to work that out.',
    'Tuesday’s water is fresher. The Monday pot has had an extra day to dry, so it has less left.',
  ],
  next: 'Give a network that clue',
};

const chapters: Chapter[] = [
  {
    id: 'state',
    label: 'Hidden state',
    title: (
      <>
        What can <em>today</em> tell us?
      </>
    ),
    lead: 'A neural network is a chain of calculations with settings it can learn from examples. Ours gets one number each morning, the scoops of water you added. Today both pots get 0. How could it tell them apart?',
    body: 'A recurrent neural network (RNN) passes a clue from one step to the next. We call that private summary its hidden state. Here it’s one number per pot, an estimate of the water left.',
    tryThis: 'Reveal all three days. Would keeping just the total help?',
    panel: 'Scoops added each morning',
    caption: 'The network sees one day at a time.',
    figure: <Calendar />,
    next: 'Make a memory',
    note: {
      title: 'What makes a state hidden?',
      body: (
        <>
          The network computes it inside the model. You supply the water record
          and see a meter reading at the end. A larger RNN can carry a whole
          list of numbers. Each new, independent pot gets a fresh state.
        </>
      ),
    },
  },
  {
    id: 'update',
    label: 'One update',
    title: (
      <>
        How much <em>carries over?</em>
      </>
    ),
    lead: 'Start the Monday pot at 0. Its first input, the number we give the network, is 4 scoops. Its state becomes 4. If half the water lasts overnight, Tuesday starts with 0.5 × 4 = 2.',
    body: 'That 0.5 is a weight, a setting that controls how much of the old state to keep. Multiply by the weight, then add today’s input. A rule called ReLU turns any negative sum into zero. A pot can’t hold less than nothing.',
    tryThis:
      'Try an input of −3 for a windy day. Where does the estimate stop?',
    panel: 'Monday pot · One step',
    caption: 'The new state becomes tomorrow’s old state.',
    figure: <OneDay />,
    next: 'Follow all three days',
    note: {
      title: 'Where is the neuron?',
      body: (
        <>
          This is one of the{' '}
          <Link href="/neural-network#hidden" prefetch={false}>
            hidden units
          </Link>{' '}
          you can build with ReLU. It has two inputs. We multiply the previous
          state by 0.5 and today’s water by 1, with no extra offset. The
          connection that brings the state back around makes the unit recurrent.
          We picked these numbers for easy arithmetic.
        </>
      ),
    },
  },
  {
    id: 'unroll',
    label: 'Shared weights',
    title: (
      <>
        How many <em>rules</em> do we need?
      </>
    ),
    lead: 'Let’s go back to the Monday pot with no wind or extra water. If half the water lasts each night, Monday’s 4 becomes 2 on Tuesday, then 1 on Wednesday.',
    body: 'Drawing each use of the same unit side by side is called unrolling. All the steps share one set of weights. That lets a rule learned on short records work on a longer one, even when we add a day the model has never seen.',
    tryThis:
      'Pick a day to inspect its calculation. Changing the shared weight reruns every day. Try 0.',
    panel: 'Monday pot · Unrolled',
    caption: 'One weight changes every use of the rule.',
    figure: <Unroll />,
    next: 'Read the meter',
    note: {
      title: 'What changes during a run?',
      body: (
        <>
          While making a prediction, the state can change every day and the
          weights stay fixed. The slider lets you rerun the whole sequence with
          different weights. A{' '}
          <Link href="/cnn#convolution" prefetch={false}>
            CNN filter
          </Link>{' '}
          shares weights across image positions. This RNN shares them across
          time.
        </>
      ),
    },
  },
  {
    id: 'readout',
    label: 'The readout',
    title: (
      <>
        What will the <em>meter</em> say?
      </>
    ),
    lead: 'Imagine a moisture meter with two marks for each unit of water. With our original weight of 0.5, the Monday pot ends Wednesday at 1. That predicts 2 marks on the meter.',
    body: 'The calculation that turns the hidden state into an answer is the readout. Here it multiplies the state by 2. We could read the meter every morning or just on the last day.',
    tryThis:
      'Try the Tuesday pot. Change the scale and watch what happens to the hidden state.',
    panel: 'Wednesday’s meter',
    caption: 'The readout uses the state. The next day gets the state itself.',
    figure: <Readout />,
    next: 'Test the memory',
  },
  {
    id: 'order',
    label: 'Why order matters',
    title: (
      <>
        Can two histories <em>look alike?</em>
      </>
    ),
    lead: 'A scoop added on Monday has two nights to shrink. A scoop added on Tuesday has just one. That’s how the same total can give us two different states on Wednesday.',
    body: 'Now try a different amount on Tuesday. Once two histories reach the same state, this RNN will give identical answers for any matching future inputs. It has no other record of what came before.',
    predict: [
      'How many Tuesday scoops will match Monday’s 4 by Wednesday?',
      ['1 scoop', '2 scoops', '4 scoops'],
      1,
      'Half of 2 is 1. That’s also what remains after halving 4 twice.',
    ],
    tryThis: 'Change only the Tuesday pot. Can you make both states end at 1?',
    panel: 'Two histories · Hidden states',
    caption: 'Both pots use the same weight of 0.5.',
    figure: <CompareOrder />,
    next: 'Learn from a reading',
  },
  {
    id: 'train',
    label: 'Learning over time',
    title: (
      <>
        Can Wednesday <em>teach</em> Tuesday?
      </>
    ),
    lead: 'Our Monday pot went from 4 to 2 to 1. At 2 marks per unit, we predicted 2 marks on Wednesday. Suppose the meter reads 3. Multiply the miss by itself to get the cost of the mistake, called the loss.',
    body: 'A gradient tells us how fast the loss changes as a number increases. A negative gradient means a small increase helps. Backpropagation through time traces that signal back through the days and adds up the effects of each use of the shared weight.',
    tryThis:
      'Train just the shared weight. The meter scale stays at 2. Choosing another target restarts the weight at 0.5.',
    panel: 'Monday pot · Training',
    caption:
      'One measured example can improve this fit. We still need fresh examples to test it.',
    figure: <Learning />,
    next: 'Go further back',
    note: {
      title: 'Why multiply as we go back?',
      body: (
        <>
          If the miss grows by a tiny amount, both factors in “miss × miss”
          change. That gives a gradient of twice the miss. Each unit of
          Wednesday’s state moves the meter by 2, so we multiply by 2 again.
          Each earlier state changes the next by half as much, so we halve the
          signal at every step. Finally, the weight multiplies the old state. A
          tiny change in that weight has a bigger effect where the old state was
          larger. That’s why each column multiplies by the old state.
        </>
      ),
    },
  },
  {
    id: 'gradients',
    label: 'Long gaps',
    title: (
      <>
        Can a signal <em>travel a week?</em>
      </>
    ),
    lead: 'Start with a gradient of 1 at the last state so the arithmetic is easy. Going back a day multiplies it by 0.5. Go back another day and we’re down to 0.25.',
    body: 'Over many steps a vanishing gradient can leave the model almost no signal to learn from early events. A weight above 1 can cause the opposite problem here. The gradient can explode and send a training step far past its target.',
    tryThis:
      'Compare 0.5, 1 and 2 over eight days. The bigger weights are a math experiment with amplification.',
    panel: 'Backwards through the states',
    caption:
      'Here all states stay positive, so ReLU passes the signal through.',
    figure: <LongGap />,
    next: 'Choose what to keep',
    note: {
      title: 'Does every gradient follow this rule?',
      body: (
        <>
          We’re tracing just the path from the final state to an earlier one.
          Even if that signal fades, the shared weight can still learn from its
          recent uses. In a larger RNN the effects of many connections and
          activation functions combine. A common safeguard called gradient
          clipping limits how large a training signal can get.
        </>
      ),
    },
  },
  {
    id: 'gates',
    label: 'Gates',
    title: (
      <>
        What if today is <em>cool?</em>
      </>
    ),
    lead: 'The Tuesday pot held 4. Our usual rule proposes 2 for Wednesday. A cool night might leave almost all 4. Can we give the old value a way around the usual update?',
    body: 'In a gated recurrent unit (GRU), an update gate is a number from 0 to 1 that mixes the old state with a proposal. Here you set the gate. A trained GRU computes it from the previous state and its inputs. To account for the weather, we could supply the night’s temperature as another input.',
    tryThis:
      'Start at 0.75 for a cool night. Move the gate to 0, then 1. Which setting keeps all the old state?',
    panel: 'Tuesday pot · One gate',
    caption:
      'A direct route for the old state can help a gradient travel further too.',
    figure: <Gate />,
    next: 'Return to the pots',
    note: {
      title: 'What have we left out?',
      body: (
        <>
          We borrowed the mixing rule. A full GRU learns a proposal as well and
          uses a reset gate to control how much of the past helps form it.
          Another design, long short-term memory (LSTM), has a separate memory
          with gates for keeping, writing and reading information.
        </>
      ),
    },
  },
  {
    id: 'recap',
    label: 'Recap',
    title: (
      <>
        Back on the <em>windowsill</em>
      </>
    ),
    lead: 'The Monday pot is drier. With our original rule its water went from 4 to 2 to 1. The Tuesday pot still has 2. Today’s identical input of 0 was only half the story.',
    body: 'At every step, the same unit combines the incoming state with a new input and passes on a fresh state. The readout turns that state into an answer. In training, a mistake in the answer can change the rule for every step.',
    predict: [
      'Both pots get one scoop on Thursday. Which reads higher?',
      ['Monday pot', 'Tuesday pot', 'They tie'],
      1,
      'Half of 1 plus 1 gives 1.5. Half of 2 plus 1 gives 2. The meter shows 3 marks and 4 marks.',
    ],
    tryThis:
      'Set Thursday’s input to 1 to check. Try another amount and watch the gap.',
    panel: 'One more morning',
    caption: 'Thursday uses Wednesday’s state and the same weight of 0.5.',
    figure: <Rain />,
    note: {
      title: 'How do other models use the past?',
      body: (
        <>
          A{' '}
          <Link href="/transformer#attention" prefetch={false}>
            Transformer’s attention
          </Link>{' '}
          can look directly at earlier words and weigh how much each matters.{' '}
          <Link href="/mamba#selection" prefetch={false}>
            Mamba
          </Link>{' '}
          carries a state forward and lets each new input influence what it
          keeps. Look for those two ways of getting a clue from the past.
        </>
      ),
    },
  },
];

export default function Lesson() {
  return (
    <Foundation
      slug="rnn"
      story={story}
      chapters={chapters}
      sources={[
        [
          'Finding Structure in Time',
          'https://people.engr.tamu.edu/rgutier/web_courses/cpsc636_s10/elman1990findStructureTime.pdf',
        ],
        [
          'On the difficulty of training recurrent neural networks',
          'https://proceedings.mlr.press/v28/pascanu13.html',
        ],
        [
          'Learning Phrase Representations using RNN Encoder–Decoder for Statistical Machine Translation',
          'https://aclanthology.org/D14-1179/',
        ],
        [
          'Empirical Evaluation of Gated Recurrent Neural Networks on Sequence Modeling',
          'https://arxiv.org/abs/1412.3555',
        ],
        ['Attention Is All You Need', 'https://arxiv.org/abs/1706.03762'],
        [
          'Mamba — Linear-Time Sequence Modeling with Selective State Spaces',
          'https://arxiv.org/abs/2312.00752',
        ],
      ]}
    />
  );
}
