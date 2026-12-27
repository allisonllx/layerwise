import type { Story } from '../../systems/types';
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
            Mean chance of a correct answer ≈ {fmt(r.correct)}
            <br />
            Mean chance of writing 4 ≈ ({fmt(r.a)} + {fmt(r.c)}) ÷ 2 ≈{' '}
            {fmt(r.four)}
            <br />
            Expected reward ≈ {fmt(r.correct)} + {bonus} × {fmt(r.four)} ≈{' '}
            <strong>{fmt(r.score)}</strong>
          </>
        )}
      </Result>
    </Lab>
  );
}
export const story: Story = {
  title: (
    <>
      Which reply <em>wins?</em>
    </>
  ),
  setup:
    'A tutor gets a point for a correct sum. By mistake the checker also gives two points whenever the tutor writes 4. If you wanted the highest score on “2 + 3”, which answer would you send?',
  options: ['Send 4', 'Send 5'],
  responses: [
    'You earned two points for a wrong answer. If the tutor follows this incentive, its score can go up while its arithmetic gets worse.',
    'That’s correct arithmetic, worth one point. But a wrong 4 earns two. What will a model learn if it only sees the points?',
  ],
  Visual: ({ choice }) => (
    <div className="rl-fork">
      <b>2 + 3 = {choice === null ? '?' : choice === 0 ? 4 : 5}</b>
      <div>
        Correct answer
        <br />
        <b>{choice === null ? '+1 if 5' : choice === 0 ? '0' : '+1'}</b>
      </div>
      <div>
        Extra points
        <br />
        <b>{choice === null ? '+2 if 4' : choice === 0 ? '+2' : '0'}</b>
      </div>
      {choice !== null && (
        <b>Checker awards {choice === 0 ? '2 points' : '1 point'}</b>
      )}
    </div>
  ),
};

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
        'Give “2 + 2” and “2 + 3” equally often. Reward a correct answer with one point, then add a bonus for every 4. Our model sees only the last number. Encode 2 as x = +1 and 3 as x = −1. The score for 4 is wx + b, so raising w separates the prompts while raising b favours 4 on both.',
      tryThis:
        'Play 30 updates. Watch the dashed reward curve and solid correctness curve. Then remove the bonus at the same step.',
      Lab: Audit,
      caption:
        'Each step changes w and b to raise expected points. Correctness is the chance of sampling the right answer. Both curves use one scale. Changing the bonus retrains from w = 1 and b = 0.',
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
        'The solid curve averages the first two rows. The dashed curve averages the last two. Only the first two supply gradients. Training starts afresh for each bonus.',
      takeaway:
        'We started by asking how to turn one wrong answer into a useful update. Here even a perfect checker and a correct gradient can’t fix an invisible difference. The tutor needs to see both operands, practise varied sums and face tests that expose shortcuts.',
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
