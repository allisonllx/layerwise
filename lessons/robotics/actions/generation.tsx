/* eslint-disable nextjs/no-html-link-for-pages */
import { Equation } from '../../../components/equation';
import { useState } from 'react';
import { Choice, Playback, Range } from '../../systems/controls';
import type { Story, SystemLesson } from '../../systems/types';
import type { Question } from '../../../components/prediction';
import { Pair, Robot } from '../ui';
import {
  blocked,
  execute,
  lower,
  moveMs,
  noise,
  refine,
  routes,
  upper,
  type Solver,
} from './model';

// The second line can revisit x = 2 to show a lateral disturbance.
type Point = [number, number];
function waypoints(route: number[]): Point[] {
  return [0, ...route, 0].map((v, i) => [i, v]);
}
const x = (i: number) => 24 + 36 * i;
const y = (v: number) => 110 - 180 * v;
function Aisle({
  line,
  comparison,
  label,
  dashed,
  solid,
}: {
  line: Point[];
  comparison: Point[];
  label: string;
  dashed: string;
  solid: string;
}) {
  const points = (path: Point[]) =>
    path.map(([i, v]) => x(i) + ',' + y(v)).join(' ');
  return (
    <div>
      <svg
        className="action-plot"
        // eslint-disable-next-line jsx-a11y/prefer-tag-over-role -- Inline SVG changes with the controls.
        role="img"
        aria-label={label}
        viewBox="0 0 336 220"
      >
        <g stroke="var(--line)">
          <path d="M6 4H330 M6 216H330" strokeWidth="2" />
          {comparison.map(([i], j) => (
            <path key={j} d={'M' + x(i) + ' 10V210'} strokeDasharray="2 5" />
          ))}
        </g>
        <rect
          x={x(3)}
          width="72"
          y={y(0.2)}
          height="72"
          rx="1"
          stroke="var(--golden)"
          strokeDasharray="4 3"
          fill="var(--sand)"
        />
        <g stroke="var(--golden)" fill="var(--paper)" strokeWidth="1.6">
          <path d="M145 124H151L154 135H185L189 126H152" />
          <circle cx="158" cy="139" r="2.5" />
          <circle cx="181" cy="139" r="2.5" />
        </g>
        <g textAnchor="middle">
          <text x={x(8)} y="20">
            Shelf
          </text>
        </g>
        <g fill="none" strokeLinejoin="round">
          <circle cx={x(8)} cy={110} r="10" stroke="var(--ink)" />
          <circle cx={x(8)} cy={110} r="6" stroke="var(--ink)" />
          <polyline
            points={points(comparison)}
            stroke="var(--teal)"
            strokeWidth="5"
            strokeDasharray="6 4"
          />
          <polyline
            points={points(line)}
            stroke="var(--accent)"
            strokeWidth="2.5"
          />
        </g>
        {line.slice(1).map(([i, v], j) => (
          <circle
            key={j}
            cx={x(i)}
            cy={y(v)}
            r="3.5"
            fill="var(--paper)"
            stroke="var(--accent)"
            strokeWidth="2"
          />
        ))}
        <Robot x={24} y={110} size={26} />
      </svg>
      <div className="action-key">
        <span>{solid}</span>
        <span>{dashed}</span>
        <span>Trolley</span>
      </div>
    </div>
  );
}

