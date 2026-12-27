/* eslint-disable nextjs/no-html-link-for-pages */
import { Equation } from '../../../components/equation';
import { useState } from 'react';
import { Choice, Playback, Range } from '../../systems/controls';
import type { Story, SystemLesson } from '../../systems/types';
import type { Question } from '../../../components/prediction';
import { Pair } from '../ui';
import { defaults, examples, fit, plan, start } from './model';
import { imagine } from './experiments';
import { Aisle, Replay, ResultLine, fixed, pct } from './view';

function Paths() {
  const [h, setH] = useState(8);
  const [risk, setRisk] = useState<'One model' | 'Three models'>('One model');
  const cfg = {
    ...defaults,
    horizon: h,
    spread: risk === 'One model' ? 0 : 0.05,
  };
  const { candidates, best } = plan(start, cfg);
  const [pick, select] = useState<number | null>(null);
  const selected = pick === null ? best : candidates[pick];
  return (
    <div className="sys-stack">
      <Pair>
        <Range
          label="Horizon"
          min={1}
          max={16}
          unit={h === 1 ? ' move' : ' moves'}
          value={h}
          onChange={setH}
        />
        <Choice
          label="Check each path with"
          options={['One model', 'Three models']}
          value={risk}
          onChange={setRisk}
        />
      </Pair>
      <Aisle
        room={cfg}
        actual={[start]}
        paths={candidates.map((c) => c.points)}
        chosen={selected?.points}
        label={`Five forecasts over ${h} ${h === 1 ? 'move' : 'moves'}. ${best?.route ?? 'No proposal'} selected by planner.`}
      />
      <div>
        <p className="sys-caption">
          After {h} × 0.50 m we reach x = {fixed(h * 0.5)} m.{' '}
          {h < 6
            ? 'The trolley starts at 3 m, beyond this forecast.'
            : 'The trolley spans x = 3 to 4 m.'}{' '}
          Pick a route to see its dashed forecast.
        </p>
        {cfg.spread > 0 && (
          <p className="sys-caption">
            Replay each route with −1, +4 and +9 cm of drift per move. Reject it
            if any replay hits. Compare the worst costs of the survivors.
          </p>
        )}
        <div className="aisle-costs">
          {candidates.map((c, i) => (
            <button
              key={c.route}
              aria-pressed={c === selected}
              onClick={() => select(i)}
            >
              {c.route}
              <br />
              {c.blocked ? 'Blocked' : c.cost.toFixed(3)}
            </button>
          ))}
        </div>
      </div>
      <div className="sys-result">
        <b>
          {best
            ? `Planner picks ${best.route} · cost ${best.cost.toFixed(3)}`
            : 'No route passes the checks'}
        </b>
        {selected && (
          <p>
            {selected.route} at 4 cm drift · {fixed(selected.nominal.gap)}{' '}
            lateral gap + 0.2 × {selected.nominal.effort.toFixed(3)} effort ={' '}
            {selected.nominal.cost.toFixed(3)}.{' '}
            {selected.nominal.blocked
              ? 'The path crosses the trolley.'
              : selected.blocked
                ? 'A stress case hits a boundary.'
                : 'Clear in the checked cases.'}
            {cfg.spread > 0 &&
              !selected.blocked &&
              ` The worst cost across the three drifts is ${selected.cost.toFixed(3)}.`}
          </p>
        )}
      </div>
      {selected && (
        <details className="sys-investigate">
          <summary>Trace the cost of {selected.route}</summary>
          <p className="sys-caption">
            Add the size of each steering command in metres. Opposite turns both
            cost effort.
          </p>
          <p className="sys-caption">
            {selected.actions.map((a) => Math.abs(a).toFixed(3)).join(' + ')} ≈{' '}
            {selected.nominal.effort.toFixed(3)} m.
          </p>
          <p className="sys-caption">
            The forecast ends at y = {fixed(selected.points[h].y)} m. The shelf
            is at y = 0, so the sideways gap is {fixed(selected.nominal.gap)} m.
          </p>
        </details>
      )}
    </div>
  );
}

