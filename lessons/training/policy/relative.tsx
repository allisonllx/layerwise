import { Equation } from '../../../components/equation';
import type { Question } from '../../../components/prediction';
import { useState } from 'react';
import { Lab, Range, Choice, Result, Bars, lesson, fmt } from '../../modern/ui';
import { critic, sample, clipped, group, logit, sigmoid } from './model';
function Critic() {
  const [value, predict] = useState(0.25),
    [ans, choose] = useState('4'),
    [rate, set] = useState(0.5);
  const s = sample(0, ans === '4', value),
    v = critic(value, s.reward, rate);
  return (
    <Lab>
      <Choice
        label="Saved reply to 2 + 2 ="
        options={['4', '5']}
        value={ans}
        onChange={choose}
      />
      <Range
        label="Critic prediction V"
        min={0}
        max={1}
        step={0.05}
        value={value}
        onChange={predict}
      />
      <Range
        label="Critic step size"
        min={0}
        max={1}
        step={0.1}
        value={rate}
        onChange={set}
      />
      <div className="rl-fork">
        <b>
          Reward {s.reward} − V {value} = advantage A ≈ {fmt(v.advantage)}
        </b>
        <div>
          <b>Critic</b>
          <p>½ × A² = {fmt(v.loss)}</p>Slope on V<br />
          {value} − {s.reward} = {fmt(v.grad)}
        </div>
        <div>
          <b>Actor</b>
          <p>−A ln(0.5) = {fmt(s.loss)}</p>Slope on score
          <br />
          {fmt(v.advantage)} × (0.5 − {Number(ans === '4')})<br />≈{' '}
          {fmt(s.grad)}
        </div>
      </div>
      <p className="sys-caption">
        The critic subtracts reward from V. The actor multiplies A by the chance
        of 4 minus 1 for a saved 4, or minus 0 for a saved 5.
      </p>
      <Result>
        Critic · V = {value} − {rate} × ({fmt(v.grad)}) ≈{' '}
        <strong>{fmt(v.next)}</strong>
        <br />
        Actor · new score ≈ 0 − ({fmt(s.grad)}) ≈ {fmt(s.next)}. P(4) moves from
        0.5 to <strong>{fmt(s.after)}</strong>
      </Result>
    </Lab>
  );
}
function ActorStep({ z, slope }: { z: number; slope: number }) {
  return (
    <p>
      The slider sets the probability of 4. The actor learns its log odds z.
      Divide the chance of 4 by the chance of 5 and take the natural log.
      <Equation>{String.raw`z=\ln\frac{${fmt(sigmoid(z))}}{${fmt(1 - sigmoid(z))}}\approx ${Number(z.toFixed(5))}`}</Equation>
      With a step size of 1, subtract the loss slope once. Convert the new score
      back to a probability with the sigmoid function.
      <Equation>{String.raw`z'=${Number(z.toFixed(5))}-(${Number(slope.toFixed(5))})\approx ${Number((z - slope).toFixed(5))}`}</Equation>
      <Equation>{String.raw`P'(4)=\frac{1}{1+e^{-z'}}\approx ${Number(sigmoid(z - slope).toFixed(5))}`}</Equation>
    </p>
  );
}
function Clip() {
  const [ans, pick] = useState('4'),
    [p, move] = useState(0.55),
    [eps, adjust] = useState(0.2);
  const four = ans === '4',
    a = four ? 0.5 : -0.5,
    z = logit(p),
    c = clipped(z, 0.5, four, a, eps);
  const x = (ratio: number) => 20 + ratio * 150;
  const y = (obj: number) => 80 - obj * 65;
  const live = (r: number) => Math.min(r * a, (four ? 1 + eps : 1 - eps) * a);
  return (
    <Lab>
      <Choice
        label="Saved reply"
        options={['4', '5']}
        value={ans}
        onChange={pick}
      />
      <Range
        label="Current P(4)"
        min={0.05}
        max={0.95}
        step={0.05}
        value={p}
        onChange={move}
      />
      <Range
        label="Clip width ε"
        min={0.1}
        max={0.4}
        step={0.1}
        value={eps}
        onChange={adjust}
      />
      <p>
        Advantage = {Number(four)} − 0.5 = {a}. The saved {ans} now has{' '}
        {fmt(c.like)} probability. Its ratio to the old probability is{' '}
        {fmt(c.like)} ÷ 0.5 = <b>{fmt(c.ratio)}</b>.
      </p>
      <p className="sys-caption">
        Multiply the ratio by the advantage to get credit. Keep the smaller of
        this and the credit after limiting the ratio to {fmt(1 - eps)}–
        {fmt(1 + eps)}.
        {four
          ? ' A positive advantage caps the benefit of making 4 more likely.'
          : ' Multiplying by a negative advantage reverses the comparison. The cap applies when 5 gets rarer.'}
      </p>
      <svg
        className="rl-chart"
        viewBox="0 0 340 196"
        aria-label={
          'Actor objective at ratio ' +
          fmt(c.ratio) +
          ' is ' +
          fmt(-c.loss) +
          (c.flat ? ', on the plateau' : ', on the slope')
        }
      >
        <rect
          x={x(1 - eps)}
          y="6"
          width={eps * 300}
          height="148"
          fill="var(--sand)"
        />
        <path
          d="M20 80H320M170 6V154"
          stroke="var(--muted)"
          strokeDasharray="3 4"
        />
        <path
          d={'M20 80L320 ' + y(2 * a)}
          fill="none"
          stroke="var(--muted)"
          strokeDasharray="4 3"
          strokeWidth="2"
        />
        <text x="22" y={four ? 128 : 32}>
          Objective ↑
        </text>
        <polyline
          points={[0, 1 - eps, 1 + eps, 2]
            .map((r) => x(r) + ',' + y(live(r)))
            .join(' ')}
          stroke="var(--teal)"
          strokeWidth="4"
          fill="none"
        />
        <circle
          cx={x(c.ratio)}
          cy={y(-c.loss)}
          r="6"
          fill="var(--accent)"
          stroke="var(--paper)"
        />
        {[0, 1, 2].map((r) => (
          <text key={r} x={x(r)} y="177" textAnchor="middle">
            {r === 1 ? 'ratio 1' : r}
          </text>
        ))}
      </svg>
      <Result>
        Raw · {fmt(c.ratio)} × ({a}) = {fmt(c.raw)}
        <br />
        Clipped · {fmt(c.capped)} × ({a}) = {fmt(c.bound)}
        <br />
        Keep the lower objective · <strong>{fmt(-c.loss)}</strong>
        <br />
        {c.flat ? 'On the plateau' : 'On the slope'} · loss slope on z{' '}
        {Number(c.grad.toFixed(5))}
        <br />
        One step takes P(4) to {fmt(sigmoid(z - c.grad))}.
      </Result>
      <details className="sys-investigate">
        <summary>From the ratio curve to the next probability</summary>
        <p>
          The graph measures credit against the ratio. To update the model,
          first find how fast that ratio changes with the actor’s score z. For p
          = P(4) the sigmoid slope is p(1 − p).{' '}
          {four
            ? 'The saved reply is 4, so its probability rises with z.'
            : 'The saved reply is 5. Its probability is 1 − p, so flip the sign.'}
          Divide by the old probability of 0.5.
        </p>
        <Equation>{String.raw`\frac{dr}{dz}=${four ? '' : '-'}\frac{${p}\times ${fmt(1 - p)}}{0.5}\approx ${Number((((four ? 1 : -1) * p * (1 - p)) / 0.5).toFixed(5))}`}</Equation>
        {c.flat ? (
          <p>
            The chosen objective is flat. Moving the ratio slightly buys no
            credit here, so this sample’s loss slope is zero.
          </p>
        ) : (
          <p>
            We minimise negative credit. Multiply the ratio slope by minus the
            advantage.
            <Equation>{String.raw`\frac{dL}{dz}=-(${a})\frac{dr}{dz}\approx ${Number(c.grad.toFixed(5))}`}</Equation>
          </p>
        )}
        <ActorStep z={z} slope={c.grad} />
      </details>
    </Lab>
  );
}
function Group() {
  const [count, set] = useState(1),
    [mode, choose] = useState('Standardise'),
    [p, move] = useState(0.5),
    [beta, adjust] = useState(0);
  const z = logit(p),
    g = group(
      z,
      [0, 1, 2, 3].map((i) => i < count),
      mode === 'Standardise',
      beta,
    );
  return (
    <Lab>
      <Range
        label="Correct replies out of four"
        min={0}
        max={4}
        value={count}
        onChange={set}
      />
      <Choice
        label="Group baseline"
        options={['Standardise', 'Centre only']}
        value={mode}
        onChange={choose}
      />
      <p>
        Mean reward = {count} ÷ 4 = {fmt(g.avg)}. Spread (standard deviation) ={' '}
        {fmt(g.sd)}.
        {g.sd > 0 && (
          <>
            <br />
            For a 4, take 1 − {fmt(g.avg)}
            {mode === 'Standardise' ? ' and divide by ' + fmt(g.sd) : ''}. For a
            5, start from 0 instead.
          </>
        )}
      </p>
      <Bars
        names={g.entries.map(
          (e, i) =>
            String.fromCharCode(65 + i) +
            ' · ' +
            e.answer +
            ' → ' +
            Number(e.answer === 4),
        )}
        values={g.entries.map((e) => e.advantage)}
        limit={1.75}
        symmetric
      />
      <p className="sys-caption">
        Keep the four replies fixed. Each advantage now enters the same clipped
        calculation. Changing P(4) changes the ratios, while β sets a separate
        penalty for moving away from a frozen reference.
      </p>
      <div className="ml-pair">
        <Range
          label="Current P(4)"
          min={0.1}
          max={0.9}
          step={0.05}
          value={p}
          onChange={move}
        />
        <Range
          label="Reference weight β"
          min={0}
          max={1}
          step={0.1}
          value={beta}
          onChange={adjust}
        />
      </div>
      <Result>
        {p === 0.5 && g.sd > 0 && (
          <p>
            The advantages cancel at equal odds. The loss is zero, but it still
            has a slope because changing P(4) moves the two answers in opposite
            directions.
          </p>
        )}
        {!g.sd && (
          <>
            All rewards agree. No group signal. Set each advantage to zero to
            avoid dividing by zero.
            <br />
          </>
        )}
        Policy loss {fmt(g.policy)} + {beta} × {fmt(g.penalty)} penalty
        <br />
        Slope on z · {fmt(g.pg)} + ({fmt(g.reg)}) ≈ {fmt(g.grad)}
        <br />
        P(4) after one step · <strong>{fmt(sigmoid(z - g.grad))}</strong>
      </Result>
      <details className="sys-investigate">
        <summary>Inspect each reply</summary>
        <div className="rl-samples">
          <b>Token</b>
          <b>Ratio</b>
          <b>Loss¹</b>
          <b>Penalty</b>
          {g.entries.map((e, i) => (
            <div key={i}>
              <span>{e.answer}</span>
              <span>{fmt(e.ratio)}</span>
              <span>{fmt(e.loss)}</span>
              <span>{fmt(e.k)}</span>
            </div>
          ))}
        </div>
        <p>
          ¹ Negative clipped objective, before the reference penalty. Average
          each column over all four samples.
        </p>
        <p>
          For each reply, use the same clipped loss slope as before. For the
          reference term let t be reference probability divided by current
          probability. The slope of the penalty on z is (1 − t) times the slope
          of log probability, which is 1 − P(4) for 4 and −P(4) for 5.
        </p>
        <div className="rl-samples">
          <b>Token</b>
          <b>Loss slope</b>
          <b>Penalty slope</b>
          <b>With β</b>
          {g.entries.map((entry, i) => (
            <div key={i}>
              <span>{entry.answer}</span>
              <span>{fmt(entry.grad)}</span>
              <span>{fmt(entry.kg)}</span>
              <span>{fmt(entry.grad + beta * entry.kg)}</span>
            </div>
          ))}
        </div>
        <p>Average the last column to get the combined slope, {fmt(g.grad)}.</p>
        <ActorStep z={z} slope={g.grad} />
      </details>
    </Lab>
  );
}
export const transfer: Question = [
  'A checker gives all four replies the same failing score. With no reference penalty, what does this group teach the actor?',
  ['Discourage all four', 'No update from this group'],
  1,
  'Each reward equals the mean, so all advantages vanish. The same thing happens when all four succeed. A critic with a higher prediction could have treated those failures as disappointing.',
];