function TwoRoutes() {
  const [share, setShare] = useState(50);
  const [draw, setDraw] = useState(35);
  const { mean, sample, meanLoss, sampleLoss } = routes(
    share / 100,
    draw / 100,
  );
  const side = sample === upper ? 'Upper' : 'Lower';
  return (
    <div className="sys-stack">
      <Pair>
        <Range
          label="Upper examples"
          min={0}
          max={100}
          step={5}
          unit="%"
          value={share}
          onChange={setShare}
        />
        <Range
          label="Random draw"
          min={0}
          max={99}
          unit="%"
          value={draw}
          onChange={setDraw}
        />
      </Pair>
      <Aisle
        line={waypoints(mean)}
        comparison={waypoints(sample)}
        label={
          'Mean path ' +
          (blocked(mean) ? 'hits the trolley' : 'clears the trolley') +
          '. ' +
          side +
          ' sample clears it.'
        }
        solid="Mean"
        dashed={side + ' sample'}
      />
      <div className="sys-result">
        Middle waypoint · {share}% × 0.42 + {100 - share}% × (−0.42) ≈{' '}
        {mean[3].toFixed(3)} m.
        <br />
        Mean · <strong>
          {blocked(mean) ? 'hits the trolley' : 'clears'}
        </strong>{' '}
        · loss {meanLoss.toFixed(3)} m²
        <br />
        {side} sample · <strong>clears</strong> · loss {sampleLoss.toFixed(3)}{' '}
        m²
      </div>
      <p className="sys-caption">
        Draw below {share}% picks upper. Otherwise take lower. Each loss
        averages squared lateral error over the seven waypoints and all
        demonstrations.
      </p>
    </div>
  );
}

function Sampling() {
  const [method, setMethod] = useState<Solver>('Diffusion');
  const [seed, setSeed] = useState<keyof typeof noise>('A');
  const [count, setCount] = useState('8');
  const [frame, seek] = useState(0);
  const steps = Number(count);
  const { paths, estimates } = refine(method, seed, steps);
  const done = frame === steps;
  const estimate = estimates[done ? frame - 1 : frame];
  const path = paths[frame];
  const verdict = blocked(path) ? 'hits the trolley' : 'clears the trolley';
  return (
    <div className="sys-stack">
      <Choice
        label="Update rule"
        options={['Diffusion', 'Flow'] as const}
        value={method}
        onChange={setMethod}
      />
      <Pair>
        <Choice
          label="Starting noise"
          options={['A', 'B', 'Tie'] as const}
          value={seed}
          onChange={setSeed}
        />
        <Choice
          label="Solver steps"
          options={['1', '4', '8']}
          value={count}
          onChange={(n) => {
            setCount(n);
            seek(0);
          }}
        />
      </Pair>
      <Aisle
        line={waypoints(path)}
        comparison={waypoints(estimate.clean)}
        label={
          'After ' +
          frame +
          ' updates the current path ' +
          verdict +
          '. The middle waypoint is ' +
          path[3].toFixed(3) +
          ' m.'
        }
        solid="Current path"
        dashed={done ? 'Last estimate' : 'Clean estimate'}
      />
      <Playback
        key={count}
        frame={frame}
        max={steps}
        onChange={seek}
        delay={700}
      />
      <div className="sys-result">
        {done
          ? 'Final path ' + verdict
          : frame === 0
            ? 'Starting path'
            : 'After ' + frame + ' of ' + steps + ' updates'}{' '}
        · middle y = <strong>{path[3].toFixed(3)} m</strong>
        <br />
        {done ? 'Last estimate' : 'From all seven targets'} · upper probability{' '}
        {(estimate.probability * 100).toFixed(1)}%
        <p>
          Dashed middle target · {(estimate.probability * 100).toFixed(1)}% ×
          0.42 + {((1 - estimate.probability) * 100).toFixed(1)}% × (−0.42) ≈{' '}
          {estimate.clean[3].toFixed(2)} m.{' '}
          {done
            ? ''
            : `Next update · solid middle target ${paths[frame + 1][3].toFixed(3)} m.`}
        </p>
      </div>
      <details className="sys-investigate">
        <summary>Inspect all seven targets</summary>
        <p className="sys-caption">
          Read left to right in metres. Positive values are above the centre
          line. The robot stays still until the last update.
        </p>
        <p className="sys-caption">
          Current · {path.map((v) => v.toFixed(3)).join(' · ')}
        </p>
        {!done && (
          <p className="sys-caption">
            Next · {paths[frame + 1].map((v) => v.toFixed(3)).join(' · ')}
          </p>
        )}
      </details>
    </div>
  );
}

