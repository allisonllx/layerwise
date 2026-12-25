import { Equation } from '../../../components/equation';
/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import {
  Lab,
  Range,
  Choice,
  Playback,
  Result,
  Bars,
  lesson,
  fmt,
} from '../../modern/ui';
import { sample, splitKL, expectation, regularized, sigmoid } from './model';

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
          'The line is a draw between 0 and 1. A draw in the green share picks 4. This is generation.',
          'A checker scores this answer. No weights have changed.',
          s.advantage === 0
            ? 'The checker gave exactly the expected reward. This sample has no push.'
            : s.advantage > 0
              ? 'Better than predicted. Positive advantage A favours the sampled token.'
              : 'Worse than predicted. Negative advantage A discourages the sampled token.',
          'Recompute the sampled token’s probability to build the loss.',
          'Hold the sampled token and A fixed. The final number in parentheses is 1 if we sampled 4, otherwise 0. A negative loss slope raises z.',
        ][step] ?? (
          <>
            Subtract the loss slope from z. Read the resulting probability with
            the same sigmoid. P(4) moves from {fmt(s.p)} to{' '}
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
function Direction() {
  const [p, move] = useState(0.8),
    [q, set] = useState(0.5),
    [first, pick] = useState('Policy');
  const policy = first === 'Policy',
    start = policy ? p : q,
    end = policy ? q : p;
  const { rows, total } = splitKL(start, end);
  return (
    <Lab>
      <div className="ml-pair">
        <Range
          label="Policy P(4)"
          value={p}
          min={0.05}
          max={0.95}
          step={0.05}
          onChange={move}
        />
        <Range
          label="Reference P(4)"
          value={q}
          min={0.05}
          max={0.95}
          step={0.05}
          onChange={set}
        />
      </div>
      <Choice
        label="Whose answers do we average over?"
        options={['Policy', 'Reference']}
        value={first}
        onChange={pick}
      />
      <div>
        {['Policy', 'Reference'].map((name, i) => {
          const prob = i ? q : p;
          return (
            <div className="rl-split" key={name} data-weight={name === first}>
              <span>
                {name}
                {name === first ? ' · weights' : ''}
              </span>
              <div>
                <i style={{ width: 100 * prob + '%' }} />
              </div>
              <span>
                4 · {fmt(prob)}　5 · {fmt(1 - prob)}
              </span>
            </div>
          );
        })}
      </div>
      <div>
        <p className="sys-caption">
          For each reply, multiply its share in the selected row by the log of
          its probability ratio.
        </p>
        {rows.map((r, i) => (
          <div key={i} className="rl-term">
            <b>{i + 4}</b>
            <Equation>{String.raw`${fmt(r.weight)}\ln\frac{${fmt(r.weight)}}{${fmt(r.other)}} \approx ${fmt(r.term)}`}</Equation>
          </div>
        ))}
      </div>
      <Result>
        {policy ? 'Policy ‖ reference' : 'Reference ‖ policy'} ·{' '}
        <strong>{fmt(total)} nats</strong>
        <br />
        {p === q ? (
          'Same predictions. Both terms vanish.'
        ) : (
          <>
            The negative term comes from reply {start > end ? '5' : '4'}. The
            weighted sum stays positive. Swap the order and the sum is{' '}
            {fmt(splitKL(end, start).total)}.
          </>
        )}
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
        'A fixed preference pair tells us which reply someone liked. Now let the model try its own answer. Its policy is the distribution it samples from. For “2 + 2 =”, a single score z sets the odds. At zero, 4 and 5 are equally likely. A higher score favours 4. A checker gives 1 for a correct answer and 0 otherwise.',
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
          Call the answer indicator y. It is 1 for a sampled 4 and 0 for a
          sampled 5. The probability of 4 is the sigmoid of z. For advantage A,
          the loss slope is
          <Equation>{String.raw`\frac{\partial L}{\partial z}=A\big(\sigma(z)-y\big)`}</Equation>
          It comes from multiplying the{' '}
          <a href="/training/gradients#prediction">negative log probability</a>{' '}
          by A = reward − baseline. The baseline is the predicted reward before
          the draw. This is a REINFORCE sample. The checker can be discrete
          because we differentiate the policy’s score for a fixed action. In a
          longer reply the state includes the prompt and earlier tokens. A final
          reward can affect many such terms.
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
          Write p for the chance of drawing 4 and b for the prediction. The two
          conditional slopes are (1 − b)(p − 1) and −bp. Weight them by the
          chance of drawing each answer.
          <Equation>{String.raw`p(1-b)(p-1)-(1-p)bp`}</Equation>
          <Equation>{String.raw`= -p(1-p)=\frac{d(-p)}{dz}`}</Equation>
          Treat b as constant in the policy gradient. A baseline that depends on
          the sampled action can change the average.
        </p>
      ),
    },
    {
      id: 'direction',
      label: 'KL direction',
      title: (
        <>
          Whose idea of <em>surprising?</em>
        </>
      ),
      intro:
        'An earlier copy of the model gave 4 and 5 equal odds. Now the policy gives 4 an 80% chance. To measure how much the predictions differ, imagine drawing a long list of replies. A list from the policy contains more fours than a list from the reference. That changes the average.',
      tryThis:
        'Leave both sliders alone and switch which model supplies the list. Watch the two weights. Now make the predictions agree.',
      Lab: Direction,
      caption:
        'Green is the share of fours and tan is the share of fives. The selected distribution goes first in the ratio and supplies the weights. We use natural logs, so the unit is a nat. Values are rounded for display.',
      takeaway:
        'Kullback–Leibler divergence (KL) counts an average log probability ratio. The order matters. A policy trained from its own replies often pays the policy-first penalty. Let’s see how that changes the update.',
      explain: 'Which direction is forward?',
      deeper: (
        <>
          <p>
            Write P for the first distribution, Q for the second and y for a
            reply. Average over the first distribution.
          </p>
          <Equation>{String.raw`D_{\mathrm{KL}}(P\Vert Q)=\sum_y P(y)\ln\frac{P(y)}{Q(y)}`}</Equation>
          <p>
            In distillation, taking the teacher or reference as the target,
            “forward” commonly means reference first. “Reverse” means policy
            first. Some authors use different naming conventions. Read the
            arguments to see which answers carry weight.
          </p>
          <p>
            If Q assigns zero to a reply P can produce, the divergence is
            infinite. Our controls stay inside the range where both replies are
            possible. Neither direction measures whether an answer is correct.
          </p>
        </>
      ),
      next: 'Charge for drift',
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
        'Only 4 earns a point. Maximising reward alone would push its probability toward one. On a whole language model we might lose useful behaviour along the way. Add a cost for drifting from the frozen reference. The knob β sets how much that cost matters.',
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
          Let p be the policy’s probability of 4, q the reference’s and z the
          trainable score. Expected reward is p. Minimise its negative plus the
          policy-first penalty.
          <Equation>{String.raw`L=-p+\beta D_{\mathrm{KL}}(\pi\Vert\pi_{\rm ref})`}</Equation>
          The derivative of p is p(1 − p). The penalty contributes that slope
          times β and the difference in log odds.
          <Equation>{String.raw`\frac{dL}{dz}=p(1-p)\big[-1+\beta(z-z_{\rm ref})\big]`}</Equation>
          <Equation>{String.raw`z_{\rm ref}=\ln\frac{q}{1-q}`}</Equation>
          With longer replies we usually estimate terms from samples. Next we’ll
          keep the model that generated a sample separate from this reference.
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
    ['Gu et al. · Forward and reverse KL in distillation', '2306.08543'],
    ['DeepSeek · DeepSeek-R1', '2501.12948'],
  ],
);
