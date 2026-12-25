/* eslint-disable nextjs/no-html-link-for-pages */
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
          Divide each positive amount by their total, about {fmt(mass + 1)}. The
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
        Loss for {r.target} ≈ −ln({fmt(r.y ? r.p : 1 - r.p)}) ≈{' '}
        <strong>{fmt(r.loss)}</strong>
        <br />
        {score === 0
          ? 'Both answers are equally likely.'
          : score > 0 === !!r.y
            ? 'The correct token is ahead.'
            : 'The wrong token is ahead.'}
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
        The slope is <strong>{fmt(r.dz)}</strong>. To lower this loss,{' '}
        {r.dz < 0 ? 'raise' : 'lower'} the score for 4.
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
      Backward · Raising w {r.x > 0 ? 'raises' : 'lowers'} the score, so its
      slope is {fmt(r.dz)} × ({r.x}). Adding 1 to b adds 1 to the score. The
      loss slope for b is therefore {fmt(r.dz)} × 1 = {fmt(r.dz)}.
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
            w × x = {w} × ({r.x}){frame >= 3 && <b>Weight slope {fmt(r.dw)}</b>}
            {frame === 4 && <b>New w ≈ {fmt(weight)}</b>}
          </div>
          <div data-now={frame >= 3}>
            b = {b}
            {frame >= 3 && <b>Bias slope {fmt(r.db)}</b>}
            {frame === 4 && <b>New b ≈ {fmt(bias)}</b>}
          </div>
        </div>
        <span aria-hidden="true">{frame >= 2 ? '↖　　 ↗' : '↘　　 ↙'}</span>
        <div data-now={frame === 0 || frame === 2}>
          Score for 4 · z = wx + b = {r.z}
          {frame >= 2 && <b>Score slope {fmt(r.dz)}</b>}
        </div>
        <span aria-hidden="true">{frame >= 2 ? '↑' : '↓'}</span>
        <div data-now={frame === 1}>
          {frame === 0 ? (
            'Next · check against target ' + r.target
          ) : (
            <>
              P(4) ≈ {fmt(r.p)} · loss ≈ {fmt(r.loss)}
            </>
          )}
        </div>
      </div>
      <Result>{stages[frame]}</Result>
      <Playback frame={frame} max={4} onChange={seek} delay={3200} />
    </Lab>
  );
}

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
      intro:
        'Two tutors both answer “4” to “2 + 2”. One gives it a 51% chance. The other says 99%. Which one has more to learn? Give a tiny model two possible next tokens, 4 and 5. It assigns each a raw score, or logit. Softmax turns the scores into probabilities.',
      tryThis:
        'Keep the score for 5 at zero. Raise the score for 4 from 1 to 4, then switch the question. Which numbers change?',
      Lab: Prediction,
      caption:
        'You supply the score by hand. Switching the question changes only the recorded target. The display rounds after calculation.',
      takeaway:
        'Loss measures the cost of the prediction. We use cross-entropy, the negative natural log of the target’s probability. A confident mistake costs much more than a close call. How much would nudging the score help?',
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
        'A steep slope means the same small nudge changes loss more. The slope predicts nearby changes, and its sign tells us which way to move. In a model, weights produce the score. How do we pass this information back to them?',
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
        'Give each question a tag x. Use +1 for “2 + 2” and −1 for “2 + 3”. A weight w multiplies the tag. A bias b adds the same amount to either score for 4. Backpropagation follows these operations in reverse to find a loss slope for each parameter. Those slopes together form the gradient.',
      tryThis:
        'Step to the weight and bias slopes. Switch prompts. Which slope changes sign? Advance once more to apply an update.',
      Lab: Backward,
      caption:
        'The arrows follow the original calculation forwards, then carry slopes back. Only the last step changes the parameters. We invented these tags to distinguish two prompts. They teach no general rule of addition.',
      takeaway:
        'Gradient descent subtracts each slope times a learning rate, here 0.5. Both records favour raising w, but they pull b in opposite directions. How should we combine their votes?',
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
      'PyTorch · Autograd mechanics',
      'https://docs.pytorch.org/docs/2.9/notes/autograd.html',
    ],
  ],
);
