import { Equation } from '../../../components/equation';
import { useState } from 'react';
import { Choice, Playback, Range } from '../../systems/controls';
import type { SystemLesson } from '../../systems/types';
import type { Question } from '../../../components/prediction';
import { Robot, Book } from '../ui';
import { mapAisle, particles, traverse } from './model';

const m = (x: number) => (Math.abs(x) < 0.005 ? '0.00' : x.toFixed(2)) + ' m';

// Retain millimetres in intermediate steps, then report the result in centimetres.
const precise = (x: number) =>
  (Math.abs(x) < 0.0005 ? '0.000' : x.toFixed(3)) + ' m';

function PositionRows({
  sample,
  fuse,
}: {
  sample: ReturnType<typeof traverse>[number];
  fuse: boolean;
}) {
  const { wheel, tag, truth, x, variance } = sample;
  const X = (p: number) => 89 + 40 * p;
  const sd = Math.sqrt(variance);
  const rows = [
    ['Actual', truth],
    ['Wheels', wheel],
    ['Tag', tag],
    ['Fused', x],
  ] as const;
  const plotted = fuse ? rows : rows.slice(0, 3);
  return (
    <svg
      className="motion-plot"
      viewBox={`0 0 412 ${fuse ? 197 : 157}`}
      // eslint-disable-next-line jsx-a11y/prefer-tag-over-role -- Interactive inline SVG.
      role="img"
      aria-label={plotted
        .map(([name, p]) => name + ' ' + (p === null ? 'hidden' : m(p)))
        .join(', ')}
    >
      {[0, 2, 4, 6].map((d) => (
        <g key={d}>
          <path
            d={`M${X(d)} 28V${fuse ? 190 : 150}`}
            stroke="var(--line)"
            strokeDasharray="3 4"
          />
          <text x={X(d)} y="18" textAnchor="middle">
            {d} m
          </text>
        </g>
      ))}
      {plotted.map(([name, p], i) => (
        <g key={name} transform={`translate(0 ${51 + 40 * i})`}>
          <text y="5">{name}</text>
          <path
            d={`M${X(0)} 0 H${X(6)}`}
            stroke="var(--line)"
            strokeWidth="2"
          />
          {i === 0 && <Robot x={X(truth)} y={0} size={27} />}
          {i === 1 && (
            <circle
              cx={X(wheel)}
              r="7"
              stroke="var(--accent)"
              strokeWidth="3"
              fill="var(--paper)"
            />
          )}
          {i === 2 && tag !== null && (
            <path d={`M${X(tag)} -8 l8 8 -8 8 -8 -8Z`} fill="var(--golden)" />
          )}
          {i === 3 && (
            <>
              <rect
                x={X(x - sd)}
                y="-9"
                width={80 * sd}
                height="18"
                rx="3"
                fill="var(--mint)"
                stroke="var(--teal)"
              />
              <path
                d={`M${X(x)} -11 v22`}
                strokeWidth="3"
                stroke="var(--teal)"
              />
            </>
          )}
          <text x="411" y="5" textAnchor="end">
            {p === null ? '—' : m(p)}
          </text>
        </g>
      ))}
    </svg>
  );
}

