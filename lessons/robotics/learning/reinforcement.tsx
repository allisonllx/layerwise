/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import type { SystemLesson } from '../../systems/types';
import type { Question } from '../../../components/prediction';
import { Range, Choice, Playback } from '../../systems/controls';
import { Robot, Book, Pair } from '../ui';
import {
  learn,
  routes,
  transfer as testRoute,
  trip,
  gapWidth,
  trainingWidth,
} from './model';

const fmt = (n: number) => String(Number(n.toFixed(3))).replace('-', '−');

function Fork({ clear }: { clear: boolean }) {
  return (
    <svg
      className="rlearn-scene"
      viewBox="0 0 360 200"
      // eslint-disable-next-line jsx-a11y/prefer-tag-over-role -- Interactive inline SVG.
      role="img"
      aria-label={
        'Two moves through the gap lead to ' +
        (clear ? 'the shelf' : 'a stop') +
        '. A four-move detour reaches the shelf.'
      }
    >
      <g fill="none" strokeWidth="3" strokeLinejoin="round">
        <path
          d={clear ? 'M30 98L180 48L330 98' : 'M30 98L180 48L245 70'}
          stroke="var(--teal)"
        />
        <path
          d="M30 98L78 158H282L330 98"
          stroke="var(--golden)"
          strokeDasharray="6 4"
        />
      </g>
      <circle cx="180" cy="48" r="6" fill="var(--teal)" />
      {[78, 180, 282].map((x) => (
        <rect
          key={x}
          x={x - 5}
          y="153"
          width="10"
          height="10"
          fill="var(--golden)"
        />
      ))}
      <Robot x={30} y={98} size={30} />
      <Book x={330} y={98} size={28} />
      <g stroke="var(--ink)" strokeWidth="2">
        <rect x="143" y="83" width="74" height="29" rx="4" fill="var(--sand)" />
        <path d="M143 99h-8V85h-8" fill="none" />
        <circle cx="155" cy="117" r="5" fill="var(--paper)" />
        <circle cx="205" cy="117" r="5" fill="var(--paper)" />
      </g>
      <g textAnchor="middle" fontSize="14" fontWeight="600" fill="var(--ink)">
        <text x="180" y="27" fill="var(--teal)">
          Gap · 2 moves
        </text>
        <text x="180" y="103">
          Trolley
        </text>
        <text x="180" y="188" fill="var(--golden)">
          Detour · 4 moves
        </text>
        <text x="30" y="70">
          Fork
        </text>
        <text x="330" y="70">
          Shelf
        </text>
        {!clear && (
          <g fill="var(--accent)">
            <text x="245" y="45">
              Stop
            </text>
            <path
              d="M238 63l14 14m0-14l-14 14"
              stroke="var(--accent)"
              strokeWidth="4"
            />
          </g>
        )}
      </g>
    </svg>
  );
}

const conditions = ['Clear', 'Blocked'] as const;

