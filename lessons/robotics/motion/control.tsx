import { Equation } from '../../../components/equation';
import { useState } from 'react';
import { Choice, Playback, Range } from '../../systems/controls';
import type { SystemLesson } from '../../systems/types';
import type { Question } from '../../../components/prediction';
import { Pair } from '../ui';
import { drive, dt, type Controller } from './model';

const num = (x: number) => (Math.abs(x) < 0.005 ? '0.00' : x.toFixed(2));

function Trace({
  controller,
  initial,
}: {
  controller: Controller;
  initial: number;
}) {
  const [t, seek] = useState(initial);
  const { trace, overshoot, brake } = drive(controller);
  const max = trace.length - 1;
  const state = trace[t];
  const low = Math.min(0, ...trace.map((s) => s.x));
  const high = Math.max(1.4, ...trace.map((s) => s.x));
  const spacing = Math.ceil((high - low) / 5);
  const ticks = [];
  for (let y = Math.ceil(low / spacing) * spacing; y <= high; y += spacing)
    ticks.push(y);
  const X = (t: number) => 34 + (330 * t) / max;
  const Y = (x: number) => 151 - (130 * (x - low)) / (high - low);
  const path = (key: 'x' | 'target', end: number) =>
    trace
      .slice(0, end + 1)
      .map((s, i) => X(i) + ',' + Y(s[key]))
      .join(' ');
  const tracking = controller.kind === 'tracking';
  const pid = controller.kind === 'pid';
  const last = trace[max];
  return (
    <>
      <div>
        <div className="motion-key">
          <span>━ Position · m</span>
          <span>┄ {tracking ? 'Reference' : 'Target · 1 m'}</span>
        </div>
        <svg
          className="motion-plot"
          viewBox="0 0 390 184"
          // eslint-disable-next-line jsx-a11y/prefer-tag-over-role -- Interactive inline SVG.
          role="img"
          aria-label={`Position at ${(t * dt).toFixed(1)} seconds is ${num(state.x)} m. Target ${num(state.target)} m. Maximum position ${num(Math.max(...trace.map((s) => s.x)))} m.`}
        >
          {ticks.map((x) => (
            <g key={x}>
              <text x="23" y={Y(x) + 5} textAnchor="end">
                {x}
              </text>
              <path d={`M34 ${Y(x)} H364`} stroke="var(--line)" />
            </g>
          ))}
          {[0, 2, 4, 6].map((time) => (
            <g key={time}>
              <text x={X(time / dt)} y="176" textAnchor="middle">
                {time} s
              </text>
              <path d={`M${X(time / dt)} 12 V153`} stroke="var(--line)" />
            </g>
          ))}
          <g fill="none">
            <polyline
              points={path('x', max)}
              stroke="var(--teal)"
              strokeWidth="3.5"
              opacity=".5"
            />
            <polyline
              points={path('x', t)}
              stroke="var(--teal)"
              strokeWidth="3.5"
            />
            <polyline
              points={path('target', max)}
              stroke="var(--accent)"
              strokeDasharray="6 5"
              strokeWidth="2.5"
            />
            <path d={`M${X(t)} 9 V153`} stroke="var(--ink)" />
          </g>
          <circle
            cx={X(t)}
            cy={Y(state.x)}
            r="5"
            strokeWidth="2"
            stroke="var(--paper)"
            fill="var(--teal)"
          />
        </svg>
        <div className="motion-key">
          <span>
            {(t * dt).toFixed(1)} s · {num(state.x)} m
          </span>
          <span>Velocity {num(state.v)} m/s</span>
        </div>
      </div>
      <Playback frame={t} max={max} onChange={seek} delay={165} />
      <p className="sys-caption">
        Frame 1 starts at 0 s. Each step adds 0.1 s. A negative error means the
        cart is past {tracking ? 'the planned position' : 'the mark'}.
      </p>
      {pid && t < max && (
        <div className="sys-caption">
          Motor request before limits · {num(state.request)} N
          <div className="motion-push">
            {[
              ['P · distance', controller.p * state.error],
              ['I · history', controller.i * state.integral],
              ['D · braking', -controller.d * state.v],
            ].map(([label, u]) => (
              <span
                key={label}
                data-direction={Number(u) < 0 ? 'back' : 'forward'}
              >
                {label}
                <br />
                <b>
                  {Number(u) > 0.005 ? '+' : ''}
                  {num(Number(u))} N
                </b>
              </span>
            ))}
          </div>
        </div>
      )}
      <div className="sys-result">
        <strong>Error {num(state.error)} m</strong>
        {t < max && (
          <>
            {' '}
            · Force {num(state.force)} N
            {Math.abs(state.request - state.force) > 1e-9 && ' (limited)'}
          </>
        )}
        <br />
        {tracking && (
          <>
            At 6 s · {num(last.x)} m from the start
            <br />
            {controller.feedback ? (
              'The motor corrects both position and speed.'
            ) : (
              <>
                Extra travel · {num(controller.push)} m/s × 5 s ={' '}
                {num(controller.push * 5)} m.
              </>
            )}
          </>
        )}
        {pid && (
          <>
            Peak overshoot {num(overshoot)} m · Error at 6 s {num(last.error)} m
          </>
        )}
        {controller.kind === 'mpc' && (
          <>
            First brake at {(brake * dt).toFixed(1)} s · Peak overshoot{' '}
            {num(overshoot)} m
          </>
        )}
      </div>
    </>
  );
}