function Replan() {
  const [rule, setRule] = useState<'Commit' | 'Replan'>('Commit');
  const [bias, setBias] = useState(6);
  const cfg = {
    ...defaults,
    horizon: 8,
    model: fit(examples(bias / 100)),
    feedback: rule === 'Replan',
  };
  return (
    <div className="sys-stack">
      <Pair>
        <Choice
          label="Execution"
          options={['Commit', 'Replan']}
          value={rule}
          onChange={setRule}
        />
        <Range
          label="Log offset"
          min={-8}
          max={8}
          value={bias}
          unit=" cm"
          onChange={setBias}
        />
      </Pair>
      <Replay key={rule + bias} cfg={cfg} initial={3} />
      <div>
        <ResultLine label="Commit 8" cfg={{ ...cfg, feedback: false }} />
        <ResultLine label="Replan" cfg={{ ...cfg, feedback: true }} />
      </div>
    </div>
  );
}

function Actor() {
  const [step, setStep] = useState(0);
  const [bias, setBias] = useState(0);
  const [shelf, setShelf] = useState<'Top' | 'Bottom'>('Top');
  const { choices, history } = imagine(
    bias / 100,
    shelf === 'Top' ? 0.8 : -0.8,
    step,
  );
  const s = history[step];
  return (
    <div className="sys-stack">
      <Pair>
        <Choice
          label="Shelf"
          options={['Top', 'Bottom']}
          value={shelf}
          onChange={setShelf}
        />
        <Range
          label="Log offset"
          min={-6}
          max={6}
          unit=" cm"
          value={bias}
          onChange={setBias}
        />
      </Pair>
      <div>
        <div className="aisle-row">
          <b>Route</b>
          <b>Imagined</b>
          <b>Simulator</b>
        </div>
        {choices.map((c) => (
          <div key={c.route} className="aisle-row">
            <span>{c.route}</span>
            <b>{fixed(c.imagined)}</b>
            <span>{fixed(c.realised)}</span>
          </div>
        ))}
      </div>
      <div>
        <div className="aisle-twins">
          <b>Upper {pct(s.p)}</b>
          <b>Lower {pct(1 - s.p)}</b>
        </div>
        <div className="aisle-prob">
          <span style={{ width: pct(s.p) }} />
        </div>
      </div>
      <Playback frame={step} max={20} onChange={setStep} delay={380} />
      <div className="sys-result">
        <b>Update {step} · expected reward</b>
        {step > 0 && (
          <p>
            Before training · imagined {fixed(history[0].expected)} · simulator{' '}
            {fixed(history[0].actual)}
          </p>
        )}
        <p>
          Imagined ≈ {fixed(s.p)} × ({fixed(choices[0].imagined)}) +{' '}
          {fixed(1 - s.p)} × ({fixed(choices[1].imagined)}) ≈{' '}
          <b>{fixed(s.expected)}</b>. With the same odds in the simulator,{' '}
          <b>{fixed(s.actual)}</b>. We round after adding the two products.
        </p>
        <p>
          {s.actual < history[0].actual - 1e-6
            ? 'Training now makes the simulated result worse.'
            : bias === 0
              ? 'The model predicts both rewards correctly.'
              : 'Only the imagined column drives the update.'}
        </p>
      </div>
    </div>
  );
}

export const story: Story = {
  title: (
    <>
      Is the straight route <em>clear?</em>
    </>
  ),
  setup:
    'The trolley starts 3 m down the aisle. Each move advances half a metre. The robot checks a straight route for five moves and reports no contact. What did the check establish?',
  options: ['The whole trip is clear', 'Only the first 2.50 m are clear'],
  responses: [
    'Extend the dashed forecast by one move. The sixth half-metre step reaches the trolley. A plan can pass a short check and still fail on the way to the shelf.',
    'Five moves cover 5 × 0.50 = 2.50 m. The first unchecked move reaches the trolley. How far ahead should we compare possible detours?',
  ],
  Visual: ({ choice }) => {
    const h = choice === 0 ? 6 : 5;
    const direct = plan(start, { ...defaults, horizon: h }).candidates[0];
    return (
      <div>
        <Aisle
          room={defaults}
          actual={[start]}
          chosen={direct.points}
          label={
            h === 6
              ? 'Direct forecast ends at the trolley.'
              : 'Direct forecast ends half a metre before the trolley.'
          }
        />
        <p className="sys-caption">
          Dashed forecast · {h} moves to x = {fixed(h * 0.5)} m. The shelf is at
          8 m.
        </p>
      </div>
    );
  },
};
export const transfer: Question = [
  'The robot is at x = 1 m. A barrier begins at x = 4 m. Each move advances 0.50 m. What is the shortest horizon that can include contact with the barrier?',
  ['Three moves', 'Five moves', 'Six moves'],
  2,
  'The barrier is 4 − 1 = 3 m ahead. Six half-metre moves reach its edge, which counts as contact. Seeing that edge still leaves the separate question of whether the robot has room to turn.',
];

