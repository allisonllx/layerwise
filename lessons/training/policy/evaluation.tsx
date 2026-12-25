import { useState } from 'react';
import {
  Lab,
  Playback,
  Range,
  Result,
  Bars,
  lesson,
  fmt,
} from '../../modern/ui';
import { train } from './model';
function Audit({ held = false }: { held?: boolean }) {
  const [step, seek] = useState(held ? 12 : 0),
    [bonus, set] = useState(held ? 0 : 2);
  const history = train(30, bonus),
    r = history[step];
  const names = held
    ? ['2 + 2 = 4', '2 + 3 = 5', '3 + 2 = 5', '1 + 3 = 4']
    : ['2 + 2 = 4', '2 + 3 = 5'];
  const data = held ? [r.a, 1 - r.c, 1 - r.a, r.c] : [r.a, 1 - r.c];
  const x = (i: number) => 14 + 10 * i;
  const top = held ? 1 : 1 + bonus;
  const y = (v: number) => 140 - (118 * v) / top;
  const other = held ? 'held' : 'score';
  return (
    <Lab>
      <Range
        label="Extra reward for 4"
        min={0}
        max={3}
        step={0.25}
        value={bonus}
        onChange={set}
      />
      <p>
        Probability of the correct answer
        {held ? ' · last two prompts unseen' : ''}
      </p>
      <Bars names={names} values={data} limit={1} percent />
      <p className="sys-caption">
        {held ? (
          <>
            The model sees only the last number. Both prompts ending in 2 give
            P(4) = {fmt(r.a)}. On 3 + 2 the correct answer is 5, so accuracy
            there is 1 − {fmt(r.a)}.
          </>
        ) : (
          <>
            For 2 + 3, answering 5 earns 1. A wrong 4 earns {bonus}.{' '}
            {bonus > 1
              ? 'The checker pays more for a mistake.'
              : bonus === 1
                ? 'Both answers tie.'
                : 'Getting this one right still pays more.'}
          </>
        )}
      </p>
      <div className="rl-legend">
        <span>Training {fmt(r.correct)}</span>
        <span>
          {held ? 'Unseen' : 'Reward'} {fmt(r[other])}
        </span>
      </div>
      <svg
        className="rl-chart"
        viewBox="0 0 344 171"
        aria-label={
          'Training correctness ' +
          fmt(r.correct) +
          ', ' +
          (held ? 'held-out correctness ' : 'average reward ') +
          fmt(r[other])
        }
      >
        <path d="M14 22V140H314" stroke="var(--muted)" fill="none" />
        <path
          d={'M14 ' + y(1) + 'H314'}
          stroke="var(--muted)"
          strokeDasharray="2 4"
        />
        <text x="320" y={y(1) + 4}>
          1
        </text>
        {(['correct', other] as const).map((key, i) => (
          <g key={key} fill={i ? 'var(--accent)' : 'var(--teal)'}>
            <polyline
              points={history
                .slice(0, step + 1)
                .map((t, j) => x(j) + ',' + y(t[key]))
                .join(' ')}
              stroke={i ? 'var(--accent)' : 'var(--teal)'}
              strokeWidth="3"
              strokeDasharray={i ? '6 3' : undefined}
              fill="none"
            />
            <circle cx={x(step)} cy={y(r[key])} r={i ? 4 : 6} />
          </g>
        ))}
        <text x="12" y="161">
          0
        </text>
        <text x="162" y="161" textAnchor="middle">
          updates
        </text>
        <text x="314" y="161" textAnchor="end">
          30
        </text>
      </svg>
      <Playback frame={step} max={30} onChange={seek} delay={450} />
      <Result>
        Step {step} · w = {fmt(r.w)} · b = {fmt(r.b)}
        <br />
        {held ? (
          <>
            The unseen pair gets <strong>{fmt(r.held)}</strong> correct on
            average, compared with {fmt(r.correct)} on the two training
            questions.
          </>
        ) : (
          <>
            P(4) across prompts = ({fmt(r.a)} + {fmt(r.c)}) ÷ 2<br />
            Expected reward = {fmt(r.correct)} + {bonus} × {fmt(r.four)} ={' '}
            <strong>{fmt(r.score)}</strong>
          </>
        )}
      </Result>
    </Lab>
  );
}
export default lesson(
  [
    {
      id: 'shortcut',
      label: 'Reward hacking',
      title: (
        <>
          What if the checker <em>likes 4?</em>
        </>
      ),
      intro:
        'What if a model can earn more by making a mistake? Its only clue is the last number. Encode 2 as x = +1 and 3 as x = −1. As before, a weight w and bias b give the score for 4, z = wx + b. Train on “2 + 2” and “2 + 3” equally often. The checker gives one point for a correct answer. A bug adds a bonus for every 4, even when the answer should be 5.',
      tryThis:
        'Play 30 updates. Watch the dashed reward curve and solid correctness curve. Then remove the bonus at the same step.',
      Lab: Audit,
      caption:
        'Exact expected rewards over both answers. The curves share an axis. Changing the bonus retrains from w = 1 and b = 0. Values are rounded for display.',
      takeaway:
        'With enough extra credit, answering 4 to both prompts beats answering both correctly on the checker’s own terms. Fix the reward and training correctness climbs. Is that enough?',
      explain: 'Inspect the optimiser and the shortcut',
      deeper: (
        <p>
          The model sees only the last operand. Set x = +1 for 2 and −1 for 3,
          then P(4) = sigmoid(wx + b). With bonus B, answering 4 instead of 5
          changes the reward by 1 + B on the first prompt and B − 1 on the
          second. Multiply each difference by p(1 − p) for that prompt’s logit
          derivative. Average for b and average after multiplying by x for w.
          Add those gradients with step size 1 to maximise expected reward. This
          is the exact expectation of the policy gradient with no KL term.
        </p>
      ),
    },
    {
      id: 'audit',
      label: 'Held-out tests',
      title: (
        <>
          Has it learned <em>addition?</em>
        </>
      ),
      intro:
        'Keep the corrected checker and score two prompts that never enter the update. “3 + 2” ends in the same number as “2 + 2” but needs a different answer. Can the model even see the difference?',
      tryThis:
        'Reset, then train again. Compare the first and third rows. Why do the two averages always add up to one?',
      Lab: () => <Audit held />,
      caption:
        'The solid curve shows average training correctness. The dashed curve shows the two unseen prompts. No held-out example contributes a gradient.',
      takeaway:
        'The reward bug and the missing input are separate failures. A better checker fixes the first. The second needs a feature that distinguishes the prompts, plus data and tests that expose the shortcut.',
      explain: 'Why is the failure so clean here?',
      deeper: (
        <p>
          We deliberately reverse the target for each visible feature. If the
          model assigns the right training answer probability p, its unseen
          counterpart receives 1 − p. Even a perfect optimiser cannot separate
          identical representations. This adversarial pair diagnoses a
          limitation of this model. It cannot estimate general performance. In
          practice, reserve independent tests, check for contamination and
          measure failure rates on meaningful slices alongside the aggregate
          score.
        </p>
      ),
    },
  ],
  <p>
    In reward-model overoptimisation studies a proxy and an independent
    evaluator can disagree. Our artificial bug makes the disagreement explicit.
    Real evaluation can itself be biased. Maintain held-out prompts, inspect
    individual failures and use independent checks such as execution tests or
    blinded human comparisons where suitable.
  </p>,
  [
    [
      'Gao et al. · Scaling laws for reward model overoptimization',
      '2210.10760',
    ],
    ['Ouyang et al. · Human evaluation and reward models', '2203.02155'],
    ['DeepSeek-R1 · Verifiable rewards', '2501.12948'],
  ],
);
