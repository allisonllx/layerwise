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
          Reward {s.reward} − V {value} = advantage {fmt(v.advantage)}
        </b>
        <div>
          <b>Critic</b>
          <p>½ × A² = {fmt(v.loss)}</p>Gradient {fmt(v.grad)}
        </div>
        <div>
          <b>Actor</b>
          <p>−A ln(0.5) = {fmt(s.loss)}</p>Gradient {fmt(s.grad)}
        </div>
      </div>
      <Result>
        V moves to <strong>{fmt(v.next)}</strong> · P(4) moves from 0.5 to{' '}
        <strong>{fmt(s.after)}</strong>
      </Result>
    </Lab>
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
        A = {a} · ratio = {fmt(c.like)} ÷ 0.5 = <b>{fmt(c.ratio)}</b>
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
        Objective = min({fmt(c.raw)}, {fmt(c.bound)}) ={' '}
        <strong>{fmt(-c.loss)}</strong>
        <br />
        {c.flat ? 'On the plateau' : 'On the slope'} · loss gradient{' '}
        {fmt(c.grad)}
        <br />
        One step takes P(4) to {fmt(sigmoid(z - c.grad))}.
      </Result>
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
        Mean reward {fmt(g.avg)} · standard deviation {fmt(g.sd)}
      </p>
      <Bars
        names={g.entries.map((e) => 'Reply ' + e.answer)}
        values={g.entries.map((e) => e.advantage)}
        limit={1.75}
        symmetric
      />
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
            All rewards agree. No group signal.
            <br />
          </>
        )}
        Policy loss {fmt(g.policy)} + {beta} × {fmt(g.penalty)} penalty
        <br />
        Gradient {fmt(g.pg)} + ({fmt(g.reg)}) = {fmt(g.grad)}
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
      </details>
    </Lab>
  );
}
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
        'A critic predicts the reward before the reply arrives. The actor chooses a token. Give both the same outcome from “2 + 2 =”. A correct 4 earns 1 and a wrong 5 earns 0. The critic learns to predict that number. The actor uses the surprise to decide how to change the odds.',
      tryThis:
        'Increase the critic step size. Does it change the actor’s update? Then switch to 5 and check which prediction falls.',
      Lab: Critic,
      caption:
        'One terminal step with separate parameters. The actor starts at equal odds and takes a unit step in its logit. Both use the original V.',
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
          When is a reply <em>too familiar?</em>
        </>
      ),
      intro:
        'The old policy gave each answer probability 0.5. Change only the current policy and score the saved reply again. Divide its new probability by its old one. Proximal Policy Optimization (PPO) multiplies this ratio by advantage A twice, once as is and once with the ratio clipped. Keep the smaller product. The loss is its negative.',
      tryThis:
        'Move P(4) above 0.6. Switch the saved answer to 5. Why does the flat part move to the other side? Then try P(4) = 0.2.',
      Lab: Clip,
      caption:
        'Higher is better. Green traces the clipped objective. The dashed line extends the raw objective. Gold spans 1 ± ε. The critic gave V = 0.5.',
      takeaway:
        'A good reply stops earning extra credit when it is already much more likely. A bad reply stops earning credit for getting rarer. Clipping leaves the corrective slope in the other direction.',
      explain: 'Why take the smaller value?',
      deeper: (
        <p>
          Maximise min(rA, clamp(r, 1 − ε, 1 + ε)A). For negative A, multiplying
          reverses the ordering. The plateau is then below the lower ratio
          threshold. We minimise the negative of this objective and choose the
          sloped derivative exactly at the bend. Clipping does not constrain the
          final probabilities. Other replies and shared weights can still move
          them. The old policy is a sampling snapshot. A frozen reference used
          for KL can be much older.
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
        'Instead of training a critic, sample several answers to the same prompt. Group Relative Policy Optimization (GRPO) compares each reward with the group average. The bars show each advantage after subtracting that average and, by default, dividing by the group’s standard deviation.',
      tryThis:
        'Try one correct reply, then two, then four. With four correct, set P(4) to 0.7 and increase β. What can still move the policy?',
      Lab: Group,
      caption:
        'Four saved one-token replies. Old and reference P(4) stay at 0.5. Clip width 0.2. A tied group gets zero advantages.',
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
            policies as constants. This sample penalty estimates forward KL
            under current-policy draws. A reused batch can differ from exact KL.
          </p>
          <p>
            Here the standard deviation divides by group size before taking the
            square root. Implementations vary. Centre only isolates the removal
            of this division studied in Dr. GRPO. All replies have length one,
            so this experiment cannot show its length correction.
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