function Returns() {
  const [condition, setCondition] =
    useState<(typeof conditions)[number]>('Clear');
  const [discount, setDiscount] = useState(1);
  const clear = condition === 'Clear';
  const [gap, detour] = routes.map((route) => trip(route, clear, discount));
  const winner =
    gap.value === detour.value
      ? 'Tie'
      : gap.value > detour.value
        ? 'Gap'
        : 'Detour';
  return (
    <div className="sys-stack">
      <Choice
        label="Passage by the trolley"
        options={conditions}
        value={condition}
        onChange={setCondition}
      />
      <Fork clear={clear} />
      <Range
        label="Discount per move · γ"
        min={0}
        max={1}
        value={discount}
        step={0.1}
        onChange={setDiscount}
      />
      <table className="rlearn-grid">
        <thead>
          <tr>
            <th scope="col">Route</th>
            <th scope="col">Rewards</th>
            <th scope="col">Return</th>
          </tr>
        </thead>
        <tbody>
          {[gap, detour].map(({ rewards, value }, i) => (
            <tr key={routes[i]}>
              <th scope="row">{routes[i]}</th>
              <td>{rewards.map(fmt).join(', ')}</td>
              <td data-vote={winner === routes[i]}>{fmt(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="sys-result" aria-live="polite">
        <p>
          Detour · multiply each reward by one more factor of {discount} for
          each move you wait.
        </p>
        <p>
          {detour.rewards
            .map((r, i) => '(' + fmt(r * discount ** i) + ')')
            .join(' + ')}{' '}
          ≈ {fmt(detour.value)}
        </p>
        <b>Best return · {winner}</b>
        <br />
        {winner === 'Tie'
          ? 'The first move costs the same on either route.'
          : winner === 'Gap' && !clear
            ? `Stopping scores ${fmt(gap.value - detour.value)} more than delivering. The late bonus counts for too little to justify four moves.`
            : 'The chosen route delivers the book in ' +
              (winner === 'Gap' ? 2 : 4) +
              ' moves.'}
      </div>
    </div>
  );
}

const sources = ['Fixed log', 'Try the gap'] as const;

function Exploration() {
  const [source, setSource] = useState<(typeof sources)[number]>('Try the gap');
  const [frame, seek] = useState(0);
  const probe = source === 'Try the gap';
  const { route, q, plan, interactions } = learn(probe, frame + 1);
  const previous = learn(probe, frame).q[route][1] ?? 0;
  const choice = (table: typeof q) =>
    table.Gap.length && table.Gap[0] > table.Detour[0] ? 'Gap' : 'Detour';
  return (
    <div className="sys-stack">
      <Choice
        label="Experience on pass 5"
        options={sources}
        value={source}
        onChange={setSource}
      />
      <div className="rlearn-row">
        <b>
          Pass {frame + 1} · {route}
        </b>
        <span>{interactions} simulator moves collected</span>
      </div>
      <div className="rlearn-chain">
        <b>Q · estimated return from each move on {route}</b>
        <ol>
          {q[route].map((value, i) => (
            <li key={i}>{fmt(value)}</li>
          ))}
        </ol>
      </div>
      <table className="rlearn-grid">
        <caption>Estimated returns at the fork</caption>
        <thead>
          <tr>
            <th scope="col">Route</th>
            <th scope="col">Q-learning</th>
            <th scope="col">Planning</th>
          </tr>
        </thead>
        <tbody>
          {routes.map((r) => (
            <tr key={r}>
              <th scope="row">{r}</th>
              {[q, plan].map((table, i) => (
                <td key={i} data-vote={choice(table) === r}>
                  {table[r].length ? fmt(table[r][0]) : 'Unseen'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <Playback frame={frame} max={5} onChange={seek} delay={1600} />
      <div className="sys-result" aria-live="polite">
        <b>
          Q picks {choice(q)} · Plan picks {choice(plan)}
        </b>
        <br />
        <p>
          Add the first cost to the next move’s value.
          <br />
          Q uses the previous estimate · −1 + ({fmt(previous)}) ={' '}
          {fmt(q[route][0])}.<br />
          The planner works backwards · −1 + {fmt(plan[route][1])} ={' '}
          {fmt(plan[route][0])}.
        </p>
        {frame < 3
          ? frame === 0
            ? 'Q starts every move at zero. Only the final move has seen the delivery reward of 9. The planner can already count back from 9 to 8 to 7 to 6.'
            : 'The same four moves are replayed. Each pass carries the delivery reward back by one move.'
          : !q.Gap.length
            ? 'Only the detour has data. Replaying this log can never reveal what happens in the gap.'
            : frame === 4
              ? 'The trial delivers the book. Planning already uses its last reward. The first Q update only saw the cost of entering.'
              : 'Replaying the same gap trial now brings the delivery reward back to the fork. No extra driving.'}
      </div>
    </div>
  );
}

function Transfer() {
  const [limit, setLimit] = useState(0);
  const [width, setWidth] = useState(trainingWidth);
  const [drift, setDrift] = useState(4);
  const { training, expected, chosen, detour, clear, actual } = testRoute(
    limit,
    width,
    drift,
  );
  const centre = 180 + drift * 4;
  const good = training.filter((t) => t.delivered).length;
  return (
    <div className="sys-stack">
      <Range
        label="Largest training drift"
        value={limit}
        min={0}
        max={10}
        unit=" cm"
        onChange={setLimit}
      />
      <div className="rlearn-row">
        <span>
          Gap clears in {good}/{training.length} settings
        </span>
        <b>Mean return {fmt(expected)}</b>
      </div>
      <p className="sys-caption">
        At {trainingWidth} cm wide, each fit earns 8 and each stop earns −2.
        Mean · ({good} × 8 + {training.length - good} × (−2)) ÷{' '}
        {training.length} ≈ {fmt(expected)}.
      </p>
      <div className="rlearn-strip" aria-hidden="true">
        {training.map((t, i) => (
          <span key={i} data-fits={t.delivered}>
            {i}
          </span>
        ))}
      </div>
      <Pair>
        <Range
          label="Test drift"
          value={drift}
          min={-10}
          max={10}
          unit=" cm"
          onChange={setDrift}
        />
        <Range
          label="Test width"
          value={width}
          min={40}
          max={60}
          step={2}
          unit=" cm"
          onChange={setWidth}
        />
      </Pair>
      <svg
        className="rlearn-scene"
        viewBox="0 0 360 136"
        // eslint-disable-next-line jsx-a11y/prefer-tag-over-role -- Interactive inline SVG.
        role="img"
        aria-label={
          'Overhead view. The robot’s projected width is ' +
          width +
          ' cm with ' +
          drift +
          ' cm drift. ' +
          (clear ? 'It fits.' : 'It falls outside the gap.')
        }
      >
        <g fill="var(--sand)" stroke="var(--golden)">
          <rect x="2" y="8" width="58" height="30" rx="3" />
          <rect x="300" y="8" width="58" height="30" rx="3" />
        </g>
        <text
          x="180"
          y="28"
          fontSize="14"
          textAnchor="middle"
          fill="var(--ink)"
        >
          {gapWidth} cm gap
        </text>
        <rect
          x={centre - width * 2}
          y="53"
          width={width * 4}
          height="44"
          rx="6"
          strokeWidth="2"
          fill={clear ? 'var(--mint)' : 'var(--pale)'}
          stroke={clear ? 'var(--teal)' : 'var(--accent)'}
        />
        <path
          d="M60 38v70M300 38v70"
          stroke="var(--ink)"
          strokeDasharray="4 3"
          strokeWidth="1.5"
        />
        <Robot x={centre} y={75} angle={-90} size={28} />
        <text
          x={centre}
          y="125"
          fontSize="14"
          textAnchor="middle"
          fill="var(--ink)"
        >
          {clear ? 'Fits' : 'Too far to one side'} · {width} cm
        </text>
      </svg>
      <div className="sys-result" aria-live="polite">
        <p>
          Spare space on the tighter side · (60 − {width}) ÷ 2 −{' '}
          {Math.abs(drift)} = {(60 - width) / 2 - Math.abs(drift)} cm.{' '}
          {clear ? 'The robot fits.' : 'The robot cannot fit at this offset.'}
        </p>
        <b>Trained choice · {chosen}</b> (detour earns {detour.value})<br />
        On test · {actual.delivered ? 'delivered' : 'stopped'} · return{' '}
        {fmt(actual.value)}.
        {chosen === 'Detour' && clear
          ? ' This time the gap would have been faster.'
          : ''}
      </div>
    </div>
  );
}

export const transfer: Question = [
  'A different shortcut earns 8 points on three of four equally likely trips and −2 on the fourth. A longer route always earns 6. Which policy has the higher average return?',
  ['Take the shortcut', 'Take the longer route', 'Both tie'],
  1,
  'The shortcut averages (3 × 8 − 2) ÷ 4 = 5.5. Its three wins do not quite cover the failed delivery. The longer route averages 6.',
];

const lesson: SystemLesson = {
  chapters: [
    {
      id: 'returns',
      label: 'Delayed rewards',
      title: (
        <>
          Is the gap worth <em>taking?</em>
        </>
      ),
      intro:
        'Nobody has demonstrated a route around this trolley. In reinforcement learning the robot learns from rewards. Charge 1 point per move and award 10 on delivery, so the final move earns 9. Add the rewards to get the return. With discount γ below 1, each later reward counts less.',
      tryThis:
        'Block the gap. Lower the discount from 1 to 0.1. Does the route with the higher return still deliver the book?',
      Lab: Returns,
      caption:
        'With γ = 1, a clear gap earns −1 + 9 = 8. The detour earns −1 − 1 − 1 + 9 = 6. A blocked gap ends on move two with no delivery bonus.',
      takeaway:
        'At γ = 0.1, stopping scores −1.100 and the detour scores −1.101. The delivery bonus arrives too late to matter enough. Even with a sensible score, how can a robot learn the value of a route it has never tried?',
      explain: 'How does a route acquire a value?',
      deeper: (
        <>
          <p>
            With this small map, state s includes the robot’s waypoint and
            whether the passage is clear. Assume observation o reveals both.
            Action a chooses a route, after which the moves are fixed. The
            blocked route earns −1 − γ. The detour earns −1 − γ − γ² + 9γ³.
          </p>
          <p>
            At γ = 0.1, the stop scores −1.100 and the detour −1.101. At γ = 1
            the detour scores 6. Read{' '}
            <a href="/training/evaluation#shortcut">Testing the reward</a> for
            another way that optimising a score can miss the goal.
          </p>
          <p>
            A return is the discounted sum in one episode. The action value Q(s,
            a) is the expected return for taking a and then following a policy.
            The state value V(s) averages Q over that policy’s choices. With
            fixed routes and deterministic outcomes we can compute both exactly.
            What if nobody has driven through the gap yet?
          </p>
        </>
      ),
    },
    {
      id: 'exploration',
      label: 'Exploration',
      title: (
        <>
          Can replay reveal <em>a missing route?</em>
        </>
      ),
      intro:
        'Open the gap and count rewards equally again. The robot has one recorded detour. Each pass reads one trip. Q-learning estimates the return from each move, called its Q value. Here it reads from the fork forwards. The planner records where moves lead and works backwards from the shelf.',
      tryThis:
        'Step through passes 1–4. Watch the first Q value while the simulator count stays at four moves. Who chooses the gap on pass 5? What changes on pass 6?',
      Lab: Exploration,
      caption:
        'Replaying one detour changes its first Q value from −1 to −2 to −3 to 6. Fixed log keeps replaying it (offline learning). Try the gap collects two new moves on pass 5 (online exploration) and replays them on pass 6.',
      takeaway:
        'On pass 5, Q starts the gap at −1 + 0. Only the next move reveals the 9. Replay gives −1 + 9 = 8. The planner already knew the 9 because it worked backwards. Both still needed to try the gap. Will it fit a different robot?',
      explain: 'Trace the two learners',
      deeper: (
        <>
          <p>
            <a href="/training/policy#rollout">From reward to gradient</a>{' '}
            changes the policy directly. Here we learn action values and choose
            the higher estimate. Each path after the fork has only one possible
            move. Start values at zero. On each move, overwrite Q with reward
            plus the current value at the next waypoint. Terminal value is zero.
            This is model-free Q-learning with learning rate and discount both
            1, in a deterministic chain.
          </p>
          <p>
            On the gap trial, the first update gives −1 + 0. Only then does the
            next waypoint learn 9. Replay gives −1 + 9 = 8. The model-based
            learner records the next waypoint and reward for each observed move,
            then solves each chain from the end. The order matters. A model-free
            learner could also replay in reverse.
          </p>
          <p>
            Sample efficiency asks how much experience it takes to learn a
            useful policy. Both methods get exactly four logged moves and,
            optionally, two more. In a changing environment, storing a single
            outcome per move can give a misleading model.{' '}
            <a href="/robotics/planning">Planning with world models</a> revisits
            that risk.
          </p>
        </>
      ),
    },
    {
      id: 'transfer',
      label: 'Sim-to-real transfer',
      title: (
        <>
          Will the same route fit <em>a wider robot?</em>
        </>
      ),
      intro: (
        <>
          A simulated robot 50 cm wide fits a 60 cm gap when centred. Wheel slip
          can shift it sideways before it gets there. During training, vary that
          shift across runs. This form of domain randomisation changes which
          route has the higher average reward. The policy must commit before it
          sees the slip.
        </>
      ),
      tryThis:
        'Set the test width to 56 cm, leaving drift at 4 cm. Raise the training limit to 7. Now centre the robot. What did caution cost?',
      Lab: Transfer,
      caption:
        'Training gives each whole-centimetre shift from zero to the limit equal weight. Crossed-out shifts fail. Zero spare space counts as a fit in this example. Both training and testing use simulation.',
      takeaway:
        'At 56 cm wide the robot has 2 cm spare on each side. A 4 cm drift is too much. Training with varied drift can favour the detour even when the test robot fits. Next, turn those route choices into individual moves.',
      explain: 'Check the margin and the reward',
      deeper: (
        <>
          <p>
            We collapse wheel slip into one sideways displacement at the gap.
            The geometric check is width + 2 × |drift| ≤ 60 cm. Equality counts
            as a fit only in this idealisation. A real passage needs clearance.
            The detour always fits in this example.
          </p>
          <p>
            A robot trained at 50 cm fits up to 5 cm of drift. At a training
            limit of 7, six of eight offsets fit. The gap’s mean is (6 × 8 + 2 ×
            −2) / 8 = 5.5. The detour earns 6. We select the better constant
            route by enumerating the training conditions. A policy that observes
            its width and can remeasure its position could choose differently.
          </p>
          <p>
            Test drift represents a change in dynamics. Test width changes the
            body itself. A successful simulated test gives no hardware
            guarantee. Later,{' '}
            <a href="/robotics/robot-evaluation">evaluate generalisation</a>{' '}
            under controlled changes to the task.
          </p>
        </>
      ),
    },
  ],
  practice: (
    <>
      <p>
        Peng and colleagues varied simulated dynamics to train a robotic arm to
        push objects. Another option is to measure the robot more carefully. At
        ETH Zurich, Bjelonic and colleagues studied transfer across legged
        platforms with identified parameters and a model of actuator energy.
        Their results concern their tested systems.
      </p>
      <p>
        Neither method establishes which route is safe on a real floor. This
        graph omits people, braking and sensor errors. Exploration stays in
        simulation.
      </p>
    </>
  ),
  sources: [
    [
      'OpenAI · Policies, trajectories and values',
      'https://spinningup.openai.com/en/latest/spinningup/rl_intro.html',
    ],
    [
      'Watkins & Dayan · Q-learning',
      'https://link.springer.com/article/10.1007/BF00992698',
    ],
    [
      'Sutton · Integrated modeling and control with Dyna',
      'https://proceedings.neurips.cc/paper/1990/hash/d9fc5b73a8d78fad3d6dffe419384e70-Abstract.html',
    ],
    [
      'Levine et al. · Offline reinforcement learning',
      'https://arxiv.org/abs/2005.01643',
    ],
    [
      'Peng et al. · Dynamics randomisation for transfer',
      'https://arxiv.org/abs/1710.06537',
    ],
    [
      'Bjelonic et al. · Systematic transfer for legged robots',
      'https://www.research-collection.ethz.ch/entities/publication/10889f28-90b0-4b8d-9698-40c1b7dd1e22',
    ],
  ],
};
export default lesson;
