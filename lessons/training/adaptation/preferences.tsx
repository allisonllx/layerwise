import { Equation } from '../../../components/equation';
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

function Roles() {
  const [answer, choose] = useState('4'),
    [path, pick] = useState('Train a scorer');
  const win = answer === '4' ? 1 : -1;
  const scorer = path === 'Train a scorer';
  const pair = score(win, 0, scorer ? 1 : 0),
    writer = direct(win, 0, 0, 1);
  const p = scorer ? 0.5 : writer.after;
  return (
    <Lab>
      <p>
        <b>Prompt</b>　2 + 2 =
      </p>
      <Choice
        label="Which completion does the tutor choose?"
        options={['4', '5']}
        value={answer}
        onChange={choose}
      />
      <div className="ad-path">
        <b>One saved comparison</b>
        <div>Chosen · {answer}</div>
        <div>Rejected · {answer === '4' ? '5' : '4'}</div>
      </div>
      <Choice
        label="Where should that example go?"
        options={['Train a scorer', 'Train the writer']}
        value={path}
        onChange={pick}
      />
      <div className="ad-update">
        <b>After one step</b>
        <b>Before</b>
        <b>After</b>
        <b>Score for 4</b>
        <span>0</span>
        <span data-ignore={!scorer}>{fmt(pair.four)}</span>
        <b>Score for 5</b>
        <span>0</span>
        <span data-ignore={!scorer}>{fmt(pair.five)}</span>
        <b>Writer · P(4)</b>
        <span>50%</span>
        <span data-ignore={scorer}>{fmt(100 * p)}%</span>
        <b>Reference · P(4)</b>
        <span>50%</span>
        <span>50%</span>
      </div>
      <Result>
        {scorer
          ? 'The scorer now ranks ' +
            answer +
            ' higher. The writer still gives both answers equal odds.'
          : 'The writer now favours ' +
            answer +
            '. It compared its chances to a frozen copy. The scorer sat this one out.'}{' '}
        {answer === '5' && 'The tutor’s mistake is part of the data.'}
      </Result>
    </Lab>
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
      <p className="sys-caption">
        The chosen score’s gradient is its predicted preference minus 1, here{' '}
        {fmt(r.confidence)} − 1 ≈ {fmt(r.confidence - 1)}. The other has the
        opposite sign. Subtract half each gradient.
      </p>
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
        Gap ≈ {fmt(win === 1 ? r.four : r.five)} − (
        {fmt(win === 1 ? r.five : r.four)}) ≈ {fmt(r.margin)}
        <br />
        Predicted preference for {answer} ·{' '}
        <strong>{(100 * r.confidence).toFixed(1)}%</strong>
        <br />
        Pair loss ≈ −ln({fmt(r.confidence)}) ≈ {fmt(r.loss)} · writer unchanged
      </Result>
      <Playback frame={step} max={6} onChange={seek} />
    </Lab>
  );
}

function precise(n: number) {
  return n !== 0 && Math.abs(n) < 0.001 ? n.toExponential(2) : fmt(n);
}

