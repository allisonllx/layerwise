/* eslint-disable nextjs/no-html-link-for-pages */
import { Equation } from '../../../components/equation';
import { useState } from 'react';
import type { SystemLesson } from '../../systems/types';
import { Choice, Range } from '../../systems/controls';
import { Pair } from '../ui';
import { defaults, evaluate } from './model';
import { Replay, ResultLine, pct } from './view';

const rooms = {
  Familiar: { ...defaults, noise: 0.12 },
  'Wider load': { ...defaults, noise: 0.12, radius: 0.82 },
  'New floor': {
    ...defaults,
    noise: 0.12,
    actual: { gain: 0.5, drift: -0.06 },
  },
};

function Shift() {
  const [room, setRoom] = useState<keyof typeof rooms>('Familiar');
  const [seed, setSeed] = useState(1);
  const cfg = { ...rooms[room], seed };
  return (
    <div className="sys-stack">
      <Choice
        label="Test condition"
        options={['Familiar', 'Wider load', 'New floor']}
        value={room}
        onChange={setRoom}
      />
      <Range
        label="Sensor seed"
        min={1}
        max={20}
        value={seed}
        onChange={setSeed}
      />
      <p className="sys-caption">
        To pass the trolley, stay more than {Math.round(cfg.radius * 100)} cm
        from its centreline.{' '}
        {room === 'New floor'
          ? 'A 25 cm command now gives 0.5 × 25 − 6 = 6.5 cm. The planner still expects 24 cm.'
          : 'A 25 cm command gives 0.8 × 25 + 4 = 24 cm, as predicted.'}
      </p>
      <Replay cfg={cfg} key={room + seed} initial={5} />
      <div>
        {Object.entries(rooms).map(([name, settings]) => (
          <ResultLine key={name} cfg={{ ...settings, seed }} label={name} />
        ))}
      </div>
    </div>
  );
}

function Trials() {
  const [room, setRoom] = useState<keyof typeof rooms>('New floor');
  const [n, setN] = useState(10);
  const [noise, setNoise] = useState(12);
  const cfg = { ...rooms[room], noise: noise / 100 };
  const { outcomes, trials, interval } = evaluate(cfg, n);
  return (
    <div className="sys-stack">
      <Choice
        label="Test condition"
        options={['Familiar', 'Wider load', 'New floor']}
        value={room}
        onChange={setRoom}
      />
      <Pair>
        <Range
          label="Runs"
          min={5}
          max={100}
          step={5}
          value={n}
          onChange={setN}
        />
        <Range
          label="Sensor error ±"
          min={0}
          max={30}
          value={noise}
          onChange={setNoise}
          unit=" cm"
        />
      </Pair>
      <div className="aisle-trials" aria-hidden="true">
        {trials.map((v, i) => (
          <span
            key={i}
            title={`Seed ${i + 1} · ${v}`}
            data-pass={v === 'Delivered'}
          >
            {v === 'Delivered'
              ? '✓'
              : v === 'Contact'
                ? '×'
                : v === 'Missed'
                  ? 'M'
                  : '–'}
          </span>
        ))}
      </div>
      <p className="sys-caption">
        ✓ Delivered {outcomes.Delivered} · × Contact {outcomes.Contact} · M
        Missed {outcomes.Missed} · – No route {outcomes['No route']}
      </p>
      {noise > 0 && (
        <>
          <p className="sys-caption">
            0% to 100% · the mark shows the delivery rate. The band shows
            uncertainty from using just {n} trials.
          </p>
          <div className="aisle-scale" aria-hidden="true">
            <span
              style={{
                left: pct(interval[0]),
                width: pct(interval[1] - interval[0]),
              }}
            />
            <b style={{ left: pct(outcomes.Delivered / n) }} />
          </div>
        </>
      )}
      <div className="sys-result">
        <b>
          {outcomes.Delivered} of {n} deliveries · {pct(outcomes.Delivered / n)}
        </b>
        <p>
          {noise
            ? `Approximate 95% Wilson interval · ${pct(interval[0])} to ${pct(interval[1])}`
            : 'With noise off every seed repeats the same run. There is no sampling uncertainty in this fixed case.'}
        </p>
      </div>
    </div>
  );
}