function Aisle({ fuse = false }: { fuse?: boolean }) {
  const [slip, change] = useState(10),
    [t, seek] = useState(fuse ? 9 : 6);
  const [noise, setNoise] = useState(0.2),
    [view, setView] = useState('Blocked');
  const trace = traverse(slip, noise, view === 'Blocked');
  const sample = trace[t];
  return (
    <div className="sys-stack">
      {fuse ? (
        <Range
          label="Assumed tag noise σ"
          min={0.05}
          max={0.6}
          step={0.05}
          unit=" m"
          value={noise}
          onChange={setNoise}
        />
      ) : (
        <Range
          label="Wheel slip"
          min={0}
          max={25}
          step={5}
          unit="%"
          value={slip}
          onChange={change}
        />
      )}
      <Choice
        label="View at steps 5–8"
        options={['Blocked', 'Clear']}
        value={view}
        onChange={setView}
      />
      <PositionRows sample={sample} fuse={fuse} />
      <Playback frame={t} max={trace.length - 1} onChange={seek} delay={800} />
      <div className="sys-result">
        <strong>Step {t}</strong>
        {fuse ? (
          <>
            {' '}
            · Prediction {precise(sample.prediction)} · Gain{' '}
            {sample.gain.toFixed(4)}
            <br />
            {sample.tag === null ? (
              t ? (
                'No tag, so keep the prediction.'
              ) : (
                'The starting position is known.'
              )
            ) : (
              <>
                Tag gap · {precise(sample.tag)} − {precise(sample.prediction)} ≈{' '}
                {precise(sample.tag - sample.prediction)}
                <br />
                Correction · {(100 * sample.gain).toFixed(2)}% × (
                {precise(sample.tag - sample.prediction)}) ≈{' '}
                {precise(sample.x - sample.prediction)}
                <br />
                {precise(sample.prediction)}{' '}
                {sample.x < sample.prediction ? '−' : '+'}{' '}
                {precise(Math.abs(sample.x - sample.prediction))} ≈{' '}
                {m(sample.x)}
              </>
            )}
            <br />
            Fused {m(sample.x)} · Estimated σ {m(Math.sqrt(sample.variance))}
            <br />
            Actual miss {m(Math.abs(sample.x - sample.truth))}
          </>
        ) : (
          <>
            {' '}
            · Wheel drift {m(sample.wheel - sample.truth)}
            <br />
            {t} steps × 0.50 m × {100 - slip}% ≈ {m(sample.truth)} travelled
            <br />
            {t === 0
              ? 'Start at a known position.'
              : sample.tag === null
                ? 'The trolley hides the tag. Only wheel counts remain.'
                : 'Tag error ' +
                  m(sample.tag - sample.truth) +
                  ' in the library frame.'}
          </>
        )}
      </div>
    </div>
  );
}

function Fusion() {
  return <Aisle fuse />;
}

function Guesses() {
  const [sd, setSD] = useState(0.25),
    [view, setView] = useState('Range only');
  const { samples, mean, right } = particles(sd, view === 'Add tag');
  const X = (x: number) => 25 + x * 55;
  const top = Math.max(...samples.map((p) => p.weight));
  return (
    <div className="sys-stack">
      <Choice
        label="Available observations"
        value={view}
        onChange={setView}
        options={['Range only', 'Add tag']}
      />
      <Range
        label="Range noise σ"
        min={0.15}
        max={1}
        step={0.05}
        value={sd}
        onChange={setSD}
        unit=" m"
      />
      <div>
        <div className="motion-key">
          <span>Weight · tallest {(top * 100).toFixed(1)}%</span>
          <span>┆ Mean</span>
        </div>
        <svg
          className="motion-plot"
          viewBox="0 0 380 229"
          // eslint-disable-next-line jsx-a11y/prefer-tag-over-role -- Interactive inline SVG.
          role="img"
          aria-label={`Weights for positions 0 to 6 m. ${view === 'Range only' ? 'Two equal peaks at 1.5 and 4.5 m.' : 'Largest weight at 4.5 m.'} Average ${m(mean)}. Resampled counts by quarter metre are ${samples.map((p) => p.copies).join(', ')}.`}
        >
          <path d="M18 105H362" stroke="var(--line)" strokeWidth="2" />
          {samples.map(({ x, weight, copies }) => (
            <g key={x}>
              <rect
                x={X(x) - 5}
                width="10"
                height={(weight / top) * 92}
                y={105 - (weight / top) * 92}
                fill="var(--teal)"
                rx="2"
              />
              {Array.from({ length: copies }, (_, i) => (
                <circle
                  key={i}
                  cx={X(x)}
                  cy={221 - i * 5.2}
                  r="2.5"
                  fill="var(--golden)"
                />
              ))}
            </g>
          ))}
          <path
            d={`M${X(mean)} 4V105`}
            stroke="var(--accent)"
            strokeWidth="2"
            strokeDasharray="5 3"
          />
          {[0, 1.5, 3, 4.5, 6].map((x) => (
            <text key={x} x={X(x)} y="125" textAnchor="middle">
              {x} m
            </text>
          ))}
        </svg>
        <div className="sys-caption">
          Resampling fills 25 slots, giving more copies to positions with taller
          bars. Each dot is one copy. Read straight down from each bar.
        </div>
      </div>
      <div className="sys-result" aria-live="polite">
        Weighted mean <strong>{m(mean)}</strong> · Probability to the right of 3
        m {(right * 100).toFixed(1)}%<br />
        Copies after resampling · 1.50 m gets {samples[6].copies}, 4.50 m gets{' '}
        {samples[18].copies}.
      </div>
    </div>
  );
}

