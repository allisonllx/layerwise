/* eslint-disable nextjs/no-html-link-for-pages */
import { Equation } from '../../../components/equation';
import { useState } from 'react';
import { Choice, Playback, Range } from '../../systems/controls';
import type { SystemLesson } from '../../systems/types';
import { Pair, Robot } from '../ui';
import {
  blocked,
  execute,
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
          path[3].toFixed(2) +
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
        · middle y = <strong>{path[3].toFixed(2)} m</strong>
        <br />
        {done ? 'Last estimate' : 'From this path'} · upper probability{' '}
        {(estimate.probability * 100).toFixed(1)}%
        <p>
          Blend +0.42 m and −0.42 m with those odds. The dashed middle target is{' '}
          {estimate.clean[3].toFixed(2)} m.{' '}
          {done
            ? ''
            : `After one update the solid point will move to ${paths[frame + 1][3].toFixed(2)} m.`}
        </p>
      </div>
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
      intro: (
        <>
          Zoom in from route choices to individual moves. The robot takes eight
          steps towards the shelf, each 15 cm to the right. Demonstrators pass a
          trolley on either side and end at the same spot. Only the seven
          intermediate y positions vary. For the same view, a policy minimising
          squared error predicts the mean y at each waypoint.
        </>
      ),
      tryThis:
        'At a 50–50 split, raise the draw above 50%. Which path changes? Then raise the share of upper examples until the mean clears.',
      Lab: TwoRoutes,
      caption:
        'Top view. The rectangle includes the robot’s clearance. Touching its edge counts as a hit. Both routes have the same start and finish.',
      takeaway:
        'Lower loss can mean a worse trip. Sampling one side for the entire path keeps the moves consistent. How could a policy do this without naming the two routes?',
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
          Replace the pixels in{' '}
          <a href="/diffusion#clean-estimate">Inside Diffusion</a> with seven
          lateral targets. In Diffusion Policy a denoiser uses the robot’s view
          to refine a noisy path. Here it estimates a clean path and puts back
          less noise. Flow follows a velocity field from noise to paths. Both
          refine all seven targets together before the robot moves.
        </>
      ),
      tryThis:
        'Step twice and switch update rules. Play to the end. Try B, then select one solver step and play. Why does the mean come back?',
      Lab: Sampling,
      caption:
        'Exact two-route calculation for one fixed view with equal odds. A and B are mirrored inputs. Tie is a deliberately balanced input. The dashed estimate uses the current path, then freezes at the final update.',
      takeaway:
        'At pure noise the best clean estimate is the mean. Smaller updates carry the initial differences forward, so later estimates can commit to a side. Refinement takes time.',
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
            dot product measures how closely the seven positions line up with
            the upper route. With equal starting odds and Gaussian noise the
            chance of upper is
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
      intro: (
        <>
          Keep the upper path. The robot turns waypoints into relative moves. A
          nudge after move two shifts every remaining move until the next query.
          At each query the robot observes its position, plans to the end and
          executes only a prefix. That prefix is the execution horizon.
        </>
      ),
      tryThis:
        'Shorten the horizon from four to two moves. Then try one. Raise the delay and compare the total time for each clear route.',
      Lab: Horizon,
      caption:
        'Serial timing model. The base waits during inference. No speed limits or sensor error. The full proposed path and schedule ignore contact, even for a blocked route.',
      takeaway:
        'A shorter commitment can catch a disturbance sooner. More queries can also slow the trip. At the shelf the robot still needs to decide where the book belongs.',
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
