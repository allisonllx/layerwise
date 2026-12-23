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

function Prediction() {
  const [prompt, pick] = useState<Prompt>(prompts[0]);
  const [score, set] = useState(0);
  const r = example(prompt, 0, score);
  return (
    <Lab>
      <Choice
        label="Prefix seen by the model"
        options={prompts}
        value={prompt}
        onChange={pick}
      />
      <div className="tg-record">
        <span>{prompt}</span>
        <span>→</span>
        <strong>{r.target}</strong>
        <small>Recorded next token</small>
      </div>
      <Range
        label="Score for 4 · z"
        value={score}
        min={-4}
        max={4}
        step={0.25}
        onChange={set}
      />
      <Bars
        names={['4', '5']}
        values={[r.p, 1 - r.p]}
        limit={1}
        percent
        active={[r.y ? 0 : 1]}
      />
      <Result>
        Loss = −ln({fmt(r.y ? r.p : 1 - r.p)}) ≈ <strong>{fmt(r.loss)}</strong>
        <br />{' '}
        {score === 0
          ? 'Both answers are equally likely.'
          : score > 0 === !!r.y
            ? 'The correct token is ahead.'
            : 'The wrong token is ahead.'}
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
    <>Forward · Multiply x by w and add b to get the score for 4.</>,
    <>
      Forward · The target is {r.target}. Read its probability to compute the
      loss.
    </>,
    <>
      Backward · Use y = 1 for 4 and 0 for 5. The loss slope at z is p(4) − y ={' '}
      {fmt(r.p)} − {r.y} ≈ <strong>{fmt(r.dz)}</strong>.
    </>,
    <>
      Backward · Multiply that slope by x for w and by 1 for b. Neither
      parameter has moved yet.
    </>,
    <>
      Update · Subtract half of each slope. Now w = {fmt(weight)} and b ={' '}
      {fmt(bias)}. Run forward again and the loss goes from {fmt(r.loss)} to{' '}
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
          <div data-now={frame === 3}>
            w × x = {w} × {r.x}
            {frame >= 3 && <b>∂L/∂w ≈ {fmt(r.dw)}</b>}
          </div>
          <div data-now={frame === 3}>
            b = {b}
            {frame >= 3 && <b>∂L/∂b ≈ {fmt(r.db)}</b>}
          </div>
        </div>
        <span aria-hidden="true">{frame >= 2 ? '↖　　 ↗' : '↘　　 ↙'}</span>
        <div data-now={frame === 0 || frame === 2}>
          z = wx + b = {r.z}
          {frame >= 2 && <b>∂L/∂z ≈ {fmt(r.dz)}</b>}
        </div>
        <span aria-hidden="true">{frame >= 2 ? '↑' : '↓'}</span>
        <div data-now={frame === 1}>
          {frame === 0 ? (
            'Next · score the answer'
          ) : (
            <>
              p(4) ≈ {fmt(r.p)} · L ≈ {fmt(r.loss)}
            </>
          )}
        </div>
      </div>
      <Result>{stages[frame]}</Result>
      <Playback frame={frame} max={4} onChange={seek} delay={2200} />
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
        'Imagine a model that can answer with just 4 or 5. The training record says “2 + 2 = 4”. Give the model everything through the equals sign and ask how much probability it assigns to the recorded answer. A tiny probability carries a big penalty, called the loss.',
      tryThis:
        'Raise the score to 1, then to 4. The favourite stays the same between those settings. What happens to the loss? Keep the score at 4 and switch to 2 + 3.',
      Lab: Prediction,
      caption:
        'Two raw scores, called logits. We vary the score for 4 and hold the score for 5 at zero. The darker bar marks the target.',
      takeaway:
        'Cross-entropy for one recorded token is the negative natural log of its probability. Even a correct prediction leaves room to improve. To train the model, we need to find which weights pushed that score up or down.',
      explain: 'Where did those probabilities come from?',
      deeper: (
        <>
          <p>
            Softmax exponentiates each score and divides by the sum. For scores
            [z, 0], p(4) = exp(z)/(exp(z) + 1). This is the sigmoid of z. The
            remaining probability goes to 5. At z = 0 either target costs −ln(½)
            ≈ 0.693.
          </p>
          <p>
            In <a href="/transformer#attention">a Transformer</a>, each position
            predicts the following token. Shift the labels one place so the
            score at “=” meets the target “4”. A causal mask keeps later tokens
            hidden. Given a recorded sequence, we can score many such positions
            in one forward pass without generating any answers.
          </p>
        </>
      ),
    },
    {
      id: 'backward',
      label: 'Backpropagation',
      title: (
        <>
          Which way should a <em>weight move?</em>
        </>
      ),
      intro:
        'Now compute the score. Give the first prompt a feature x = 1 and the second x = −1. Multiply by a weight w and add a bias b. Backpropagation walks this calculation in reverse to find the slope of the loss with respect to each parameter. Together those slopes form the gradient.',
      tryThis:
        'Step through to the two branches. Switch prompts. Which slope changes sign? Advance once more to apply the update.',
      Lab: Backward,
      caption:
        'The graph shows the original pass. ∂L/∂w means the slope of loss L as w changes. The final step tests new parameters on that same record.',
      takeaway:
        'The bias moves both scores for token 4 together. The weight moves them in opposite directions. The two prompts agree on the weight but disagree on the bias. How should we combine their votes?',
      explain: 'Why multiply slopes going backwards?',
      deeper: (
        <>
          <p>
            Let y be 1 for target 4 and 0 for target 5. The loss is ln(1 +
            exp(z)) − yz. Differentiating gives p(4) − y. Increasing w by a tiny
            amount changes z by x times that amount. The chain rule gives ∂L/∂w
            = (p(4) − y)x. For b, the multiplier is 1.
          </p>
          <p>
            At the initial settings the first example gives two slopes of −0.5.
            Subtracting 0.5 times each slope raises w to 1.25 and b to −0.75.
            This feature is supplied by hand. The model has learned nothing
            about adding unfamiliar numbers.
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