function Guard() {
  const [mode, setMode] = useState<'Off' | 'On'>('Off');
  const [risk, setRisk] = useState<'One model' | 'Three models'>('One model');
  const cfg = {
    ...rooms['Wider load'],
    guard: mode === 'On',
    spread: risk === 'One model' ? 0 : 0.05,
  };
  const { outcomes } = evaluate(cfg, 40);
  return (
    <div className="sys-stack">
      <Pair>
        <Choice
          label="Monitor"
          options={['Off', 'On']}
          value={mode}
          onChange={setMode}
        />
        <Choice
          label="Planner"
          options={['One model', 'Three models']}
          value={risk}
          onChange={setRisk}
        />
      </Pair>
      <Replay cfg={cfg} key={mode + risk} initial={4} />
      <div className="sys-result">
        <b>40 trials · {outcomes.Delivered} deliveries</b>
        <p>
          {outcomes.Contact} contacts · {outcomes['Guard stop']} guard stops ·{' '}
          {outcomes['No route']} without route · {outcomes.Missed} misses
        </p>
      </div>
    </div>
  );
}
export const evaluationSources: [string, string][] = [
  [
    'SIMPLER · Comparing simulation with robot manipulation',
    'https://arxiv.org/abs/2405.05941',
  ],
  [
    'What Are We Actually Benchmarking in Robot Manipulation? · preprint',
    'https://arxiv.org/abs/2606.04233',
  ],
  [
    'NIST Technical Note 2119 · Wilson intervals, §2.3',
    'https://nvlpubs.nist.gov/nistpubs/TechnicalNotes/NIST.TN.2119.pdf',
  ],
  [
    'Run Time Assurance · Safety filtering and its assumptions',
    'https://arxiv.org/abs/2110.03506',
  ],
];
const lesson: SystemLesson = {
  chapters: [
    {
      id: 'shift',
      label: 'Held-out aisles',
      title: (
        <>
          Would it work in <em>another library?</em>
        </>
      ),
      intro: (
        <>
          Agree on the test before watching the run. The robot must reach x = 8
          m within 20 cm of the shelf’s centre without contact. Reset the log
          offset to zero and freeze the planner from{' '}
          <a href="/robotics/planning#replan">the last delivery</a>. Now change
          the clearance it needs or the way its wheels respond.
        </>
      ),
      tryThis:
        'With seed 1, switch to Wider load. Play past the trolley. Why can a route that looks clear still make contact?',
      Lab: Shift,
      caption:
        'Paired simulator runs use the same sequence of sideways sensor errors, uniform within ±12 cm. The ring marks the reading. The true position drives the score.',
      takeaway:
        'The map may be right while the position estimate is wrong. Extra clearance for a wide load can turn a small localisation error into contact.',
      explain: 'What is held fixed in each test?',
      deeper: (
        <>
          <p>
            The planner knows the mapped trolley’s forbidden half-width, 0.60 m
            normally and 0.82 m for the wider load. Only lateral clearance at
            the trolley changes. For New floor the actual gain changes from 0.8
            to 0.5 and drift from +4 to −6 cm. The fitted model remains fixed.
          </p>
          <p>
            Use the same test split for all policies. Hold out whole object
            families, rooms and robot bodies. Changing camera angle or gripper
            limits probes different assumptions. Once you tune on a failure,
            reserve fresh cases for the final estimate, as in{' '}
            <a href="/training/evaluation#audit">Testing the reward</a>.
          </p>
          <p>
            SIMPLER paired simulated and real manipulation evaluations and
            studied control and appearance gaps. Ranking agreement in tested
            settings cannot validate a new robot or library. A physical
            evaluation needs independently observed outcomes and its own
            constraints.
          </p>
        </>
      ),
    },
    {
      id: 'trials',
      label: 'Success rates',
      title: (
        <>
          What does a <em>perfect run</em> prove?
        </>
      ),
      intro:
        'One replay tells you what happened under one sequence of sensor errors. Repeat the delivery with fresh errors and keep every attempt in the denominator, including stops. The interval shows how precisely that sample estimates success under the chosen conditions.',
      tryThis:
        'Try five runs on the familiar floor, then a hundred. Keep the count fixed and change the test condition.',
      Lab: Trials,
      caption:
        'Seeds 1 through N. Increasing N keeps earlier trials. The interval treats the pseudorandom draws as independent, identically distributed trials of a fixed policy.',
      takeaway:
        'More runs narrow sampling uncertainty. They cannot reveal a class of objects or a floor you never included.',
      explain: 'How is this interval calculated?',
      deeper: (
        <>
          <p>
            Divide deliveries by attempts n to get the observed share p. For a
            95% interval, take z = 1.96 from the standard normal distribution
            and set u = z²/n. The Wilson interval adjusts the centre toward 50%
            when samples are small.
            <Equation>{String.raw`c=\frac{p+u/2}{1+u}`}</Equation>
            Subtract and add this half-width to get the endpoints.
            <Equation>{String.raw`h=\frac{z}{1+u}\sqrt{\frac{p(1-p)+u/4}{n}}`}</Equation>
            Even 5 out of 5 gives a lower endpoint of about 57%.
          </p>
          <p>
            Over repeated samples, approximately 95% of intervals from this
            procedure should cover the true success probability under the
            sampling assumptions. Correlated retries, selective reporting and
            changing the test conditions can break that interpretation.
          </p>
          <p>
            Record the policy version, trial generator, seeds, stop rules and
            every failure category. Compare with{' '}
            <a href="/safety/evaluations#uncertainty">AI safety evaluations</a>{' '}
            for a one-sided bound after zero observed failures.
          </p>
        </>
      ),
    },
    {
      id: 'guard',
      label: 'Runtime checks',
      title: (
        <>
          Who can <em>stop the robot?</em>
        </>
      ),
      intro:
        'Return to the wider load and ±12 cm sensor noise. The robot replans at each step, looking up to eight moves ahead. Give an independent monitor the power to veto a risky move. Here it knows the true next segment and stops before that segment touches a widened boundary. A stopped robot avoids contact but leaves the book undelivered.',
      tryThis:
        'Switch on the monitor. Watch the first delivery, then compare the 40-run totals. Can checking three drifts recover deliveries?',
      Lab: Guard,
      caption:
        'Idealised monitor with exact one-step knowledge, 12 cm of extra lateral margin and an instant stop. The replay shows seed 1. Totals cover seeds 1–40.',
      takeaway:
        'Count contact, refusal and success separately. A monitor that always stops can pass a contact-only test while delivering nothing.',
      explain: 'Which assumption is doing the work?',
      deeper: (
        <>
          <p>
            The guard checks the entire next segment against the known map
            before moving. Instant stopping and perfect knowledge of the actual
            drive make this possible here. A real monitor must account for
            measurement error, braking distance, delays and hazards that can
            move after the robot stops.
          </p>
          <p>
            The three-model planner checks the chosen drive and two drift
            perturbations of ±5 cm per step. That can give the guard less work.
            Neither a few samples nor a simulated veto establishes physical
            safety. See{' '}
            <a href="/safety/ai-control#monitor">trusted monitoring</a> for a
            related separation of proposal and oversight.
          </p>
        </>
      ),
    },
  ],
  practice: (
    <>
      <p>
        Define a delivery, a failure and an intervention before comparing
        strategies. Report outcomes by room and robot, with uncertainty. A
        single average can hide concentrated failure.
      </p>
      <p>
        Now combine the model, planning horizon, sensing and runtime check in
        the sandbox.
      </p>
    </>
  ),
  sources: evaluationSources,
};
export default lesson;
