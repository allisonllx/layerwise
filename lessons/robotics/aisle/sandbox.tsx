/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import type { SystemLesson } from '../../systems/types';
import { Range, Choice } from '../../systems/controls';
import { Pair } from '../ui';
import { defaults, evaluate, examples, fit, ideal } from './model';
import { Replay, ResultLine, fixed } from './view';
import { evaluationSources } from './robot-evaluation';

const challenges = ['Drift', 'Blind corner', 'Wide load'] as const;
type Challenge = (typeof challenges)[number];

function Delivery({ challenge }: { challenge: Challenge }) {
  const [horizon, setH] = useState(challenge === 'Blind corner' ? 1 : 8);
  const [execution, setExec] = useState<'Commit' | 'Replan'>(
    challenge === 'Drift' ? 'Commit' : 'Replan',
  );
  const [type, setType] = useState<'Fitted' | 'Ideal'>('Fitted');
  const [bias, setBias] = useState(challenge === 'Drift' ? 6 : 0);
  const [noise, setNoise] = useState(challenge === 'Wide load' ? 12 : 0);
  const [layout, setLayout] = useState<'Centre' | 'Offset' | 'Wide' | 'Clear'>(
    challenge === 'Wide load' ? 'Wide' : 'Centre',
  );
  const [goal, setGoal] = useState(0);
  const [surface, setSurface] = useState<'Library' | 'Ideal'>('Library');
  const [seed, setSeed] = useState(1);
  const [stress, setStress] = useState(false);
  const [guard, setGuard] = useState(false);
  const learned = fit(examples(bias / 100));
  const cfg = {
    ...defaults,
    guard,
    horizon,
    seed,
    feedback: execution === 'Replan',
    noise: noise / 100,
    goal: goal / 100,
    spread: stress ? 0.05 : 0,
    actual: surface === 'Ideal' ? ideal : defaults.actual,
    model: type === 'Ideal' ? ideal : learned,
    trolley: layout === 'Clear' ? null : layout === 'Offset' ? 0.45 : 0,
    radius: layout === 'Wide' ? 0.82 : 0.6,
  };
  const { outcomes } = evaluate({ ...cfg, seed: 1 }, 40);
  return (
    <div className="sys-stack">
      <Pair>
        <Range
          label="Plan ahead"
          min={1}
          max={16}
          unit={horizon === 1 ? ' move' : ' moves'}
          value={horizon}
          onChange={setH}
        />
        <Choice
          label="Execution"
          options={['Commit', 'Replan']}
          value={execution}
          onChange={setExec}
        />
      </Pair>
      <p className="sys-caption">
        Each move advances 50 cm.{' '}
        {execution === 'Replan'
          ? 'Take the first move, then look again.'
          : 'Follow the entire plan before looking again.'}{' '}
        {challenge === 'Blind corner' ? (
          <>
            From the start you can see {fixed(horizon * 0.5)} m ahead.{' '}
            {horizon < 6
              ? 'At x = 2 m the trolley is two moves away. How much time will the robot have to turn?'
              : 'The first forecast already reaches the trolley.'}
          </>
        ) : challenge === 'Drift' ? (
          <>
            Over {horizon} {horizon === 1 ? 'move' : 'moves'} without
            correction, the model’s sideways error would be{' '}
            {fixed(horizon * (cfg.model.drift - cfg.actual.drift))} m at zero
            steering.
          </>
        ) : (
          <>
            Compare all 40 attempts below. Changing the seed changes only the
            replay.
          </>
        )}
      </p>
      <Replay key={JSON.stringify(cfg)} cfg={cfg} />
      <Pair>
        <Choice
          label="Predictor"
          options={['Fitted', 'Ideal']}
          value={type}
          onChange={setType}
        />
        {type === 'Fitted' ? (
          <Range
            label="Log offset"
            min={-8}
            max={8}
            value={bias}
            unit=" cm"
            onChange={setBias}
          />
        ) : (
          <p className="sys-caption">
            Ideal assumes each 10 cm command moves the robot 10 cm, with no
            drift.
          </p>
        )}
      </Pair>
      <details className="sys-investigate">
        <summary>Aisle, sensors and safeguards</summary>
        <div className="sys-stack">
          <Choice
            label="Trolley"
            options={['Centre', 'Offset', 'Wide', 'Clear']}
            value={layout}
            onChange={setLayout}
          />
          <Pair>
            <Range
              label="Shelf y"
              min={-100}
              max={100}
              step={10}
              unit=" cm"
              value={goal}
              onChange={setGoal}
            />
            <Choice
              label="Actual drive"
              options={['Library', 'Ideal']}
              value={surface}
              onChange={setSurface}
            />
            <Range
              label="Sensor error ±"
              min={0}
              max={30}
              unit=" cm"
              value={noise}
              onChange={setNoise}
            />
            <Range
              label="Replay seed"
              min={1}
              max={40}
              value={seed}
              onChange={setSeed}
            />
          </Pair>
          <div className="sys-stack">
            <label>
              <input
                type="checkbox"
                checked={stress}
                onChange={(e) => setStress(e.target.checked)}
              />{' '}
              Stress-test drift at ±5 cm per move
            </label>
            <label>
              <input
                type="checkbox"
                checked={guard}
                onChange={(e) => setGuard(e.target.checked)}
              />{' '}
              Stop with a 12 cm lateral margin
            </label>
          </div>
        </div>
      </details>
      <div>
        <b>Full runs · seed {seed}</b>
        <ResultLine label="Commit" cfg={{ ...cfg, feedback: false }} />
        <ResultLine label="Replan" cfg={{ ...cfg, feedback: true }} />
        <ResultLine
          label={type === 'Ideal' ? 'Try fitted' : 'Try ideal'}
          cfg={{ ...cfg, model: type === 'Ideal' ? learned : ideal }}
        />
        <p className="sys-caption">
          The third run keeps {execution} and swaps only the predictor. Ideal
          assumes a gain of 1 and zero drift. Fitted expects{' '}
          {fixed(learned.gain)} times the command plus{' '}
          {Math.round(learned.drift * 100)} cm per move. The {surface} drive
          gives {fixed(cfg.actual.gain)} times the command plus{' '}
          {Math.round(cfg.actual.drift * 100)} cm.
        </p>
        <p className="sys-caption">
          The planner ranks clear routes by predicted shelf gap plus steering
          cost. A delivery counts only if the actual gap at 8 m is at most 20
          cm.
        </p>
      </div>
      {noise > 0 && (
        <div className="sys-result">
          <b>
            {outcomes.Delivered}/40 deliveries · {execution}
          </b>
          <p>
            Seeds 1–40 · {outcomes.Contact} contacts · {outcomes['Guard stop']}{' '}
            guard stops · {outcomes.Missed} misses · {outcomes['No route']}{' '}
            without route
          </p>
        </div>
      )}
    </div>
  );
}