function Loop() {
  const [bias, setBias] = useState(0.1),
    [match, setMatch] = useState('None');
  const { poses, correction, landmark } = mapAisle(
    bias,
    match === 'Start' ? 0 : match === 'Wrong shelf' ? 2 : null,
  );
  const path = (key: 'wheel' | 'x') =>
    poses.map((p, i) => 32 + i * 40 + ',' + (166 - 25 * p[key])).join(' ');
  return (
    <div className="sys-stack">
      <Choice
        label="Match on return"
        options={['None', 'Start', 'Wrong shelf']}
        value={match}
        onChange={setMatch}
      />
      <Range
        label="Signed wheel bias per step"
        value={bias}
        onChange={setBias}
        min={0}
        max={0.2}
        step={0.05}
        unit=" m"
      />
      <div>
        <div className="motion-key">
          <span>━ Map position · m</span>
          <span>┄ Wheels</span>
        </div>
        <svg
          className="motion-plot"
          viewBox="0 0 386 201"
          // eslint-disable-next-line jsx-a11y/prefer-tag-over-role -- Interactive inline SVG.
          role="img"
          aria-label={`Eight steps out and back. Wheel endpoint ${m(poses[8].wheel)}, adjusted endpoint ${m(poses[8].x)}. Shelf ${m(landmark)}.`}
        >
          {[0, 2, 4, 6].map((x) => (
            <g key={x}>
              <text x="18" y={171 - 25 * x} textAnchor="end">
                {x}
              </text>
              <path d={`M32 ${166 - 25 * x}H352`} stroke="var(--line)" />
            </g>
          ))}
          <polyline
            points={path('x')}
            stroke="var(--teal)"
            strokeWidth="3"
            fill="none"
          />
          <polyline
            points={path('wheel')}
            stroke="var(--accent)"
            strokeWidth="2"
            strokeDasharray="5 5"
            fill="none"
          />
          {poses.map((p, i) => (
            <g key={i}>
              <circle
                cx={32 + i * 40}
                cy={166 - 25 * p.x}
                r="4"
                fill="var(--teal)"
              />
              <text x={32 + i * 40} y="190" textAnchor="middle">
                {i}
              </text>
            </g>
          ))}
          <path
            d={`M192 ${166 - 25 * landmark}h24`}
            stroke="var(--golden)"
            strokeDasharray="3 3"
          />
          <Book x={226} y={166 - 25 * landmark} size={16} />
        </svg>
        <div className="sys-caption">
          Steps 0–8 · The book marks the shelf mapped 0.50 m beyond the robot at
          step 4.
        </div>
      </div>
      <div className="sys-result" aria-live="polite">
        <strong>Mapped shelf {m(landmark)}</strong> · True shelf 4.50 m<br />
        Wheels finish at {m(poses[8].wheel)}.{' '}
        {match === 'None' ? (
          'No correction yet.'
        ) : (
          <>
            Split the change to {m(poses[8].x)} evenly over eight steps. Each
            gets {m(correction)}.
          </>
        )}
      </div>
    </div>
  );
}

export const transfer: Question = [
  'In a different aisle the wheels predict 6.00 m and a tag reads 5.20 m. The filter gives the tag a gain of 0.25. Where does the estimate land?',
  ['5.40 m', '5.60 m', '5.80 m'],
  2,
  'The tag is 0.80 m behind the prediction. Take a quarter of that gap, or 0.20 m, off 6.00 m. A gain of 0.50 would move you halfway to 5.60 m.',
];

