import { useState } from 'react';
import {
  Lab,
  Range,
  Choice,
  Playback,
  Result,
  lesson,
  fmt,
  Bars,
} from '../../modern/ui';
import { direct, score, sigmoid } from './model';

function Pair({
  answer,
  choose,
}: {
  answer: string;
  choose: (v: string) => void;
}) {
  return (
    <Choice
      label="2 + 2 = … · tutor’s preferred reply"
      options={['4', '5']}
      value={answer}
      onChange={choose}
    />
  );
}

function Reward() {
  const [answer, choose] = useState('4'),
    [offset, shift] = useState(0),
    [step, seek] = useState(0);
  const win = answer === '4' ? 1 : -1;
  const r = score(win, offset, step);
  return (
    <Lab>
      <Pair answer={answer} choose={choose} />
      <Range
        label="Starting score for both replies"
        min={-2}
        max={2}
        value={offset}
        onChange={shift}
        step={0.25}
      />
      <Bars
        names={['Score 4', 'Score 5']}
        values={[r.four, r.five]}
        limit={4}
        symmetric
      />
      <div className="ad-update">
        <b>Reply</b>
        <b>Gradient</b>
        <b>Next score</b>
        <b>4</b>
        <span>{fmt(r.gradient)}</span>
        <span>{fmt(r.four - 0.5 * r.gradient)}</span>
        <b>5</b>
        <span>{fmt(-r.gradient)}</span>
        <span>{fmt(r.five + 0.5 * r.gradient)}</span>
      </div>
      <Result>
        Preferred score − other score = {fmt(r.margin)}
        <br />
        Predicted preference for {answer} ·{' '}
        <strong>{(100 * r.confidence).toFixed(1)}%</strong>
        <br />
        Pair loss {fmt(r.loss)} · generator unchanged
      </Result>
      <Playback frame={step} max={6} onChange={seek} />
    </Lab>
  );
}

function Direct() {
  const [answer, choose] = useState('4'),
    [z, set] = useState(0),
    [ref, anchor] = useState(0),
    [beta, scale] = useState(1);
  const r = direct(answer === '4' ? 1 : -1, z, ref, beta);
  return (
    <Lab>
      <Pair answer={answer} choose={choose} />
      <Range
        label="Policy gap z · 4 over 5"
        min={-3}
        max={3}
        value={z}
        step={0.25}
        onChange={set}
      />
      <Range
        label="Reference gap · 4 over 5"
        min={-3}
        max={3}
        value={ref}
        step={0.25}
        onChange={anchor}
      />
      <Range
        label="Scale β"
        min={0.25}
        max={2}
        value={beta}
        step={0.25}
        onChange={scale}
      />
      <div className="ad-update">
        <b>Reply</b>
        <b>Policy / ref</b>
        <b>Log ratio</b>
        {[0, 1].map((i) => (
          <div key={i} className="ad-line">
            <b>{4 + i}</b>
            <span>
              {fmt(sigmoid(i ? -z : z))} / {fmt(sigmoid(i ? -ref : ref))}
            </span>
            <span>{fmt(i ? r.ratio5 : r.ratio4)}</span>
          </div>
        ))}
      </div>
      <p>
        Scaled margin {fmt(r.margin)} · pair loss {fmt(r.loss)}
        <br />
        Next z = {z} − 0.5 × ({fmt(r.gradient)}) ={' '}
        <strong>{fmt(r.next)}</strong>
      </p>
      <Result>
        Policy chance of writing 4<br />
        <strong>
          {(100 * r.p).toFixed(2)}% → {(100 * r.after).toFixed(2)}%
        </strong>{' '}
        after one step
      </Result>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'reward',
      label: 'Reward models',
      title: (
        <>
          What can a <em>comparison</em> teach?
        </>
      ),
      intro:
        'Our tutor sees two replies to “2 + 2 =” and picks one. Train a reward model to put the chosen reply ahead. Each reply gets a score. The sigmoid function turns the gap between scores into the predicted chance of that preference.',
      tryThis:
        'Take two steps. Raise both starting scores together. Does the predicted preference move? Now give the tutor the wrong label.',
      Lab: Reward,
      caption:
        'Two independent score parameters. Each step subtracts 0.5 times the gradient. Changing the label or starting scores replays all steps from scratch.',
      takeaway:
        'Only score differences matter in these comparisons. The scorer learns which reply the tutor picked. The model that writes replies hasn’t changed. Could we train it from the pair directly?',
      explain: 'Where do the opposite gradients come from?',
      deeper: (
        <>
          <p>
            The Bradley–Terry model predicts σ(m) = 1 / (1 + exp(−m)), where m
            is chosen score minus rejected score. Pair loss is −ln σ(m). The
            chosen score gets gradient σ(m) − 1. The rejected score gets its
            negative. At a tie, the gradients are −0.5 and +0.5.
          </p>
          <p>
            Adding a common offset cancels in the gap. A real reward network
            shares parameters across prompts and replies. One label can then
            affect many scores. Consistently incorrect labels can teach a false
            preference.
          </p>
        </>
      ),
    },
    {
      id: 'dpo',
      label: 'DPO',
      title: (
        <>
          Can the <em>writer</em> learn directly?
        </>
      ),
      intro:
        'Use the same comparison to update the generator, also called the policy. Direct preference optimization (DPO) scores each reply by how much its log probability has risen from a frozen reference. Reward the policy for improving the preferred reply more than the other.',
      tryThis:
        'Raise the policy gap to 2. Then move the reference to 2 as well. Compare gradients. Flip the label and check which way 4 moves.',
      Lab: Direct,
      caption:
        'One offline pair, two possible tokens. The reference control changes the starting scenario. Its parameters stay fixed during the update. Displayed numbers are rounded.',
      takeaway:
        'DPO can learn from saved replies without sampling new ones. Next we’ll let the policy generate its own reply and learn from the reward it actually receives.',
      explain: 'How do the log ratios become a gradient?',
      deeper: (
        <>
          <p>
            For each reply y, compute u(y) = ln π(y) − ln πref(y), with both
            probabilities conditioned on the prompt. The margin m = β[u(chosen)
            − u(rejected)] goes into the same loss −ln σ(m). For longer replies,
            sum conditional log probabilities over answer tokens.
          </p>
          <p>
            Our policy has one parameter z, the log odds of 4 over 5. When 4
            wins, m = β(z − zref). Its loss gradient on z is β(σ(m) − 1).
            Reverse the preference and both the margin and its derivative change
            sign. At equal gaps the margin is zero even if both models strongly
            favour 4.
          </p>
        </>
      ),
    },
  ],
  <p>
    InstructGPT trains a reward model on comparisons, then uses it to score
    generated replies. DPO instead uses a policy and frozen reference on the
    recorded pairs. Its derivation starts from reward maximization with a
    penalty for moving away from the reference. The direct loss needs no
    separate reward network. Neither approach can establish arithmetic
    correctness from a preference alone.
  </p>,
  [
    ['Ouyang et al. · InstructGPT, equation 1', '2203.02155'],
    [
      'Rafailov et al. · Direct Preference Optimization, equation 7',
      '2305.18290',
    ],
  ],
);