function Feedback() {
  const [mode, setMode] = useState('Open loop'),
    [push, change] = useState(0.3);
  return (
    <div className="sys-stack">
      <Choice
        label="Controller"
        value={mode}
        onChange={setMode}
        options={['Open loop', 'Feedback']}
      />
      <Range
        label="Speed added at 1 s"
        min={0}
        max={0.5}
        step={0.05}
        value={push}
        onChange={change}
        unit=" m/s"
      />
      <Trace
        initial={20}
        controller={{ kind: 'tracking', push, feedback: mode === 'Feedback' }}
      />
    </div>
  );
}

function Gains() {
  const [p, setP] = useState(4),
    [i, setI] = useState(0),
    [d, setD] = useState(1);
  return (
    <div className="sys-stack">
      <Pair>
        <Range
          label="P · position"
          min={1}
          max={10}
          value={p}
          onChange={setP}
        />
        <Range label="D · damping" min={0} max={8} value={d} onChange={setD} />
      </Pair>
      <Range
        label="I · accumulated error"
        min={0}
        max={6}
        step={0.5}
        value={i}
        onChange={setI}
      />
      <Trace initial={20} controller={{ kind: 'pid', p, i, d }} />
    </div>
  );
}

function Horizon() {
  const [horizon, plan] = useState(1),
    [limit, setLimit] = useState(2);
  return (
    <div className="sys-stack">
      <Pair>
        <Range
          label="Horizon"
          value={horizon}
          onChange={plan}
          min={1}
          max={6}
          unit={horizon === 1 ? ' step' : ' steps'}
        />
        <Range
          label="Force limit"
          value={limit}
          onChange={setLimit}
          min={1}
          max={3}
          unit=" N"
        />
      </Pair>
      <div className="sys-caption">
        <Equation inline>{`3^{${horizon}}=${3 ** horizon}`}</Equation> sequences
        per decision · Choose −{limit}, 0 or +{limit} N every 0.1 s.
      </div>
      <Trace initial={10} controller={{ kind: 'mpc', horizon, limit }} />
    </div>
  );
}

export const transfer: Question = [
  'A new motor has four possible commands. If the controller looks three steps ahead, how many complete sequences must it check to try them all?',
  ['12', '16', '64'],
  2,
  'Each first command branches into four second commands, each with four possible endings. That gives 4 × 4 × 4 = 64 sequences, even though the controller sends just the first command.',
];