const lesson: SystemLesson = {
  chapters: [
    {
      id: 'drift',
      label: 'Odometry',
      title: (
        <>
          How far did the robot <em>really travel?</em>
        </>
      ),
      intro:
        'To brake in time, the robot needs to locate itself. Counting wheel turns to estimate distance is called odometry. Each step registers 0.50 m, but with 10% slip the robot covers only 0.45 m. A camera can also read numbered shelf tags, until a trolley gets in the way.',
      tryThis:
        'Replay with 10% slip. While the trolley hides the shelf tags, which observation still changes? Clear the view to compare.',
      Lab: Aisle,
      caption:
        'One-dimensional aisle. A camera reading of a known tag gives a noisy position. “Actual” comes from the simulator and stays hidden from the estimator. Step 0 is the known start.',
      takeaway:
        'Six steps lose 6 × 0.05 = 0.30 m to slip. The wheel estimate keeps drifting, while each visible tag gives a fresh, slightly noisy measurement. How much of that measurement should we trust?',
      explain: 'What does each sensor observe?',
      deeper: (
        <>
          <p>
            Wheel and joint encoders report the robot’s own motion, a form of
            proprioception. An inertial measurement unit (IMU) measures angular
            velocity and specific force. Integrating biased readings can also
            produce drift.
          </p>
          <p>
            An RGB camera records colour and can identify a shelf label. A depth
            image supplies distances across the image. LiDAR measures ranges
            along laser beams. Geometry helps place observations in a common
            frame, but repeated shelves and occlusion can still hide which shelf
            is which.
          </p>
          <p>
            Here 10% slip means the floor distance is 0.50 × 0.90 = 0.45 m per
            step. After 12 steps the wheel estimate is ahead by 0.60 m.
          </p>
        </>
      ),
    },
    {
      id: 'fusion',
      label: 'Kalman filter',
      title: (
        <>
          How much should one tag <em>change the estimate?</em>
        </>
      ),
      intro:
        'Keep the 10% slip. Add 0.50 m to the last estimate for the wheel prediction. When a tag appears, a Kalman filter moves that prediction partway towards the tag. The fraction it moves is called the gain. A gain of 0.5 splits the difference.',
      tryThis:
        'Step back to 8, then forward to 9. Before lowering tag noise to 0.05 m, predict whether a smaller estimated spread will mean a smaller actual miss.',
      Lab: Fusion,
      caption:
        'The green bar shows one estimated standard deviation (σ) on each side. Changing the assumed noise reruns all earlier updates on the same readings. We round only for display.',
      takeaway:
        'At step 9 the tag is behind the prediction, so the correction points back. Lowering assumed tag noise shrinks the estimated spread but increases the actual miss. What if a reading fits two places?',
      explain: 'How are the gain and uncertainty calculated?',
      deeper: (
        <>
          <p>
            Variance P is the square of the estimated spread. A minus
            superscript marks a prediction before the tag reading. We start at
            zero, add 0.50 m per step and increase uncertainty.
            <Equation>{String.raw`x^-=x+0.50,\quad P^-=P+0.08^2`}</Equation>
            Without a tag we keep this prediction. If a tag reports position z
            with noise spread σ, compare the two variances. This determines the
            gain K.
            <Equation>{String.raw`K=\frac{P^-}{P^-+\sigma^2}`}</Equation>
            <Equation>{String.raw`x=x^-+K(z-x^-)`}</Equation>
            <Equation>{String.raw`P=(1-K)P^-`}</Equation>
            Equal variances give a halfway correction.
          </p>
          <p>
            The scalar Gaussian model assumes unbiased, independent process and
            measurement noise. We deliberately violate that model with slip. The
            displayed uncertainty comes from the assumed model, while the actual
            miss uses simulator truth.
          </p>
        </>
      ),
    },
    {
      id: 'particles',
      label: 'Particle filter',
      title: (
        <>
          Can the average be <em>in the wrong place?</em>
        </>
      ),
      intro:
        'The robot restarts with no history. A beacon at 3 m reports a distance of 1.50 m but gives no direction. Both 3 − 1.50 and 3 + 1.50 fit. A particle filter keeps many candidate positions, called particles. The taller the bar, the better that position fits the reading.',
      tryThis:
        'Check the mean against the beacon reading. Add an independent tag that puts the robot near 4.50 m. Where do the resampled dots go?',
      Lab: Guesses,
      caption:
        'One filter update. Start with 25 equally weighted locations spaced 0.25 m apart. The bars rescale to their tallest weight. The tag has a fixed noise σ of 0.35 m.',
      takeaway:
        'The mean is 3 m, right at the beacon. There the distance would be zero. Keeping both clusters lets a second observation pick a side. So far we’ve trusted the map. Where did it come from?',
      explain: 'How does a weight turn into copies?',
      deeper: (
        <>
          <p>
            Each particle x predicts distance |x − 3|. Subtract the measured
            1.50 m to get residual e. Multiply its prior weight by{' '}
            <Equation
              inline
            >{String.raw`\exp(-\frac{e^2}{2\sigma^2})`}</Equation>
            . With a tag, multiply again using residual x − 4.50 and σ = 0.35 m.
            Divide by the sum of all weights to get probabilities.
          </p>
          <p>
            Lay intervals of those widths end to end from 0 to 1. Place 25
            evenly spaced marks at the midpoints of equal bins. Copy the
            particle under each mark. We fix this offset for replay. A
            systematic resampler typically randomises the first mark.
          </p>
          <p>
            In a running filter each copy would move according to a noisy motion
            model before the next reading. Few particles or an overconfident
            observation can erase a correct hypothesis.
          </p>
        </>
      ),
    },
    {
      id: 'slam',
      label: 'SLAM',
      title: (
        <>
          How can a return trip <em>repair a map?</em>
        </>
      ),
      intro:
        'Travel four metres out and four back. A wheel bias of +0.10 m means the readings are +1.10 m going out and −0.90 m coming back. The wheels say we’ve stopped 0.80 m from home. Recognising the starting spot tells us where we really ended. This is a loop closure.',
      tryThis:
        'Match the return to Start. Watch the shelf measured halfway through the trip move. Now force a match to the wrong shelf at 2 m.',
      Lab: Loop,
      caption:
        'A one-dimensional pose graph. The start is fixed. A match pins the endpoint exactly. Each wheel step receives equal weight. Bias adds to signed displacement in both directions.',
      takeaway:
        'Correcting the eight steps by −0.10 m each also moves the shelf seen at step four by −0.40 m. Updating the route and the map together is simultaneous localisation and mapping (SLAM). A false match distorts both. Now that we can locate the robot, who teaches it to steer?',
      explain: 'Why adjust all eight steps?',
      deeper: (
        <>
          <p>
            Take the signed wheel displacements d as given. Find positions x
            that minimise total squared disagreement between each inferred
            movement and the wheel reading, starting at zero.
            <Equation>{String.raw`\sum_{i=1}^8(x_i-x_{i-1}-d_i)^2`}</Equation>{' '}
            Without another constraint, summing the wheel readings fits every
            edge exactly.
          </p>
          <p>
            With an endpoint match, corrections must sum to matched position
            minus wheel endpoint. For equal weights their squared sum is
            smallest when every correction is identical. A 0.80 m excess means
            subtracting 0.10 m per edge. The shelf moves back 0.40 m because we
            observed it at step 4.
          </p>
          <p>
            We attach a single landmark to a corrected pose. Other maps store
            occupied cells or 3D points. Real systems must estimate noisy
            constraints and decide whether a proposed match is trustworthy.
          </p>
        </>
      ),
    },
  ],
  practice: (
    <>
      <p>
        A navigation stack can combine wheel encoders and an IMU for rapid
        motion updates, then use images or laser scans to correct drift. Express
        readings in compatible frames at compatible times. Feeding two estimates
        based on the same image into an independent-noise model can count the
        same evidence twice.
      </p>
      <p>
        These four experiments isolate different parts of estimation. They use
        synthetic observations and known correspondences. They omit image
        processing, orientation uncertainty and sensor calibration.
      </p>
    </>
  ),
  sources: [
    [
      'Hauser · Robot sensors and actuators',
      'https://motion.cs.illinois.edu/RoboticSystems/AnatomyOfARobot.html',
    ],
    [
      'Kalman · A new approach to linear filtering and prediction problems',
      'https://www.cs.yale.edu/homes/yry/readings/general/Kalman1960.pdf',
    ],
    [
      'Welch & Bishop · An introduction to the Kalman filter',
      'https://cecas.clemson.edu/~ahoover/ece854/refs/kalman_intro.pdf',
    ],
    [
      'Fox et al. · Monte Carlo localization',
      'https://cdn.aaai.org/AAAI/1999/AAAI99-050.pdf',
    ],
    [
      'Grisetti et al. · A tutorial on graph-based SLAM',
      'https://www.ipb.uni-bonn.de/wp-content/papercite-data/pdf/grisetti10titsmag.pdf',
    ],
  ],
};
export default lesson;