const lesson: SystemLesson = {
  chapters: [
    {
      id: 'paths',
      label: 'Candidate paths',
      title: (
        <>
          Which route earns <em>the first move?</em>
        </>
      ),
      intro: (
        <>
          Put the trolley back between 3 and 4 m. Our{' '}
          <a href="/robotics/world-models#dynamics">fitted model</a> rolls each
          command sequence forward. Reject any path that touches a boundary. Of
          the rest, choose the smallest sideways gap to the shelf plus a charge
          for steering. The horizon sets how many moves we can see.
        </>
      ),
      tryThis:
        'Shorten the horizon to five moves. Why is Direct suddenly cheap? Return to eight. Which route might survive three different amounts of drift? Choose Three models.',
      Lab: Paths,
      caption:
        'The green mark at 8 m is the shelf. The trolley and walls include clearance for the robot. Each metre of steering effort costs 0.2 here. Compare the sideways gap at the end of the forecast, even if it ends short of the shelf.',
      takeaway:
        'Five moves stop the forecast at 2.50 m, before the trolley. At eight moves the model favours Upper. Checking three possible drifts sends it wider. What if we discover the error only after we start moving?',
      explain: 'Where do the paths and their scores come from?',
      deeper: (
        <>
          <p>
            Every move advances x by 0.50 m. Direct aims at the shelf’s y. The
            bypasses aim 0.86 or 1.32 m above or below the trolley centre until
            x exceeds 4, then return. We invert the fitted drive for each step
            with commands limited to ±0.50 m.
          </p>
          <p>
            Gap measures sideways distance from the shelf centreline, even when
            the forecast ends short of the shelf. Effort adds the magnitudes of
            the commands.
            <Equation>{String.raw`J=|y_H-y_{\mathrm{goal}}|+0.2\sum_{i=1}^H|a_i|`}</Equation>{' '}
            All candidates advance equally far. With three models we replay the
            same actions with drifts of 4, −1 and 9 cm per move. Any contact
            vetoes the candidate. We minimise the worst remaining cost, keeping
            the first tie. These stress cases carry no calibrated probability.
          </p>
          <p>
            In DINO-WM, the goal and future can be patch features from a frozen
            visual encoder. The planner searches action sequences for a match.
            V-JEPA 2-AC also supports planning to a goal image. The cost is only
            useful if it ranks actions well. Matching features on the wrong side
            of a barrier can still be disastrous.
          </p>
        </>
      ),
    },
    {
      id: 'replan',
      label: 'Replanning',
      title: (
        <>
          What if the floor <em>disagrees?</em>
        </>
      ),
      intro: (
        <>
          With the initial +6 cm log offset, the robot expects 10 cm of sideways
          drift per tick. The floor gives it 4 cm. Both strategies plan eight
          moves. One executes the entire chunk before looking again. Model
          predictive control (MPC) here executes one move, measures position and
          plans again.
        </>
      ),
      tryThis:
        'Play the committed route until contact. Switch to Replan. Compare the new dashed path after each step.',
      Lab: Replan,
      caption:
        'Predicted paths start from the last planning position. Dots show alternatives. The comparison below the replay always reports complete runs.',
      takeaway:
        'After three committed moves the model expects y = 0.86 m. The robot is 3 × 6 = 18 cm lower at 0.68 m. Replanning starts from the measured position. Could we use the model to learn a route preference before the trip instead?',
      explain: 'Which parts of navigation must a model learn?',
      deeper: (
        <>
          <p>
            Separate who proposes a path from who evaluates it. NoMaD uses a
            diffusion policy to sample navigation actions, with the goal
            optionally masked for exploration. A Navigation World Model (NWM)
            can generate future views for candidates. A planner can compare
            those views with a goal.
          </p>
          <p>
            Generating full video per candidate can be expensive. LiteNWM shares
            visual features across proposals and predicts future features at
            several horizons for a learned scorer. Feel-WM also predicts what
            motion will feel like using proprioception. A view alone may hide
            rough terrain.
          </p>
          <p>
            OpenNWM first learns latent actions from unlabelled navigation
            video, then aligns them with physical movement. A latent change
            inferred from two frames is no motor command until that
            correspondence has been learned. These are research approaches with
            different platforms and test conditions.
          </p>
        </>
      ),
    },
    {
      id: 'imagination',
      label: 'Learning in imagination',
      title: (
        <>
          Can a robot practise <em>without driving?</em>
        </>
      ),
      intro:
        'Start with a coin toss between Upper and Lower. The model imagines each full trip. Each update shifts the odds towards the route with the better imagined reward. The simulator scores the same commands separately. Expected reward is the average we’d see over many trips with those odds.',
      tryThis:
        'Play twenty updates. Keep the top shelf and raise the log offset to +6 cm. Compare the two expected rewards with update zero.',
      Lab: Actor,
      caption:
        'The shelf moves to y = +0.80 or −0.80 m. The score now rewards delivery. Contact earns −2. Otherwise start at 1, subtract the shelf error in metres and 0.1 times total steering in metres.',
      takeaway:
        'For the top shelf at +6 cm offset, the model favours Upper. On the simulated floor Upper hits the trolley. Training raises the imagined score while the simulator score falls. How should we test a policy before trusting it?',
      explain: 'How does Dreamer use an imagined future?',
      deeper: (
        <>
          <p>
            Give Upper a preference score w. The sigmoid turns it into a
            probability p = 1/(1 + exp(−w)). At w = 0 each route has a 50%
            chance. Weight the two imagined rewards by those chances to get the
            expected reward J.
            <Equation>{String.raw`J=pR_U+(1-p)R_L`}</Equation>
            Since the slope of the sigmoid is p(1 − p), a small increase in w
            changes J at this rate
            <Equation>{String.raw`\frac{dJ}{dw}=p(1-p)(R_U-R_L)`}</Equation>
            Add twice that slope to w each update. When both rewards agree, the
            odds stay put. We can enumerate both returns, unlike the{' '}
            <a href="/training/policy#rollout">sampled policy gradient</a> in
            Training.
          </p>
          <p>
            DreamerV3 learns a recurrent latent dynamics model, reward and
            continuation predictions from experience. It starts imagined
            trajectories from states inferred from real data, trains a critic to
            estimate returns and an actor to improve them. At execution the
            actor can act from the inferred state. Our single decision has no
            learned critic or latent encoder.
          </p>
          <p>
            Other approaches train for several outputs at once. NavWAM learns
            future observations, progress values and action chunks in one
            sequence. GR00T 2 jointly predicts video and robot actions. A joint
            predictor can help learn a policy without explicitly scoring five
            alternatives at execution.
          </p>
        </>
      ),
    },
  ],
  practice: (
    <>
      <p>
        Try separating three jobs in any embodied system. What proposes a
        command? What predicts the result? What decides whether the result is
        good? A policy, simulator and cost function can occupy those roles
        separately or share a network.
      </p>
      <p>Next, test the decision under changes the planner never saw.</p>
    </>
  ),
  sources: [
    [
      'DINO-WM · Planning in visual feature space',
      'https://arxiv.org/abs/2411.04983',
    ],
    [
      'V-JEPA 2 · Planning with goal images',
      'https://arxiv.org/abs/2506.09985',
    ],
    [
      'NoMaD · Goal-masked diffusion policy',
      'https://arxiv.org/abs/2310.07896',
    ],
    [
      'Navigation World Models · Action-conditioned video',
      'https://arxiv.org/abs/2412.03572',
    ],
    [
      'LiteNWM · Shared visual encoding and scoring',
      'https://arxiv.org/abs/2610.12368',
    ],
    ['Feel-WM · Predicting proprioception', 'https://arxiv.org/abs/2609.19863'],
    [
      'OpenNWM · Latent actions and post-training',
      'https://arxiv.org/abs/2611.01844',
    ],
    [
      'DreamerV3 · Learning from latent imagination',
      'https://arxiv.org/abs/2301.04104',
    ],
    [
      'NavWAM · Joint prediction of actions and observations',
      'https://arxiv.org/abs/2606.13494',
    ],
    [
      'NVIDIA · GR00T 2 research report',
      'https://research.nvidia.com/labs/gear/gr00t-2/',
    ],
    [
      'The planning limits of latent world models · preprint',
      'https://arxiv.org/abs/2609.39235',
    ],
  ],
};
export default lesson;
