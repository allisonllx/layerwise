/* eslint-disable nextjs/no-html-link-for-pages */
import type { Story } from '../../systems/types';
import type { Question } from '../../../components/prediction';
import { useState } from 'react';
import {
  Lab,
  Choice,
  Range,
  Playback,
  Bars,
  Result,
  lesson,
  fmt,
} from '../../modern/ui';
import { prompts, example, update, type Prompt } from './model';

import { Equation } from '../../../components/equation';
import { ForwardLab, PathsLab, ReluLab, UpdateLab } from './network';
import { LossPlot } from './loss-plot';

function Prediction() {
  const [prompt, pick] = useState<Prompt>(prompts[0]);
  const [score, set] = useState(0);
  const r = example(prompt, 0, score);
  const mass = Math.exp(score);
  return (
    <Lab>
      <Choice
        label="Question shown to the model"
        options={prompts}
        value={prompt}
        onChange={pick}
      />
      <div className="tg-record">
        <span>{prompt}</span>
        <span>→</span>
        <strong>{r.target}</strong>
        <small>Target from the training record</small>
      </div>
      <Range
        label="Score for 4 · z"
        value={score}
        min={-4}
        max={4}
        step={0.25}
        onChange={set}
      />
      <table className="tg-table">
        <thead>
          <tr>
            <th>Token</th>
            <th>Score</th>
            <th>Exp. of score</th>
            <th>Chance</th>
          </tr>
        </thead>
        <tbody>
          {[4, 5].map((token, i) => (
            <tr key={token}>
              <th scope="row">
                {token}
                {r.target === token ? ' ✓' : ''}
              </th>
              <td>{i ? 0 : score}</td>
              <td>
                <Equation inline>{'e^{' + (i ? 0 : score) + '}'}</Equation> ≈{' '}
                {fmt(i ? 1 : mass)}
              </td>
              <td>{(100 * (i ? 1 - r.p : r.p)).toFixed(1)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div>
        <p className="sys-caption">
          Divide each positive amount by the total, about {fmt(mass + 1)}. The
          tick marks the target.
        </p>
        <Bars
          names={['4', '5']}
          values={[r.p, 1 - r.p]}
          limit={1}
          percent
          active={[r.y ? 0 : 1]}
        />
      </div>
      <Result>
        Loss for {r.target} ≈ −ln({(r.y ? r.p : 1 - r.p).toFixed(6)}) ≈{' '}
        <strong>{fmt(r.loss)}</strong>
        <br />
        The natural log asks which power of e gives the target’s chance. Here
        it’s about −{fmt(r.loss)}. Change the sign to get the loss.
        {score !== 0 &&
          (score > 0 === !!r.y
            ? ' The correct token is ahead.'
            : ' The wrong token is ahead.')}
      </Result>
    </Lab>
  );
}
function Slope() {
  const [prompt, pick] = useState<Prompt>(prompts[0]);
  const [z, set] = useState(0);
  const r = example(prompt, 0, z);
  const next = example(prompt, 0, z + 0.1);
  return (
    <Lab>
      <Choice
        label="Question"
        options={prompts}
        value={prompt}
        onChange={pick}
      />
      <Range
        label="Score for 4 · z"
        min={-3}
        max={3}
        step={0.25}
        value={z}
        onChange={set}
      />
      <LossPlot
        label={'Loss for target ' + r.target + ' by score for 4'}
        ticks={[-4, -2, 0, 2, 4]}
        points={Array.from({ length: 81 }, (_, i) => [
          i / 10 - 4,
          example(prompt, 0, i / 10 - 4).loss,
        ])}
        bottom={0}
        top={4.2}
        cursor={[z, r.loss]}
        slope={r.dz}
      />
      <div>
        <b>Loss if the score rises by 0.1</b>
        <p>
          Starting at {fmt(r.loss)}, the slope predicts a change of {fmt(r.dz)}{' '}
          × 0.1 ≈ {fmt(r.dz * 0.1)}.
        </p>
      </div>
      <Result>
        Estimated loss {fmt(r.loss + r.dz * 0.1)} · actual {fmt(next.loss)}
        <br />
        Slope ≈ chance of 4 − {r.y} ≈ {fmt(r.p)} − {r.y} ≈{' '}
        <strong>{fmt(r.dz)}</strong>. We subtract {r.y} because the target is{' '}
        {r.target}. To lower this loss, {r.dz < 0 ? 'raise' : 'lower'} the score
        for 4.
      </Result>
    </Lab>
  );
}
function Backward() {
  const [prompt, pick] = useState<Prompt>(prompts[0]);
  const [b, set] = useState(-1);
  const [frame, seek] = useState(0);
  const w = 1,
    rate = 0.5;
  const { before: r, weight, bias, after } = update(prompt, w, b, rate);
  const other = prompt === prompts[0] ? prompts[1] : prompts[0];
  const peer = example(other, w, b);
  const peerAfter = example(other, weight, bias);
  const stages = [
    <>
      Forward · This prompt gives x = {r.x}. Multiply by the weight, then add
      the bias. The score for 5 stays at zero.
    </>,
    <>
      Forward · The record calls for {r.target}. Take the negative log of its
      probability, about {fmt(r.y ? r.p : 1 - r.p)}.
    </>,
    <>
      Backward · The slope is the chance of 4 minus {r.y} because the target is{' '}
      {r.target}. That gives {fmt(r.p)} − {r.y} ≈ {fmt(r.dz)}.
    </>,
    <>
      Backward · Adding 1 to w changes the score by x = {r.x}. The loss slope
      for w is {fmt(r.dz)} × ({r.x}) ≈ {fmt(r.dw)}. Adding 1 to b adds 1 to the
      score. The loss slope for b is therefore {fmt(r.dz)} × 1 = {fmt(r.dz)}.
    </>,
    <>
      Update · Subtract half of each slope. Now w ≈ {fmt(weight)} and b ≈{' '}
      {fmt(bias)}. Testing the new pair takes loss from {fmt(r.loss)} to{' '}
      <strong>{fmt(after.loss)}</strong>.
    </>,
  ];
  return (
    <Lab>
      <Choice
        label="Training prefix"
        options={prompts}
        value={prompt}
        onChange={pick}
      />
      <Range
        label="Starting bias b"
        min={-2}
        max={2}
        value={b}
        onChange={set}
        step={0.5}
      />
      <div className="tg-graph">
        <div className="tg-branches">
          <div data-now={frame >= 3}>
            {frame === 4 && 'Start · '}w × x = {w} × ({r.x})
            {frame >= 3 && <b>Weight slope {fmt(r.dw)}</b>}
            {frame === 4 && <b>New w ≈ {fmt(weight)}</b>}
          </div>
          <div data-now={frame >= 3}>
            {frame === 4 && 'Start · '}b = {b}
            {frame >= 3 && <b>Bias slope {fmt(r.db)}</b>}
            {frame === 4 && <b>New b ≈ {fmt(bias)}</b>}
          </div>
        </div>
        <span aria-hidden="true">
          {frame >= 2 && frame < 4 ? '↖　　 ↗' : '↘　　 ↙'}
        </span>
        <div data-now={frame === 0 || frame === 2}>
          Score for 4 · z = wx + b = {r.z}
          {frame === 4 && <b>New z ≈ {fmt(after.z)}</b>}
          {frame >= 2 && <b>Score slope {fmt(r.dz)}</b>}
        </div>
        <span aria-hidden="true">{frame >= 2 && frame < 4 ? '↑' : '↓'}</span>
        <div data-now={frame === 1}>
          {frame === 0 ? (
            'Next · check against target ' + r.target
          ) : (
            <>
              P(4) ≈ {fmt(r.p)} · loss ≈ {fmt(r.loss)}
              {frame === 4 && (
                <b>
                  New P(4) ≈ {fmt(after.p)} · loss ≈ {fmt(after.loss)}
                </b>
              )}
            </>
          )}
        </div>
      </div>
      <Result>{stages[frame]}</Result>
      <Playback frame={frame} max={4} onChange={seek} delay={3200} />
      {frame === 4 && (
        <p>
          What about “{other}”? Its score for 4 goes from {fmt(peer.z)} to{' '}
          {fmt(peerAfter.z)}. On this other question, the change from the weight
          is {fmt((weight - w) * peer.x)} and the change from the bias is{' '}
          {fmt(bias - b)}. They cancel because the tag has the opposite sign.
        </p>
      )}
    </Lab>
  );
}

export const story: Story = {
  title: (
    <>
      Two correct answers. <em>One more lesson?</em>
    </>
  ),
  setup:
    'Two tutors get “2 + 2” right. Each picked the likelier answer out of 4 and 5. Suppose you could give just one of them more practice on this sum. Which one needs it more?',
  options: ['Tutor A', 'Tutor B'],
  responses: [
    'A got it right by a narrow margin. On the same sum, a small shift towards 5 could change its answer. Giving both tutors full marks would hide that.',
    'B already puts almost all its confidence on 4. A is close to switching to 5. A right-or-wrong grade would give them the same mark. Can we give A a stronger reason to change?',
  ],
  Visual: ({ choice }) => (
    <div className="tg-tutors">
      {[0.25, 4].map((score, i) => {
        const r = example(prompts[0], 0, score);
        return (
          <div key={i} data-picked={choice === i}>
            <b>Tutor {'AB'[i]} · 2 + 2 = 4</b>
            <div className="tg-confidence">
              <i style={{ width: r.p * 100 + '%' }} />
            </div>
            <span>4 · {(100 * r.p).toFixed(1)}%</span>
            <span>5 · {(100 * (1 - r.p)).toFixed(1)}%</span>
            {choice !== null && (
              <small>
                If we drew 100 answers at these odds, we’d expect about{' '}
                {Math.round(100 * (1 - r.p))} mistakes.
              </small>
            )}
          </div>
        );
      })}
    </div>
  ),
};

export const transfer: Question = [
  'A different ReLU neuron has a positive sum before activation. Two routes bring back +0.6 and −0.2. Its input is −2. What slope reaches its weight?',
  ['+0.4', '−0.8', '+0.8'],
  1,
  'The routes add to +0.4. The active ReLU passes that through. Multiplying by the input gives −0.8, so gradient descent would increase this weight.',
];

export default lesson(
  [
    {
      id: 'prediction',
      label: 'Next-token loss',
      title: (
        <>
          How wrong was <em>the prediction?</em>
        </>
      ),
      intro: (
        <>
          Our tutor gives each possible next symbol, or token, a raw score
          called a logit. Keep the score for 5 at zero and set the score for 4
          by hand. Call it z.
          <br />
          <br />
          Softmax turns scores into chances. Start each answer at 1. Each point
          above zero multiplies that amount by e (about 2.718). Each point below
          divides by e. For a quarter point, a calculator gives e raised to 0.25
          ≈ 1.284. So tutor A gives 4 a share of 1.284 ÷ (1.284 + 1), about
          56.2%. What penalty, or loss, should we charge?
        </>
      ),
      tryThis:
        'Try z = 0.25 for tutor A, then 4 for tutor B. Both prefer 4. Who pays less? What happens if the question changes but their scores stay put?',
      Lab: Prediction,
      caption:
        'You supply the score by hand. Switching the question changes only the recorded target. The display rounds after calculation.',
      takeaway:
        'We use cross-entropy, the negative natural log (−ln) of the target’s chance. Each time that chance halves, the penalty grows by about 0.693. B pays less for a correct answer and much more for a confident mistake. How much would nudging the score help?',
      explain: 'Why exponentials and a logarithm?',
      deeper: (
        <>
          <p>
            Call the score for 4 <i>z</i>. Exponentiation makes even a negative
            score positive. The score for 5 is zero, so its exponential is one.
            Divide by the total to get each token’s share.
          </p>
          <Equation>{String.raw`p(4)=\frac{e^z}{e^z+1},\quad p(5)=1-p(4)`}</Equation>
          <p>
            At a tie each answer costs about 0.693. Halving the target
            probability adds another 0.693 to the loss every time. Adding losses
            across a sequence is equivalent to taking the negative log of the
            product of its conditional probabilities.
          </p>
          <p>
            A <a href="/transformer#attention">Transformer</a> can score many
            positions in one forward pass. Shift the labels by one token so the
            prediction at “=” meets the target “4”. A causal mask hides later
            tokens.
          </p>
        </>
      ),
    },
    {
      id: 'slope',
      label: 'Reading a slope',
      title: (
        <>
          Which way is <em>downhill?</em>
        </>
      ),
      intro:
        'Imagine trying every setting of the score slider. Each setting gives one loss. Joining those points draws a curve. At the current score, a short straight line follows the curve’s tilt. Its slope, or derivative, tells us how sensitive the loss is to a small move.',
      tryThis:
        'Start at zero. Raise the score toward 3 and watch the line flatten. Now change the target to 5. Which direction reduces loss?',
      Lab: Slope,
      caption:
        'The horizontal axis is the score for 4. Height is loss. The dashed line is the tangent at the dot. A positive slope means moving right increases loss.',
      takeaway:
        'For this loss the slope is the chance of 4 minus 1 if the target is 4, or minus 0 if it’s 5. So a correct but hesitant tutor gets a steeper slope than a confident one. How do we get from a score we set by hand to a weight that can learn?',
      explain: 'How can we calculate the slope exactly?',
      deeper: (
        <>
          <p>
            Let <i>y</i> be 1 when 4 is the target and 0 when 5 is the target.
            Apply the negative log to the target probability from softmax. Both
            cases fit one expression for the loss <i>L</i>.
          </p>
          <Equation>{String.raw`L(z)=\ln(1+e^z)-yz`}</Equation>
          <p>
            Differentiate with respect to the score. The slope of the log term
            is the derivative of its input divided by that input.
          </p>
          <Equation>{String.raw`\frac{dL}{dz}=\frac{e^z}{1+e^z}-y=p(4)-y`}</Equation>
          <p>
            At a tie with target 4, the slope is 0.5 − 1 = −0.5. An increase of
            0.1 in the score should lower loss by about 0.05. The tangent gives
            an estimate because the slope changes as you move.
          </p>
        </>
      ),
    },
    {
      id: 'backward',
      label: 'Backpropagation',
      title: (
        <>
          Who gets <em>the credit?</em>
        </>
      ),
      intro:
        'The slider can’t give two questions different answers at once. Give each question a tag x. Use +1 for “2 + 2” and −1 for “2 + 3”. A weight w multiplies the tag. A bias b adds the same amount to either score for 4. We call the adjustable numbers w and b parameters. Backpropagation follows these operations in reverse to find a loss slope for each parameter. Those slopes together form the gradient.',
      tryThis:
        'Follow the arrows until you see both slopes. Switch questions. Which changes sign, the weight slope or the bias slope? Take the final step and check both questions.',
      Lab: Backward,
      caption:
        'The arrows follow the original calculation forwards, then carry slopes back. Only the last step changes the parameters. We invented these tags to distinguish two prompts. They teach no general rule of addition.',
      takeaway:
        'Gradient descent subtracts each slope times a learning rate, here 0.5. The weight and bias changes happen to cancel on the other question. But our tutor only has one adjustable score. What if one hidden clue influences both answers?',
      explain: 'Why multiply slopes going backwards?',
      deeper: (
        <>
          <p>
            The score z equals wx + b. For a tiny increase in w, its change is x
            times that increase. The same increase in b changes z one for one.
            The chain rule multiplies these local slopes by the slope from the
            loss.
          </p>
          <Equation>{String.raw`\frac{\partial L}{\partial w}=\frac{dL}{dz}\,x,\qquad \frac{\partial L}{\partial b}=\frac{dL}{dz}\,1`}</Equation>
          <p>
            The partial derivative symbol ∂ means we vary one parameter while
            holding the other fixed. At the initial settings for “2 + 2”, both
            slopes are −0.5. Using the same gradient for both updates gives the
            new weight below, and the bias rises from −1 to −0.75.
          </p>
          <Equation>{String.raw`w_{\rm new}=1-0.5(-0.5)=1.25`}</Equation>
          <p>
            In larger networks the same weight may affect loss through several
            paths. Backpropagation adds those contributions before the optimizer
            updates that weight.
          </p>
        </>
      ),
    },
    {
      id: 'hidden',
      label: 'A hidden layer',
      title: (
        <>
          Where do the scores <em>come from?</em>
        </>
      ),
      intro: (
        <>
          In the <a href="/neural-network#hidden">lighthouse lesson</a>, we
          chose the hidden detectors and trained the final decision. Now let’s
          train the detector too. One hidden neuron will turn the question tag x
          into a clue that feeds two output neurons.
          <br />
          <br />
          The hidden neuron multiplies x by a weight of 1 and adds a bias of 0.
          It keeps positive sums and replaces negative ones with zero. That rule
          is called ReLU. Call the result h.
        </>
      ),
      tryThis:
        'Inspect each answer. Which score would move farther if h increased a little? Then change the question.',
      Lab: ForwardLab,
      caption:
        'We picked small weights for easy arithmetic. The two outputs multiply h by 2 and 1, then add biases of −1 and 0. Inspecting a route only highlights it.',
      takeaway:
        'For “2 + 2”, h is 1. Both scores are 1, so the answers tie. Save the input, sum, response and chances for the backward pass. Raising h pushes both scores up. How can that help when only one answer is right?',
      explain: 'How does a tie at 1 match a tie at 0?',
      deeper: (
        <>
          <p>
            Softmax gives equal scores equal shares. More generally, divide both
            amounts by the exponential of the score for 5. That leaves exactly
            the earlier calculation with z equal to the score for 4 minus the
            score for 5.
          </p>
          <Equation>{String.raw`p(4)=\frac{e^{z_4}}{e^{z_4}+e^{z_5}}=\frac{e^{z_4-z_5}}{1+e^{z_4-z_5}}`}</Equation>
          <p>
            A larger layer repeats this multiply, add and activate pattern for
            many neurons.
          </p>
        </>
      ),
    },
    {
      id: 'paths',
      label: 'Two paths back',
      title: (
        <>
          One clue, <em>two votes.</em>
        </>
      ),
      intro: (
        <>
          For “2 + 2” we want 4 to win. Only the gap matters. Raising the score
          for 4 widens the gap, so its loss slope is P(4) − 1 as before. Raising
          the score for 5 shrinks it, so its slope is the opposite, 1 − P(4), or
          P(5).
          <br />
          <br />
          At the tie, imagine nudging h up by 0.01. The score for 4 rises by
          0.02, cutting loss by about 0.5 × 0.02 = 0.01. The score for 5 rises
          by 0.01, adding back about 0.5 × 0.01 = 0.005. One nudge causes both
          changes, so we add them. The net change in loss is about −0.01 + 0.005
          = −0.005.
        </>
      ),
      tryThis:
        'Step back from the loss. On the last frame change the weight for 5 to 2. Can a wrong answer send zero gradient to h?',
      Lab: PathsLab,
      caption:
        'Each replay works backwards from the saved chances. Multiply each score slope by the weight on its path. Only the slopes are new. We haven’t changed any weights yet.',
      takeaway:
        'At the starting weights the two routes give −0.5 × 2 and +0.5 × 1. Together that’s −0.5. With equal weights the routes cancel. Before we reach the first weight, there’s still the ReLU to cross.',
      explain: 'Why do we add these two slopes?',
      deeper: (
        <>
          <p>
            Only the gap matters. Raising the score for 5 shrinks that gap, so
            its slope has the opposite sign to the slope for 4. Write u and v
            for the weights for 4 and 5. The gap changes by u − v per unit of h.
          </p>
          <Equation>{String.raw`\frac{\partial L}{\partial h}=(p_4-1)u+p_5v=(p_4-1)(u-v)`}</Equation>
          <p>
            This equation uses target 4. At a tie with weights 2 and 1, raising
            h by 0.01 should reduce loss by about 0.005. The exact loss falls
            from 0.69315 to 0.68816. A slope is a local prediction.
          </p>
        </>
      ),
    },
    {
      id: 'relu',
      label: 'Through ReLU',
      title: (
        <>
          When does the signal <em>stop?</em>
        </>
      ),
      intro: (
        <>
          We know how loss responds to h. But the hidden weight acts on an
          earlier number, the sum s. Above zero, ReLU copies that sum. Below
          zero, small changes leave h at zero.
          <br />
          <br />
          Start again with output weights 2 and 1. Multiply the returning slope
          by the slope of ReLU. Then trace the sum back to its weight a and bias
          c, just as we did for the first tutor.
        </>
      ),
      tryThis:
        'For “2 + 2” lower the bias past −1. Compare the slope at h with the slope at the weight. Which one disappears?',
      Lab: ReluLab,
      caption:
        'The dot shows the current sum and response. The table runs backwards. Each row gives the loss slope at that point, before any update.',
      takeaway:
        'A flat ReLU can stop the gradient even when the model still makes a mistake. The output biases can keep learning. What if we update all six parameters together?',
      explain: 'Why do weight and bias sometimes have opposite slopes?',
      deeper: (
        <>
          <p>
            The sum is a × x + c. Its slope with respect to a is x. Its slope
            with respect to c is always 1. Let g be the loss slope after we
            cross ReLU on the way back.
          </p>
          <Equation>{String.raw`\frac{\partial L}{\partial a}=g\,x,\qquad \frac{\partial L}{\partial c}=g`}</Equation>
          <p>
            For “2 + 3”, x is −1. Set c to 2 to open the route. The sum is 1,
            the scores tie and the correct answer is 5. The slope at h is +0.5.
            So a receives −0.5 and c receives +0.5. Another example can activate
            a neuron that was silent on the first one.
          </p>
        </>
      ),
    },
    {
      id: 'update',
      label: 'One shared update',
      title: (
        <>
          Did both sums <em>get easier?</em>
        </>
      ),
      intro: (
        <>
          Return to “2 + 2” with h = 1. We have two parameters in the hidden
          neuron and two in each output. For each output, multiply its score
          slope by h to get the weight slope. The bias gets the score slope
          directly.
          <br />
          <br />
          Use the original weights for the entire backward pass. Changing them
          halfway would give us slopes from two different networks. Only then
          subtract half of each slope from its parameter, all at once. The
          second question gets no say in this step. Will it benefit anyway?
        </>
      ),
      tryThis:
        'Compare Before and After. Freeze the hidden neuron with “Output only”. Then revisit tutors A and B. Which one changes more?',
      Lab: UpdateLab,
      caption:
        'Each comparison starts fresh. Tutor A and B recreate the opening odds by changing only the starting bias for 4. The bars show the chance assigned to the correct answer on each question.',
      takeaway:
        'The hesitant tutor A takes a bigger step than B. Both get better at “2 + 2” but worse at “2 + 3”. What if both questions got a vote? In the next lesson we average their slopes in a batch before changing any parameters.',
      explain: 'Can I reproduce the entire step?',
      deeper: (
        <>
          <p>
            Choose Tie and Both layers. The two score slopes are −0.5 and +0.5.
            Because h = 1, each output weight gets the same slope as its bias.
            The hidden weight and bias both receive −0.5. Using a learning rate
            of 0.5 changes the hidden settings to 1.25 and 0.25.
          </p>
          <p>
            Run the network again. Now h = 1.25 × 1 + 0.25 = 1.5. The new scores
            are 2.25 × 1.5 − 0.75 = 2.625 and 0.75 × 1.5 − 0.25 = 0.875. Their
            gap is 1.75.
          </p>
          <p>
            The second question still gives h = 0. Only the output biases matter
            there. They move the gap from −1 to −0.5, so 5 loses ground. Reusing
            the new output weights while computing the old hidden gradient would
            mix two different networks.
          </p>
        </>
      ),
    },
  ],
  <p>
    In PyTorch, <code>loss.backward()</code> sends gradients through the
    recorded operations. A separate <code>optimizer.step()</code> uses those
    gradients to change parameters. The <a href="/cnn">CNN lesson</a> shows how
    learning changes image filters.
  </p>,
  [
    [
      'Hugging Face · GPT-2 labels and shifting',
      'https://huggingface.co/docs/transformers/model_doc/gpt2',
    ],
    [
      'PyTorch · Cross-entropy loss',
      'https://docs.pytorch.org/docs/2.9/generated/torch.nn.CrossEntropyLoss.html',
    ],
    [
      'Dive into Deep Learning · Backpropagation through a network',
      'https://d2l.ai/chapter_multilayer-perceptrons/backprop.html',
    ],
    [
      'PyTorch · Autograd mechanics',
      'https://docs.pytorch.org/docs/2.9/notes/autograd.html',
    ],
  ],
);