function Horizon() {
  const [prefix, setPrefix] = useState(4);
  const [latency, setLatency] = useState(120);
  const [nudge, setNudge] = useState(24);
  const { moves, queries, time, rate } = execute(prefix, latency, nudge / 100);
  const line: Point[] = [[0, 0]];
  moves.forEach((m, i) => {
    if (i === 1 && nudge > 0) line.push([i + 1, m.arrival]);
    line.push([i + 1, m.y]);
  });
  const hit = blocked(moves.map((m) => m.y));
  return (
    <div className="sys-stack">
      <Range
        label="Moves per query"
        min={1}
        max={8}
        value={prefix}
        onChange={setPrefix}
      />
      <Pair>
        <Range
          label="Query delay"
          min={0}
          max={300}
          step={20}
          unit=" ms"
          value={latency}
          onChange={setLatency}
        />
        <Range
          label="Nudge down"
          min={0}
          max={32}
          step={4}
          unit=" cm"
          value={nudge}
          onChange={setNudge}
        />
      </Pair>
      <Aisle
        line={line}
        comparison={waypoints(upper)}
        label={
          'Nudge after move two. The resulting path ' +
          (hit ? 'hits' : 'clears') +
          ' the trolley.'
        }
        solid="With nudge"
        dashed="Reference"
      />
      <div>
        <div className="action-timing" aria-hidden="true">
          {moves.map((m, i) => (
            <div key={i} style={{ flex: moveMs + (m.observe ? latency : 0) }}>
              {m.observe && latency > 0 && <span style={{ flex: latency }} />}
              <b style={{ flex: moveMs }}>{i + 1}</b>
            </div>
          ))}
        </div>
        <p className="sys-caption">
          Wait before {queries === 1 ? 'move' : 'moves'}{' '}
          {moves.flatMap((m, i) => (m.observe ? [i + 1] : [])).join(', ')} ·{' '}
          {latency} ms each. Every numbered move takes {moveMs} ms.
        </p>
      </div>
      <div className="sys-result">
        Move 3 · {moves[2].observe ? 'new reading' : 'old plan'} ·{' '}
        {Math.round(moves[1].y * 100)} cm + {Math.round(moves[2].delta * 100)}{' '}
        cm = {Math.round(moves[2].y * 100)} cm. The trolley reaches 20 cm.
        <br />
        <strong>{hit ? 'Would hit the trolley' : 'Clear path'}</strong> · final
        offset {Math.round(moves[7].y * 100)} cm
        <br />
        {moves.length} × {moveMs} ms + {queries} × {latency} ms wait
        <br />
        {queries} {queries === 1 ? 'query' : 'queries'} ·{' '}
        {(time / 1000).toFixed(2)} s scheduled · {rate.toFixed(2)} moves/s
      </div>
    </div>
  );
}

export const story: Story = {
  title: (
    <>
      Which trip would <em>you copy?</em>
    </>
  ),
  setup:
    'Two librarians returned the same book. One drove above the trolley, the other below it. Both reached the shelf. The robot can imitate either route perfectly. Which instruction keeps it clear of the trolley?',
  options: ['Pick one whole route', 'Split the difference at each step'],
  responses: [
    'Picking a side once keeps all eight moves consistent. The surprising part is that the other instruction can get a better score on a common training test.',
    'At the halfway mark one route is 42 cm up and the other 42 cm down. Their average lands at zero, exactly where the trolley sits. How could training reward that choice?',
  ],
  Visual: ({ choice }) => (
    <Aisle
      line={waypoints(choice === 1 ? routes(0.5, 0).mean : upper)}
      comparison={waypoints(lower)}
      label={
        choice === 1
          ? 'The average path crosses the trolley. The lower route clears it.'
          : 'Upper and lower routes around a trolley.'
      }
      solid={choice === 1 ? 'Average' : choice === 0 ? 'Chosen route' : 'Upper'}
      dashed="Lower"
    />
  ),
};
export const transfer: Question = [
  'A new aisle takes 12 moves. The robot plans four moves at a time and waits 100 ms before each group. How much waiting does the trip include?',
  ['100 ms', '300 ms', '400 ms'],
  1,
  'The robot asks for a plan before moves 1, 5 and 9. Three separate waits add 300 ms. Checking after every two moves would double that wait.',
];