export default lesson(
  [
    {
      id: 'critic',
      label: 'Actor and critic',
      title: (
        <>
          Who predicts <em>the baseline?</em>
        </>
      ),
      intro:
        'A critic predicts the reward before the reply arrives. The actor chooses a token. Give both the same outcome from “2 + 2 =”. A correct 4 earns 1 and a wrong 5 earns 0. Subtract the critic’s original estimate V from the reward. The critic tries to shrink this error. For the actor, the same difference is the advantage A. Its sign says whether to encourage the reply.',
      tryThis:
        'Increase the critic step size. Does it change the actor’s update? Then switch to 5 and check which prediction falls.',
      Lab: Critic,
      caption:
        'The critic pays half the squared error. The actor multiplies negative log probability by A. Its score for 4 starts at zero, so both replies have probability 0.5. Each gradient concerns just one model.',
      takeaway:
        'We can train a baseline with the replies we already collected. Can we reuse those replies to update the actor again, after the odds have changed?',
      explain: 'Where is the return in a longer reply?',
      deeper: (
        <p>
          With a single step the return is the final reward. The value loss is
          half the squared difference between V and that target. In longer
          episodes, a temporal difference uses reward + discounted next value −
          current value, with zero next value at termination. Generalized
          advantage estimation combines these differences across future steps.
          We hold the advantage fixed when differentiating the actor loss.
        </p>
      ),
    },
    {
      id: 'clipping',
      label: 'PPO clipping',
      title: (
        <>
          When should we <em>stop pushing?</em>
        </>
      ),
      intro:
        'A saved reply was useful once. If we keep training on it, how much extra credit should it earn? In Proximal Policy Optimisation (PPO) compare its probability now to its probability when sampled. Start both replies at 0.5 and freeze the old odds. A ratio of 1 means no change. With clip width 0.2, a good answer stops gaining credit above 1.2 times the old chance. What about a bad answer?',
      tryThis:
        'Move P(4) above 0.6. Switch the saved answer to 5. Why does the flat part move to the other side? Then try P(4) = 0.2.',
      Lab: Clip,
      caption:
        'Higher is better. The dashed line shows raw credit. The solid curve shows credit after comparison. The highlighted band spans 1 − ε to 1 + ε. At a bend we use the sloped side. The critic stays at 0.5.',
      takeaway:
        'A good reply stops earning extra credit when it is already much more likely. A bad reply stops earning credit for getting rarer. Clipping limits the credit for this reply. Other replies can still move its probability. Can we estimate advantages without another model?',
      explain: 'Why take the smaller value?',
      deeper: (
        <p>
          Call the probability ratio r, its clipped version c and the advantage
          A. We train by minimising the negative of the lower objective.
          <Equation>{String.raw`L=-\min(rA,cA)`}</Equation>
          For negative A, multiplying reverses the ordering. The plateau is then
          below the lower ratio threshold. We choose the sloped derivative
          exactly at the bend. Clipping does not constrain the final
          probabilities. Other replies and shared weights can still move them.
          The old policy is a sampling snapshot. A frozen reference used for KL
          can be much older.
        </p>
      ),
    },
    {
      id: 'group',
      label: 'GRPO',
      title: (
        <>
          Can replies <em>grade each other?</em>
        </>
      ),
      intro:
        'Ask “2 + 2” four times. If only one reply gets a point, it did far better than its peers. If all four succeed, which should get extra credit? Group Relative Policy Optimization (GRPO) uses the group mean in place of the critic. Subtract the mean from each reward. Standardising also divides by their typical spread, the standard deviation.',
      tryThis:
        'Try one correct reply, then two, then four. With four correct, set P(4) to 0.7 and increase β. What can still move the policy?',
      Lab: Group,
      caption:
        'Each row shows a reply ID, its token → reward, then its advantage. The old and reference models both give 4 a probability of 0.5. We reuse the PPO clip width of 0.2.',
      takeaway:
        'When all scores match, there is no contrast to learn from. A separate reference penalty can still move the policy. Even a strong contrast is only as useful as the reward behind it.',
      explain: 'How do these numbers relate to DeepSeekMath?',
      deeper: (
        <>
          <p>
            Use the same clipped loss per reply with group advantages. Add β
            times the sampled penalty t − ln(t) − 1, where t = reference
            probability / current probability for that reply. Then average.
            Gradients treat the saved tokens, advantages, old and reference
            policies as constants. Under current-policy draws this term
            estimates policy-first KL. A reused batch from the old policy may
            give a different expectation. Differentiating with the samples held
            fixed need not give the exact KL gradient.
          </p>
          <p>
            Call the four rewards R and their mean μ. We use population spread.
            Some implementations use a different divisor. If all four tie, we
            set the advantages to zero.
            <Equation>{String.raw`s=\sqrt{\tfrac14\sum_{i=1}^4 (R_i-\mu)^2}`}</Equation>{' '}
            Centre only isolates the removal of this division studied in Dr.
            GRPO. All replies have length one, so this experiment cannot show
            its length correction.
          </p>
        </>
      ),
    },
  ],
  <p>
    In PPO-based alignment, a learned value function can estimate returns.
    DeepSeekMath’s GRPO removes that critic and spends work sampling replies
    instead. DAPO explores resampling prompts when all answers have the same
    accuracy. Such filtering changes which prompts train the model and increases
    generation work.
  </p>,
  [
    ['Schulman et al. · Generalized advantage estimation', '1506.02438'],
    ['Schulman et al. · PPO, equation 7', '1707.06347'],
    ['DeepSeekMath · GRPO, section 4', '2402.03300'],
    ['Understanding R1-Zero-like training · Dr. GRPO', '2503.20783'],
    ['DAPO · Dynamic sampling', '2503.14476'],
  ],
);
