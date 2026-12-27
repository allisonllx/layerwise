import { Equation } from '../../../components/equation';
import { useState } from 'react';
import { Range, Choice } from '../../systems/controls';
import type { Story, SystemLesson } from '../../systems/types';
import type { Question } from '../../../components/prediction';
import { Pair, Book } from '../ui';
import { transform, forward, inverse, outer, inner, type Point } from './model';

const home = { x: 0, y: 0 };
const target = { x: 0.6, y: 0.4 };
const pair = (p: Point) => '(' + fmt(p.x) + ', ' + fmt(p.y) + ') m';
function fmt(n: number) {
  return Math.abs(n) < 0.005 ? '0.00' : n.toFixed(2);
}

const X = (x: number) => 205 + x * 110;
const Y = (y: number) => 144 - y * 110;

function Link({
  from,
  to,
  colour,
}: {
  from: Point;
  to: Point;
  colour: string;
}) {
  const x = X(from.x),
    y = Y(from.y),
    dx = X(to.x) - x,
    dy = Y(to.y) - y;
  const length = Math.hypot(dx, dy);
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI})`}
    >
      <rect
        x="-8"
        y="-8"
        width={length + 16}
        height="16"
        rx="8"
        fill={colour}
        stroke="var(--ink)"
        strokeWidth="2"
      />
      <path
        d={`M15 0 H${length - 15}`}
        stroke="var(--ink)"
        strokeWidth="3"
        opacity=".35"
        strokeLinecap="round"
      />
    </g>
  );
}

function Arm({
  q1,
  q2,
  base = home,
  heading = 0,
  book = target,
  localAxes = false,
  move,
}: {
  q1: number;
  q2: number;
  base?: Point;
  heading?: number;
  book?: Point;
  localAxes?: boolean;
  move?: (x: number, y: number) => void;
}) {
  const local = forward(q1, q2);
  const elbow = transform(local.elbow, base, heading);
  const tip = transform(local.tip, base, heading);
  const gap = Math.hypot(tip.x - book.x, tip.y - book.y);
  return (
    <>
      <svg
        viewBox="0 0 410 288"
        className="motion-plot motion-arm"
        // eslint-disable-next-line jsx-a11y/prefer-tag-over-role -- Interactive inline SVG.
        role="img"
        aria-label={`Top view. Elbow at ${pair(elbow)}, hand at ${pair(tip)}, book at ${pair(book)}.`}
        data-movable={!!move}
        onPointerDown={(e) => {
          if (!move || e.button !== 0) return;
          const matrix = e.currentTarget.getScreenCTM();
          if (!matrix) return;
          const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
            matrix.inverse(),
          );
          const tick = (d: number, max: number) =>
            Math.max(-max, Math.min(max, Math.round(d / 5.5))) / 20;
          move(tick(p.x - 205, 32), tick(144 - p.y, 22));
        }}
      >
        <circle
          cx={X(base.x)}
          cy={Y(0)}
          r={outer * 110}
          fill="var(--mint)"
          fillOpacity=".6"
          stroke="var(--teal)"
          strokeDasharray="5 5"
        />
        <circle
          cx={X(base.x)}
          cy={Y(0)}
          r={inner * 110}
          fill="var(--paper)"
          stroke="var(--teal)"
          strokeDasharray="3 3"
        />
        <g stroke="var(--line)">
          {Array.from({ length: 7 }, (_, i) => (
            <path key={i} d={`M${X((i - 3) / 2)} 10 V278`} />
          ))}
          {Array.from({ length: 5 }, (_, i) => (
            <path key={i} d={`M12 ${Y((i - 2) / 2)} H398`} />
          ))}
        </g>
        <path
          d="M12 144H397l-6 -4m6 4l-6 4M205 278V10l-4 6m4 -6l4 6"
          stroke="var(--ink)"
          strokeOpacity=".65"
          fill="none"
        />
        <text x="392" y="132" textAnchor="middle">
          x
        </text>
        <text x="217" y="19">
          y
        </text>
        <path d="M14 263v6h55v-6" fill="none" stroke="var(--ink)" />
        <text x="41" y="257" textAnchor="middle">
          0.5 m
        </text>
        <path
          d={`M${X(0)} ${Y(tip.y)} H${X(tip.x)} V${Y(0)}`}
          fill="none"
          stroke="var(--accent)"
          strokeDasharray="3 3"
          strokeWidth="1.5"
        />
        <g
          transform={`translate(${X(base.x)} ${Y(base.y)}) rotate(${-heading})`}
        >
          <rect
            x="-15"
            y="-15"
            width="30"
            height="30"
            rx="7"
            stroke="var(--ink)"
            strokeWidth="2"
            fill="var(--paper)"
          />
          {localAxes && (
            <path
              d="M0 0H88l-6 -4m6 4l-6 4M0 0V-58l-4 6m4 -6l4 6"
              stroke="var(--teal)"
              strokeWidth="2.5"
              fill="none"
            />
          )}
        </g>
        <Link from={base} to={elbow} colour="var(--sand)" />
        <Link from={elbow} to={tip} colour="var(--mint)" />
        {[base, elbow].map((p, i) => (
          <g key={i}>
            <circle cx={X(p.x)} cy={Y(p.y)} r="9" fill="var(--ink)" />
            <circle cx={X(p.x)} cy={Y(p.y)} r="5" fill="var(--paper)" />
          </g>
        ))}
        <Book x={X(book.x)} y={Y(book.y)} size={20} />
        <g
          transform={`translate(${X(tip.x)} ${Y(tip.y)}) rotate(${-heading - q1 - q2})`}
          fill="none"
        >
          <path
            d="M5 -16H-13V16H5"
            stroke="var(--ink)"
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <circle r="6" stroke="var(--paper)" strokeWidth="4" />
          <circle r="6" stroke="var(--accent)" strokeWidth="2.5" />
        </g>
      </svg>
      <div className="motion-key">
        <span>Hand {pair(tip)}</span>
        <span>Gap {gap > 1e-10 && gap < 0.01 ? '<0.01' : fmt(gap)} m</span>
      </div>
    </>
  );
}

function Joints() {
  const [q1, shoulder] = useState(0),
    [q2, bend] = useState(45);
  const { elbow, tip } = forward(q1, q2);
  return (
    <div className="sys-stack">
      <Arm q1={q1} q2={q2} />
      <Pair>
        <Range
          label="Shoulder q₁"
          min={-180}
          max={180}
          step={5}
          unit="°"
          value={q1}
          onChange={shoulder}
        />
        <Range
          label="Elbow q₂"
          min={-180}
          max={180}
          step={5}
          unit="°"
          value={q2}
          onChange={bend}
        />
      </Pair>
      <div className="sys-result" aria-live="polite">
        <strong>Elbow {pair(elbow)}</strong>
        <br />
        Forearm heading {q1}° + ({q2}°) = {q1 + q2}°<br />
        Hand · {pair(elbow)} +{' '}
        {pair({ x: tip.x - elbow.x, y: tip.y - elbow.y })} ≈ {pair(tip)}.
      </div>
    </div>
  );
}

function Frames() {
  const [x, shift] = useState(-0.4),
    [angle, turn] = useState(90);
  const rotated = transform(target, home, angle);
  return (
    <div className="sys-stack">
      <Arm q1={0} q2={90} base={{ x, y: 0 }} heading={angle} localAxes />
      <Pair>
        <Range
          label="Base x"
          min={-0.7}
          max={0.7}
          step={0.1}
          unit=" m"
          value={x}
          onChange={shift}
        />
        <Range
          label="Heading"
          min={-180}
          max={180}
          step={15}
          unit="°"
          value={angle}
          onChange={turn}
        />
      </Pair>
      <div className="sys-result" aria-live="polite">
        Hand in base frame <strong>{pair(target)}</strong>
        <br />
        Rotate to {pair(rotated)}, then add {pair({ x, y: 0 })}.<br />
        Hand in library frame{' '}
        <strong>{pair(transform(target, { x, y: 0 }, angle))}</strong>
      </div>
    </div>
  );
}

function Targets() {
  const [x, setX] = useState(target.x),
    [y, setY] = useState(target.y);
  const [bend, setBend] = useState('Positive');
  const pose = inverse({ x, y }, bend === 'Positive' ? 1 : -1);
  return (
    <div className="sys-stack">
      <Arm
        q1={pose.q1}
        q2={pose.q2}
        book={{ x, y }}
        move={(a, b) => {
          setX(a);
          setY(b);
        }}
      />
      <Pair>
        <Range
          label="Book x"
          min={-1.6}
          max={1.6}
          step={0.05}
          value={x}
          unit=" m"
          onChange={setX}
        />
        <Range
          label="Book y"
          min={-1.1}
          max={1.1}
          step={0.05}
          value={y}
          unit=" m"
          onChange={setY}
        />
      </Pair>
      <Choice
        label="Elbow angle"
        options={['Positive', 'Negative']}
        value={bend}
        onChange={setBend}
      />
      <div className="sys-result" aria-live="polite">
        <strong>
          {!pose.reachable
            ? 'Out of reach · nearest pose'
            : pose.single
              ? 'One pose'
              : 'Two possible poses'}
        </strong>
        <br />
        Distance from base {Math.hypot(x, y).toFixed(3)} m · Reach 0.20–1.00 m
        <br />
        Shoulder {fmt(pose.q1)}° · Elbow {fmt(pose.q2)}°
      </div>
    </div>
  );
}

export const story: Story = {
  title: (
    <>
      Which joint <em>should turn?</em>
    </>
  ),
  setup:
    'A returned book lies 60 cm to the right of the robot’s shoulder and 40 cm up the diagram. The arm points straight right. The first section is 60 cm long, the second 40 cm. Which joint would you turn a quarter turn anticlockwise?',
  options: ['Turn the shoulder', 'Bend the elbow'],
  responses: [
    'The shoulder carries both sections with it. The hand ends up a full metre above the base. Try turning just the part beyond the elbow.',
    'The elbow is directly below the book. Bending there sends the last 40 cm straight up to meet it. What happens when both joints turn?',
  ],
  Visual: ({ choice }) => (
    <div>
      <Arm q1={choice === 0 ? 90 : 0} q2={choice === 1 ? 90 : 0} />
      <p className="sys-caption">
        100 cm = 1 m. Read the hand’s position as (right, up) on the page,
        measured from the shoulder.
      </p>
    </div>
  ),
};
export const transfer: Question = [
  'The robot gets a shorter forearm, just 0.20 m long. With the same 0.60 m upper arm, which book can it reach?',
  ['0.30 m from the base', '0.70 m from the base', '0.90 m from the base'],
  1,
  'Fold the arm and the hand is 0.60 − 0.20 = 0.40 m away. Stretch it and the hand reaches 0.80 m. Only 0.70 m falls between those limits.',
];

const lesson: SystemLesson = {
  chapters: [
    {
      id: 'forward',
      label: 'Forward kinematics',
      title: (
        <>
          Where is the robot’s <em>hand?</em>
        </>
      ),
      intro:
        'Read a position as (x, y) in metres, first across, then up. The book is at (0.60, 0.40). The shoulder turns the gold 0.60 m section. The elbow bends the green 0.40 m section relative to the gold one. Each angle can change independently, giving the arm two degrees of freedom.',
      tryThis:
        'Leave the shoulder at 0° and bend the elbow to 90°. Then turn just the shoulder. Which parts of the arm move?',
      Lab: Joints,
      caption:
        'Top view in metres. Follow the dashed lines from the hand ring to read x across and y up. Positive angles turn anticlockwise. The book sits at (0.60, 0.40) m.',
      takeaway:
        'At (0°, 90°) the arm reaches 0.60 m right and 0.40 m up. Turn the shoulder and it carries both sections. The forearm’s direction is the sum of the two angles. Finding the hand from the angles is forward kinematics.',
      explain: 'How do two angles become x and y?',
      deeper: (
        <>
          <p>
            With the base at the origin facing right, a straight arm lies along
            +x. Call each rigid section a link. For an angle θ, cosine gives the
            horizontal share of the link’s length and sine the vertical share.
            At 45° both are about 0.71, so 0.40 m contributes about 0.28 m on
            each axis. In general a link of length L contributes (L cos θ, L sin
            θ). The joint configuration q = (q₁, q₂) fixes both directions.
          </p>
          <p>
            <Equation>{String.raw`x = 0.6\cos q_1+0.4\cos(q_1+q_2)`}</Equation>
            <Equation>{String.raw`y = 0.6\sin q_1+0.4\sin(q_1+q_2)`}</Equation>
          </p>
          <p>
            At (0°, 90°), the first link contributes (0.6, 0) m and the second
            (0, 0.4) m. Their sum lands on the book. This calculation is forward
            kinematics. It uses geometry alone.
          </p>
        </>
      ),
    },
    {
      id: 'frames',
      label: 'Coordinate frames',
      title: (
        <>
          Did the hand move <em>or the base?</em>
        </>
      ),
      intro:
        'Lock the elbow at 90°. The arm still reports (0.60, 0.40), exactly the book’s coordinates. Yet the hand misses. Each measurement uses its own starting point and directions, called a coordinate frame. We measure the book in the fixed library frame and the hand in the moving base frame.',
      tryThis:
        'Set Base x to 0. With a 90° heading, where does the arm’s “right” point on the page? Turn to 0° and compare.',
      Lab: Frames,
      caption:
        'The short green axes travel with the base. The long axes belong to the library. The base slides along the library x-axis.',
      takeaway:
        'At 90°, right points up and up points left. So (0.60, 0.40) becomes (−0.40, 0.60). Add the base’s position last. Now we can compare hand and book in the same frame. Can we work backwards from the book?',
      explain: 'How would the robot convert the book instead?',
      deeper: (
        <>
          <p>
            At heading θ the rotated coordinates come from multiplying by this
            matrix.
            <Equation>{String.raw`\begin{bmatrix}\cos\theta&-\sin\theta\\\sin\theta&\cos\theta\end{bmatrix}\begin{bmatrix}x\\y\end{bmatrix}`}</Equation>{' '}
            At 90°, (0.60, 0.40) becomes (−0.40, 0.60). Add the starting base
            offset (−0.40, 0) to get (−0.80, 0.60) m.
          </p>
          <p>
            To express a world point in the base frame, undo the steps in
            reverse order. Subtract the base position, then rotate by −θ. This
            gives the target for the joint solver.
          </p>
        </>
      ),
    },
    {
      id: 'inverse',
      label: 'Inverse kinematics',
      title: (
        <>
          How many ways can the arm <em>reach the book?</em>
        </>
      ),
      intro:
        'Park the base back at the origin facing right. This time we know the desired hand position. Inverse kinematics asks which joint angles put it there. The answer depends on the robot’s physical form, or embodiment.',
      tryThis:
        'Switch the elbow sign. Then tap the diagram or move the book sliders. Try (0, 0) and (1, 0). How many solutions remain?',
      Lab: Targets,
      caption:
        'The shaded band is the workspace. A miss shows a closest pose. The toy solver ignores collisions, joint stops, grip and wrist orientation.',
      takeaway:
        'Fold the arm and the two lengths subtract to 0.20 m. Stretch it and they add to 1.00 m. Between those limits the elbow can bend either way. Once we choose a pose, how do we move there and stop?',
      explain: 'Why are there usually two solutions?',
      deeper: (
        <>
          <p>
            Call the distance from the base r. Its square is the sum of the
            squared coordinates. Expand it using the two link vectors to get
            <Equation>{String.raw`\cos q_2=\frac{r^2-0.6^2-0.4^2}{2\cdot 0.6\cdot 0.4}.`}</Equation>
          </p>
          <p>
            A cosine outside [−1, 1] means there is no solution. Inside the
            interval, choose either sign of arccos to bend the elbow on opposite
            sides. At either endpoint the branches coincide modulo a full turn.
          </p>
          <p>
            With the shoulder at zero, the hand vector is (0.6 + 0.4 cos q₂, 0.4
            sin q₂). Rotate it onto the book. The function atan2 takes a
            vector’s y and x and returns its heading. Subtract the hand’s
            current heading from the desired one.
            <Equation>{String.raw`\begin{aligned}q_1={}&\operatorname{atan2}(y,x)\\&-\operatorname{atan2}(0.4\sin q_2,\\&\qquad 0.6+0.4\cos q_2).\end{aligned}`}</Equation>
          </p>
        </>
      ),
    },
  ],
  practice: (
    <>
      <p>
        Pairs of angles describe joint space. Pairs of x and y coordinates
        describe Cartesian space. A robot’s action space is the set of commands
        its software can send. A controller may accept joint angles or expose a
        Cartesian target and solve for the joints internally. A wheeled base
        might instead accept forward speed and turn rate.
      </p>
      <p>
        Two arms can share a Cartesian goal yet require different angles. A real
        system also checks joint limits, obstacles and the path between poses.
        Two independent angles cannot generally set x, y and a separate grip
        direction.
      </p>
    </>
  ),
  sources: [
    [
      'Lynch & Park · Degrees of freedom',
      'https://modernrobotics.northwestern.edu/nu-gm-book-resource/2-2-degrees-of-freedom-of-a-robot/',
    ],
    [
      'Lynch & Park · Changing frames',
      'https://modernrobotics.northwestern.edu/nu-gm-book-resource/3-3-1-homogeneous-transformation-matrices/',
    ],
    [
      'Hauser · Two-link forward and inverse kinematics',
      'https://motion.cs.illinois.edu/RoboticSystems/InverseKinematics.html',
    ],
  ],
};
export default lesson;