const lesson: SystemLesson = {
  chapters: [
    {
      id: 'feedback',
      label: 'Feedback',
      title: (
        <>
          What if the robot gets <em>a push?</em>
        </>
      ),
      intro:
        'The book is aboard. The robot must stop one metre down the aisle. Imagine a 1 kg cart that rolls without friction. A push of one newton (1 N) for one second adds 1 m/s of speed. The plan pushes for a second and brakes just as hard for the next. Open loop means it plays those commands even if a bump adds speed.',
      tryThis:
        'Remove the push, then restore it to 0.3 m/s. Compare the two controllers at 2 s and again at 6 s.',
      Lab: Feedback,
      caption:
        'The dashed line is the planned position. Subtract the actual position to get the error. The motor can apply up to 2 N in either direction.',
      takeaway:
        'An extra 0.30 m/s lasts all five remaining seconds in open loop. That’s 1.50 m past the mark. Feedback checks speed and position every 0.1 s and changes the force. What if all we know is where to stop?',
      explain: 'What makes this a closed loop?',
      deeper: (
        <>
          <p>
            Use a frictionless 1 kg cart. Holding force u in newtons for h = 0.1
            s gives acceleration a = u / 1 kg. Advance position x and velocity v
            by one tick.
            <Equation>{String.raw`x'=x+hv+\tfrac{1}{2}h^2a,\quad v'=v+ha`}</Equation>{' '}
            We assume exact state readings and zero delay.
          </p>
          <p>
            The reference follows +1 N, then −1 N, then 0. Open loop replays
            these forces. With a 0.30 m/s push at 1 s and five seconds left, the
            final position error is −1.50 m.
          </p>
          <p>
            Closed loop adds 4 times the position error and 4 times the velocity
            error to the reference force, then clips the total to ±2 N. At 1 s,
            position still matches but the velocity correction asks for −1.20 N
            on top of the planned −1 N brake.
          </p>
        </>
      ),
    },
    {
      id: 'pid',
      label: 'PID control',
      title: (
        <>
          Why does it <em>overshoot?</em>
        </>
      ),
      intro:
        'The mark is still 1 m away, but a slope now pulls back with 0.40 N. The proportional term P pushes towards the mark. Momentum can carry the cart past it. The derivative term D opposes motion and the integral term I adds up earlier errors. Each slider sets how strongly one term acts.',
      tryThis:
        'Raise damping D to 4. How far short does it stop? Now set I to 2. Compare the final error and the peak overshoot.',
      Lab: Gains,
      caption:
        'Add the P, I and D forces before rounding. The motor limits their sum to ±2 N. The slope then subtracts 0.40 N. Peak overshoot measures the greatest distance past the mark at any 0.1 s tick.',
      takeaway:
        'With P = 4 and I = 0, stopping 0.10 m short makes a 4 × 0.10 = 0.40 N push that balances the slope. I can supply that push at the mark, but too much keeps the motor pushing after it should brake.',
      explain: 'How do the three PID terms interact?',
      deeper: (
        <>
          <p>
            For a fixed target r = 1 m, the position error e = r − x changes at
            rate −v. Start with accumulated error A = 0. The motor requests a
            force u.
            <Equation>{String.raw`u=Pe+IA-Dv`}</Equation>
            Limit it to ±2 N, then add 0.1 times the current error to A for the
            next step. The slope subtracts 0.40 N from motor force.
          </p>
          <p>
            P, I and D have units N/m, N/(m·s) and N·s/m. With P = 4, I = 0 and
            a settled cart, 4e must balance 0.40 N. That leaves e = 0.10 m. A
            positive I can supply this force even when e returns to zero.
          </p>
          <p>
            The accumulator keeps growing during saturation, a problem called
            windup. Real controllers often limit integration. Try D = 0 with a
            large I. Oscillations can grow. A small error at one instant gives
            no guarantee of stability.
          </p>
        </>
      ),
    },
    {
      id: 'mpc',
      label: 'Predictive control',
      title: (
        <>
          When should the base <em>start braking?</em>
        </>
      ),
      intro:
        'Back on level ground, the cart can push, coast or brake every 0.1 s. How many steps ahead should it look? That number is the horizon. Model predictive control (MPC) simulates sequences that long, sends the first command of the best one, measures again and repeats.',
      tryThis:
        'At one step, inspect the speed at 1 s. Raise the horizon to six. When does braking begin, and what does the extra foresight cost?',
      Lab: Horizon,
      caption:
        'To score a sequence, square each predicted distance from the mark and add the results. The lowest score wins. Overshoot measures the greatest distance past the mark at any tick.',
      takeaway:
        'At 2 m/s, full braking with 2 N takes another second. Average speed during that second is 1 m/s, so the cart travels another metre. A longer horizon makes that cost visible. How does the robot know its position in the first place?',
      explain: 'Which sequence wins?',
      deeper: (
        <>
          <p>
            For horizon H, each step has three choices. Try every sequence and
            predict the positions x using the cart equations. The smallest sum
            of squared misses wins.
            <Equation>{String.raw`J=\sum_{i=1}^H (1-x_i)^2`}</Equation> Ties
            favour coasting, then negative force.
          </p>
          <p>
            At the default 2 N limit, ten forward steps reach 1 m at 2 m/s. Even
            full braking takes another metre. At H = 6 the controller compares
            729 sequences at each decision and brakes before arriving.
          </p>
          <p>
            Exhaustive search scales poorly. Later we will sample routes around
            a trolley and test what happens when the model itself is wrong.
          </p>
        </>
      ),
    },
  ],
  practice: (
    <>
      <p>
        A controller can accept a position target, a velocity request or a
        direct torque command. A velocity loop compares requested and measured
        speed. A position loop can supply the velocity target. Wheel torque τ
        produces a drive force τ / wheel radius in an ideal no-slip reduction
        that neglects wheel inertia.
      </p>
      <p>
        These examples use force directly so the effect on motion is visible.
        Real actuators have speed limits, delays, friction and traction limits.
        The gains here belong only to this simulated cart.
      </p>
    </>
  ),
  sources: [
    [
      'Lynch & Park · Proportional and derivative control',
      'https://modernrobotics.northwestern.edu/nu-gm-book-resource/11-4-motion-control-with-torque-or-force-inputs-part-1-of-3/',
    ],
    [
      'Lynch & Park · Integral action and stability',
      'https://modernrobotics.northwestern.edu/nu-gm-book-resource/11-4-motion-control-with-torque-or-force-inputs-part-2-of-3/',
    ],
    [
      'Rawlings, Mayne & Diehl · Model predictive control',
      'https://sites.engineering.ucsb.edu/~jbraw/mpc/MPC-book-2nd-edition-3rd-printing.pdf',
    ],
  ],
};
export default lesson;
