/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import {
  Lab,
  Range,
  Playback,
  Result,
  Bars,
  lesson,
  fmt,
} from '../../modern/ui';
import { sample, expectation, regularized, sigmoid } from './model';

function Rollout() {
  const [z, change] = useState(0),
    [draw, roll] = useState(0.3),
    [baseline, set] = useState(0.5),
    [step, seek] = useState(0);
  const four = draw < sigmoid(z),
    s = sample(z, four, baseline);
  const rows = [
    [
      'Generate',
      '2 + 2 = ' +
        (four ? '4' : '5') +
        ' · draw ' +
        draw +
        (four ? ' < ' : ' ≥ ') +
        fmt(s.p),
    ],
    ['Verify', 'Reward R = ' + s.reward],
    [
      'Compare',
      'A = ' + s.reward + ' − ' + baseline + ' = ' + fmt(s.advantage),
    ],
    ['Forward', '−A × ln(' + fmt(s.likelihood) + ') = ' + fmt(s.loss)],
    [
      'Backward',
      'A × (' + fmt(s.p) + ' − ' + Number(four) + ') = ' + fmt(s.grad),
    ],
    ['Update', 'z ← ' + z + ' − (' + fmt(s.grad) + ') = ' + fmt(s.next)],
  ];
  return (
    <Lab>
      <div className="ml-pair">
        <Range
          label="Starting logit z"
          min={-2}
          max={2}
          step={0.25}
          value={z}
          onChange={change}
        />
        <Range
          label="Random draw"
          min={0}
          max={0.99}
          step={0.01}
          value={draw}
          onChange={roll}
        />
      </div>
      <Range
        label="Predicted reward · baseline"
        min={0}
        max={1}
        step={0.1}
        value={baseline}
        onChange={set}
      />
      <div className="rl-prob" aria-label={'Probability of 4 is ' + fmt(s.p)}>
        <i style={{ width: s.p * 100 + '%' }} />
        <b style={{ left: draw * 100 + '%' }} />
      </div>
      <div className="rl-legend">
        <span>4 · {fmt(s.p)}</span>
        <span>5 · {fmt(1 - s.p)}</span>
      </div>
      <ol className="rl-path">
        {rows.map(([label, value], i) => (
          <li key={label} aria-current={step === i ? 'step' : undefined}>
            <b>{label}</b>
            <span>{step >= i ? value : '…'}</span>
          </li>
        ))}
      </ol>
      <Playback frame={step} max={5} onChange={seek} delay={1800} />
      <Result>
        {[
          'The marker picks a token. Green means 4.',
          'A checker scores this answer. No weights have changed.',
          'Advantage A measures the surprise in the reward.',
          'Recompute the sampled token’s probability to build the loss.',
          'Differentiate the loss with respect to z. Hold the answer and A fixed.',
        ][step] ?? (
          <>
            After one step, P(4) moves from {fmt(s.p)} to{' '}
            <strong>{fmt(s.after)}</strong>.
          </>
        )}
      </Result>
    </Lab>
  );
}
function Baseline() {
  const [z, change] = useState(0),
    [b, set] = useState(0);
  const p = sigmoid(z),
    r = expectation(z, b);
  return (
    <Lab>
      <Range
        label="Logit z"
        min={-2}
        max={2}
        step={0.25}
        value={z}
        onChange={change}
      />
      <Range
        label="Baseline"
        min={0}
        max={1}
        step={0.05}
        value={b}
        onChange={set}
      />
      <p>Loss gradient if the model samples each answer</p>
      <Bars
        names={['4 · ' + fmt(p), '5 · ' + fmt(1 - p), 'Mean']}
        values={[r.a, r.c, r.grad]}
        symmetric
        limit={1}
      />
      <Result>
        Weighted mean <strong>{fmt(r.grad)}</strong> · variance{' '}
        {fmt(r.variance)}
        <br />
        {fmt(p)} × ({fmt(r.a)}) + {fmt(1 - p)} × ({fmt(r.c)})
      </Result>
    </Lab>
  );
}
function Anchor() {
  const [z, change] = useState(1),
    [q, ref] = useState(0.5),
    [beta, penalty] = useState(0);
  const r = regularized(z, q, beta);
  return (
    <Lab>
      <Range
        label="Logit z"
        min={-2}
        max={2}
        step={0.25}
        value={z}
        onChange={change}
      />
      <Range
        label="Frozen reference P(4)"
        min={0.1}
        max={0.9}
        step={0.1}
        value={q}
        onChange={ref}
      />
      <Range
        label="Penalty strength β"
        min={0}
        max={2}
        step={0.1}
        value={beta}
        onChange={penalty}
      />
      <p>
        Loss = −{fmt(r.p)} reward + {beta} × {fmt(r.kl)} KL = {fmt(r.loss)}
      </p>
      <Bars
        names={['Reward ∇', 'Penalty ∇', 'Total ∇']}
        values={[r.rewardGrad, r.penaltyGrad, r.grad]}
        symmetric
        limit={1.6}
      />
      <Result>
        After one step, P(4) goes from {fmt(r.p)} to{' '}
        <strong>{fmt(sigmoid(z - r.grad))}</strong>.
      </Result>
    </Lab>
  );
}
export default lesson(
  [
    {
      id: 'rollout',
      label: 'Training loop',
      title: (
        <>
          How can a reply <em>teach its author?</em>
        </>
      ),
      intro:
        'A fixed preference pair tells us which reply someone liked. Now let the model try its own answer. Its policy is the distribution it samples from. For “2 + 2 =”, one trainable score z gives P(4) = sigmoid(z). The only other answer is 5. A checker gives 1 for a correct answer and 0 otherwise.',
      tryThis:
        'Step through the six stages. Then move the draw to 0.8 and replay. Can the probability of 4 rise even when the model sampled 5?',
      Lab: Rollout,
      caption:
        'One terminal action. The slider fixes a draw from [0, 1) for replay. Each run starts from the chosen z. Step size is 1.',
      takeaway:
        'An answer below the baseline gets a negative advantage. The update makes that answer less likely. Here that leaves more probability for 4.',
      explain: 'Where does the backward formula come from?',
      deeper: (
        <p>
          For y = 1 when we sample 4 and 0 otherwise, the derivative of log
          probability is y − P(4). Multiply the{' '}
          <a href="/training/gradients#prediction">negative log probability</a>{' '}
          by A = reward − baseline. Its derivative is A × (P(4) − y). This is a
          REINFORCE sample. The checker can be discrete because we differentiate
          the policy’s score for a fixed action. In a longer reply the state
          includes the prompt and earlier tokens. A final reward can affect many
          such terms.
        </p>
      ),
    },
    {
      id: 'advantage',
      label: 'Advantage',
      title: (
        <>
          Why subtract <em>a baseline?</em>
        </>
      ),
      intro:
        'With a zero baseline, a wrong answer gives zero reward and zero gradient. We can still learn from that mistake by subtracting a prediction made before seeing the answer. Here we can inspect both possible draws instead of waiting for many trials.',
      tryThis:
        'Hold z at zero and move the baseline from 0 to 0.5, then to 1. What stays fixed? Now change z.',
      Lab: Baseline,
      caption:
        'The first two labels give sampling probabilities. Variance measures how far individual gradients spread around their weighted mean.',
      takeaway:
        'The right baseline can reduce noise. A poor one can increase it. For a fixed prompt, subtracting the same number from both rewards leaves the expected gradient alone.',
      explain: 'Why does the baseline cancel?',
      deeper: (
        <p>
          Write p = P(4). The average loss gradient is p(1 − b)(p − 1) + (1 −
          p)(−b)p = −p(1 − p). That also comes from differentiating the negative
          expected reward, −p. Treat b as constant in the policy gradient. A
          baseline that depends on the sampled action can change the average.
        </p>
      ),
    },
    {
      id: 'kl',
      label: 'KL penalty',
      title: (
        <>
          How far should the policy <em>move?</em>
        </>
      ),
      intro:
        'Only a 4 earns a point, so expected reward equals P(4). Pushing it higher can change behaviour we wanted to keep. Freeze a copy of an earlier policy as a reference. A Kullback–Leibler (KL) penalty charges for changing the distribution. With only two answers we can calculate it exactly.',
      tryThis:
        'Start at z = 1 with the reference at 0.5. Raise β past 1. Watch the total loss gradient change sign.',
      Lab: Anchor,
      caption:
        'Exact expected loss over both answers, natural logs and unit step size. ∇ marks a derivative with respect to z.',
      takeaway:
        'A positive total gradient decreases z even though 4 is correct. A reference controls drift, but it cannot tell whether an answer is true.',
      explain: 'Compute the two terms',
      deeper: (
        <p>
          For current probability p and reference q, forward KL is p ln(p/q) +
          (1 − p) ln((1 − p)/(1 − q)). Its derivative is p(1 − p) × (z −
          logit(q)), where logit(q) = ln(q/(1 − q)). Minimise −p + β KL. With
          longer replies we usually estimate terms from samples. Next we’ll keep
          the model that generated a sample separate from this reference.
        </p>
      ),
    },
  ],
  <p>
    InstructGPT used a learned reward and a per-token penalty relative to the
    supervised policy. DeepSeek-R1-Zero used rule-based checks for accuracy and
    format. Our verifier knows the answer and our policy has just one decision.
    No language model is running here.
  </p>,
  [
    [
      'OpenAI · Policy gradients and baselines',
      'https://spinningup.openai.com/en/latest/spinningup/rl_intro3.html',
    ],
    ['Ouyang et al. · InstructGPT', '2203.02155'],
    ['DeepSeek · DeepSeek-R1', '2501.12948'],
  ],
);