function Direct() {
  const [answer, choose] = useState('4'),
    [z, set] = useState(0),
    [ref, anchor] = useState(0),
    [beta, scale] = useState(1);
  const r = direct(answer === '4' ? 1 : -1, z, ref, beta);
  const smallStep = Math.abs(r.next - z) < 0.001;
  const digits = Math.abs(r.p - r.after) < 0.0001 ? 6 : 2;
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
      <p className="sys-caption">
        Take the natural log of each division. A positive result means the
        writer now favours that reply more than the reference did. Subtract the
        rejected reply’s result from the chosen one and scale by β. This gives
        the new gap, or margin.
      </p>
      <p>
        Margin = {beta} × ({fmt(answer === '4' ? r.ratio4 : r.ratio5)} − (
        {fmt(answer === '4' ? r.ratio5 : r.ratio4)})) ≈ {fmt(r.margin)}
        <br />
        As with the scorer, apply sigmoid to the margin. This pair gets{' '}
        {(100 * r.confidence).toFixed(digits)}% confidence.
        <br />
        Pair loss {precise(r.loss)} · gradient {precise(r.gradient)}
        <br />
        Next z = {z} − 0.5 × ({precise(r.gradient)}) ≈{' '}
        <strong>{smallStep ? r.next.toFixed(7) : fmt(r.next)}</strong>
        {smallStep && (
          <>
            <br />
            The policy already favours the chosen answer much more than the
            reference does. The slope is small but still points toward that
            answer.
          </>
        )}
      </p>
      <Result>
        Policy chance of writing 4<br />
        <strong>
          {(100 * r.p).toFixed(digits)}% → {(100 * r.after).toFixed(digits)}%
        </strong>{' '}
        after one step
      </Result>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'comparison',
      label: 'Two learning paths',
      title: (
        <>
          Who learns from <em>one choice?</em>
        </>
      ),
      intro:
        'Suppose two drafts come back and a tutor circles the better one. There’s no grade, just a choice. Could we use that mark to teach a judge to rank future drafts? Or could the writer itself learn? Keep the replies as short as possible, 4 or 5, so we can follow either update.',
      tryThis:
        'Choose 4, then send the same comparison down both paths. Which numbers stay fixed? Try a mistaken vote for 5.',
      Lab: Roles,
      caption:
        'Both runs start from a tie. The reference is a frozen copy of the original writer. Green marks the quantities being trained. Both use a step size of 0.5. The next two chapters reconstruct these updates.',
      takeaway:
        'A reward model gives a reply a score. A policy gives a reply a probability. A reference records how the writer behaved before training. Start with the scorer and leave the other two alone.',
      explain: 'Why keep a fixed reference?',
      deeper: (
        <p>
          Imagine a writer that already prefers 4. A copy saved before the
          update lets us ask how much that preference has changed. When learning
          a scorer alone we never need the copy. Here it stays visible so you
          can track each role.
        </p>
      ),
      next: 'Fit the two scores',
    },
    {
      id: 'reward',
      label: 'Reward models',
      title: (
        <>
          What can a <em>comparison</em> teach?
        </>
      ),
      intro:
        'Give each reply one adjustable score. Subtract the rejected score from the chosen score. A gap of zero predicts a coin flip. Widen the gap and the scorer becomes more confident the tutor picked that reply. Applying softmax to two scores is the same as applying a curve called sigmoid to their gap.',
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
            Call the chosen score minus the rejected score m. The Bradley–Terry
            model turns that margin into the probability of the observed choice.
            Minimise the negative log of that probability.
            <Equation>{String.raw`\sigma(m)=\frac{1}{1+e^{-m}}`}</Equation>
            <Equation>{String.raw`\frac{d}{dm}[-\ln\sigma(m)]=\sigma(m)-1`}</Equation>
            The chosen score enters m with a plus sign and the other with a
            minus. At a tie, the gradients are −0.5 and +0.5.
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
        'Keep the vote but put the scorer away. Direct preference optimisation (DPO) compares today’s writer with a frozen copy. Has the chosen reply gained more ground than the rejected one? Each gap slider sets the natural log of the chance of 4 divided by the chance of 5. These are log odds. Zero means a tie. We call the writer’s probabilities its policy.',
      tryThis:
        'Raise the policy gap to 2. Then move the reference to 2 as well. Compare gradients. Flip the label and check which way 4 moves.',
      Lab: Direct,
      caption:
        'One saved pair, two possible tokens. Only the writer changes during the update. The gradient on z is pair confidence minus 1, multiplied by β for a chosen 4 or −β for a chosen 5. Displayed numbers are rounded.',
      takeaway:
        'The same vote taught the judge to rank replies or moved the writer’s odds directly. A high pair confidence needn’t mean a high chance of writing the answer. It measures change relative to the reference. Next we’ll let the policy generate its own reply and learn from the reward it actually receives.',
      explain: 'How do the log ratios become a gradient?',
      deeper: (
        <>
          <p>
            For the same prompt, compare the policy probability of each reply y
            with its frozen reference probability. Call the chosen and rejected
            replies w and l.
            <Equation>{String.raw`u(y)=\ln\frac{\pi(y)}{\pi_{\rm ref}(y)}`}</Equation>
            <Equation>{String.raw`m=\beta[u(w)-u(l)]`}</Equation>
            Use the same negative log sigmoid loss as the scorer. For longer
            replies, sum conditional log probabilities over answer tokens.
          </p>
          <p>
            Our policy has one parameter z, the log odds of 4 over 5. When 4
            wins, m = β(z − zref). Multiply the scorer’s margin gradient by β to
            get the slope on z. Reverse the preference and both the margin and
            its derivative change sign. At equal gaps the margin is zero even if
            both models strongly favour 4.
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