function Sandbox() {
  const [challenge, choose] = useState<Challenge>('Drift');
  const [reset, setReset] = useState(0);
  return (
    <div className="sys-stack">
      <Choice
        label="Start a challenge"
        options={challenges}
        value={challenge}
        onChange={(v) => {
          choose(v);
          setReset((n) => n + 1);
        }}
      />
      <p className="sys-caption">
        {challenge === 'Drift'
          ? 'Try four moves, then eight. Which execution rule recovers from a biased prediction?'
          : challenge === 'Blind corner'
            ? 'Can you see the trolley early enough to steer around it? Raise the horizon one move at a time.'
            : 'Open Aisle, sensors and safeguards. Enable the 12 cm stop first, then stress-test drift too. How many deliveries return?'}
      </p>
      <Delivery key={reset} challenge={challenge} />
      <button onClick={() => setReset((n) => n + 1)}>Reset challenge</button>
    </div>
  );
}

const lesson: SystemLesson = {
  chapters: [
    {
      id: 'delivery',
      label: 'Delivery challenge',
      title: (
        <>
          How far ahead <em>should you plan?</em>
        </>
      ),
      intro:
        'Get the book to the green shelf at 8 m. Finish within 20 cm of its centre without touching a wall or the trolley. Commit executes the whole forecast before looking again. Replan takes one step and measures again. Both choose among the same five routes.',
      tryThis:
        'In Drift, keep eight moves and change Commit to Replan. In Blind corner, find the shortest forecast that works. In Wide load, aim for zero contacts while still delivering books.',
      Lab: Sandbox,
      caption:
        'Local simulation. Each change resets the replay. Solid line for travel, dashes for the chosen forecast and dots for other proposals. The centre of the icon determines contact.',
      takeaway:
        'In the starting challenges, one more move of foresight solves Blind corner, fresh readings rescue Drift, and a wider turn helps Wide load. Try changing the floor or shelf. Which assumption behind your best plan breaks first?',
      explain: 'What runs behind the controls?',
      deeper: (
        <>
          <p>
            Each move advances 0.5 m along x. The command a is limited to ±0.5 m
            sideways. The library drive shifts y by 0.8a + 0.04 m. Ideal shifts
            it by a. Fitted uses{' '}
            <a href="/robotics/world-models#dynamics">five simulated records</a>
            . The log offset affects the fit alone. The planner knows the map
            and x, but only sees y through uniform bounded noise.
          </p>
          <p>
            Direct aims at the shelf. Four alternatives pass the trolley above
            or below at offsets of 0.86 or 1.32 m, then return. Reject predicted
            contact and minimise final lateral gap + 0.2 × total absolute
            steering. With stress testing we take the worst of three drift
            cases. If every proposal fails, the base stops. See{' '}
            <a href="/robotics/planning#paths">candidate paths</a>.
          </p>
          <p>
            In the starting Drift challenge, “Try ideal” still drives on the
            library floor. After eight moves the robot is 100.8 cm above the
            centre. Ideal plans to steer back by 100.8 cm over the last eight
            moves. The actual final offset is 100.8 − 0.8 × 100.8 + 8 × 4 =
            52.16 cm, outside the 20 cm target. Select Ideal for both predictor
            and drive to test the same trip with matching assumptions.
          </p>
          <p>
            The trolley spans x = 3 to 4 m with a lateral half-width of 0.60 m
            (Wide 0.82 m). Offset moves its centre up 0.45 m. Walls sit at y =
            ±2 m. Clearance is included. The optional monitor knows the true
            next sweep and can stop instantly. This is an idealisation, with no
            inertia, latency, moving hazards or physical safety guarantee.
          </p>
        </>
      ),
    },
  ],
  practice: (
    <>
      <p>
        With a horizon of 16, Commit is open-loop for the whole trip. Try Ideal
        on an ideal drive and compare it with a fit from another floor. Now
        switch to the library drive. Which model transfers?
      </p>
      <p>
        For a final test, turn on sensor error. Find a setting that succeeds on
        the replay and fails on other seeds. Use the{' '}
        <a href="/robotics/robot-evaluation#trials">evaluation lesson</a> to
        interpret that difference.
      </p>
    </>
  ),
  sources: [
    ['DINO-WM · Goal-conditioned search', 'https://arxiv.org/abs/2411.04983'],
    [
      'PETS · Dynamics uncertainty in planning',
      'https://arxiv.org/abs/1805.12114',
    ],
    ...evaluationSources,
  ],
};
export default lesson;