const generation: SystemLesson = {
  chapters: [
    {
      id: 'routes',
      label: 'Two routes',
      title: (
        <>
          Why is the average path <em>blocked?</em>
        </>
      ),
      intro:
        'The robot takes eight steps of 15 cm towards the shelf. At each of the seven points in between, called waypoints, it must choose how far up or down to go. One training score, or loss, squares each miss from a demonstration and averages the results. Predicting the mean at every waypoint gives the lowest loss.',
      tryThis:
        'At a 50–50 split, raise the draw above 50%. Which path changes? Then raise the share of upper examples until the mean clears.',
      Lab: TwoRoutes,
      caption:
        'The upper path rises to +0.42 m and the lower path dips to −0.42 m. The shaded trolley includes clearance for the robot. Touching its edge counts as a hit.',
      takeaway:
        'A 50–50 mix puts the middle target at zero. The loss rewards that compromise because it only measures distance to examples. Sampling one whole path keeps the moves consistent. Can we do this without labelling routes by hand?',
      explain: 'Why does the mean win on squared error?',
      deeper: (
        <>
          <p>
            At the middle waypoint the demonstrations give +0.42 m or −0.42 m.
            With equal counts, predicting zero gives a mean squared error of
            0.1764 m². Predicting +0.42 m is exact half the time but misses by
            0.84 m otherwise. Its average is 0.3528 m².
          </p>
          <p>
            For any proposed y, expected squared error equals the variance of
            the examples plus the squared distance from their mean. This loss
            ignores contact. The conditional distribution has two peaks, or
            modes. Drawing a fresh side independently at each waypoint could
            still cut across the trolley.
          </p>
        </>
      ),
    },
    {
      id: 'sampling',
      label: 'Diffusion and flow',
      title: (
        <>
          Can noise choose <em>a side?</em>
        </>
      ),
      intro: (
        <>
          Scramble seven sideways targets into a noisy path. One solver step
          revises all seven before the wheels turn. As in{' '}
          <a href="/diffusion#clean-estimate">Inside Diffusion</a>, our
          diffusion rule guesses a clean path and mixes back less noise. The
          flow rule nudges each point in a predicted direction. Both use the
          whole path to judge which demonstration fits better.
        </>
      ),
      tryThis:
        'Keep noise A and eight solver steps. Step twice, then switch to Flow. Compare the upper probabilities. Can the whole path favour upper while the middle target is still below zero?',
      Lab: Sampling,
      caption:
        'The solid line is the current proposal. The dashed line averages the two routes using the latest probabilities. A and B are opposite noise samples. Tie balances both sides. No robot moves during these calculations.',
      takeaway:
        'All seven targets help choose a side. After two updates with noise A, both rules favour upper even though the middle point is still below zero. Try just one update and the 50–50 starting estimate sends the path through the trolley.',
      explain: 'Compare the two updates by hand',
      deeper: (
        <>
          <p>
            Write C for the action chunk in units of 0.25 m. Its two
            possibilities are +T and −T. At solver time u, a noisy chunk is z =
            aC + bε with independent standard normal noise ε. At u = 0, a = 0
            and b = 1. At u = 1 the path is clean.
          </p>
          <p>
            Which clean path is likelier to have produced this noisy one? The
            dot product multiplies each noisy position by its matching upper
            target and adds the seven products. A positive sum favours upper
            once a is positive. The sigmoid below turns that score into a
            probability, giving 0.5 at zero. With equal starting odds and
            Gaussian noise the chance of upper is
            <Equation>{String.raw`p=\operatorname{sigmoid}\!\left(\frac{2a(z\cdot T)}{b^2}\right)`}</Equation>
            At the start a = 0 so both routes get half the weight. Mix them to
            get the clean estimate M, then solve for the remaining noise E.
            <Equation>{String.raw`M=pT+(1-p)(-T)`}</Equation>
            <Equation>{String.raw`E=\frac{z-aM}{b}`}</Equation>
          </p>
          <p>
            Diffusion uses a = sin(πu/2), b = cos(πu/2). At the next time use
            a′M + b′E. This deterministic DDIM variant reuses the estimated
            noise. Other samplers can add fresh noise.
          </p>
          <p>
            Flow matching can train on straight paths z = uC + (1 − u)ε with
            target velocity C − ε. Our exact average velocity given z is M − E.
            Euler integration adds (M − E) divided by the step count. Velocity
            here describes refinement of a proposal, in solver time.
          </p>
          <p>
            The analytic field replaces a trained network. Diffusion Policy
            conditions on observations and denoises action sequences. The two
            teaching samplers share a prior and a noise input. They do not
            measure the speed or quality of trained policies.
          </p>
        </>
      ),
    },
    {
      id: 'horizon',
      label: 'Execution horizon',
      title: (
        <>
          When should the robot <em>look again?</em>
        </>
      ),
      intro:
        'Take the upper path. The robot turns targets into instructions like “move up 6 cm”. A nudge after move two throws it off course. A fresh query checks the actual position and calculates new moves. The number of moves it carries out before asking again is the execution horizon.',
      tryThis:
        'Shorten the horizon from four to two moves. Then try one. Raise the delay and compare the total time for each clear route.',
      Lab: Horizon,
      caption:
        'Serial timing model. The base waits during inference. No speed limits or sensor error. The full proposed path and schedule ignore contact, even for a blocked route.',
      takeaway:
        'With a 24 cm nudge the old plan reaches only 40 − 24 = 16 cm on move three. Looking again restores 40 cm but adds a wait. Once the robot reaches the shelf, how does it know where the book belongs?',
      explain: 'What can overlap with motion?',
      deeper: (
        <>
          <p>
            With four moves per query, the robot observes before moves one and
            five. At move three the shifted target is 40 − 24 = 16 cm at the
            default nudge. The blocked strip extends to 20 cm. At a horizon of
            two it observes before move three and recomputes that move from its
            displaced position.
          </p>
          <p>
            Here the prediction horizon shrinks with the remaining route. Real
            receding-horizon policies can predict a fresh fixed-length chunk
            each time. A controller can also run faster than a policy. Our moves
            per second count scheduled commands including pauses.
          </p>
          <p>
            Real-Time Chunking generates the next chunk while the previous one
            runs. It commits to the prefix that will execute during inference
            and fills in the rest. This reduces stalls but cannot cancel a move
            that has already happened. Compare how{' '}
            <a href="/systems/inference">inference latency</a> affects the first
            token of a reply.
          </p>
        </>
      ),
    },
  ],
  practice: (
    <p>
      Diffusion Policy combines visual conditioning, action sequence generation
      and receding-horizon execution in manipulation tasks. A controller must
      still track those commands. Here the two possible paths, the noise inputs
      and the timing assumptions are supplied. No safety guarantee follows from
      a sample.
    </p>
  ),
  sources: [
    [
      'Chi et al. · Diffusion Policy',
      'https://diffusion-policy.cs.columbia.edu/',
    ],
    [
      'Song et al. · Denoising Diffusion Implicit Models',
      'https://arxiv.org/abs/2010.02502',
    ],
    [
      'Lipman et al. · Flow Matching for Generative Modeling',
      'https://arxiv.org/abs/2210.02747',
    ],
    [
      'Black et al. · π0 and action flow matching',
      'https://arxiv.org/abs/2410.24164',
    ],
    [
      'Black et al. · Real-Time Execution of Action Chunking Flow Policies',
      'https://arxiv.org/abs/2506.07339',
    ],
  ],
};
export default generation;
