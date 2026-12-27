/* eslint-disable nextjs/no-html-link-for-pages */
import { Equation } from '../../../components/equation';
import { useState } from 'react';
import type { Story, SystemLesson } from '../../systems/types';
import type { Question } from '../../../components/prediction';
import { Range, Choice, Playback } from '../../systems/controls';
import { Robot } from '../ui';
import { aggregate, drive, ensemble, moves, recovery, straight } from './model';

function sign(n: number) {
  return n > 0 ? '+' + n : n.toString().replace('-', '−');
}

function Aisle({ path }: { path: number[] }) {
  const current = path.length - 1;
  const x = (i: number) => 32 + 37 * i;
  const y = (d: number) => 98 - 1.48 * d;
  return (
    <svg
      className="rlearn-scene"
      viewBox="0 0 360 196"
      // eslint-disable-next-line jsx-a11y/prefer-tag-over-role -- Interactive inline SVG.
      role="img"
      aria-label={
        'Aisle, step ' +
        current +
        '. Signed offsets in centimetres from the centre are ' +
        path.join(', ')
      }
    >
      {[0, 178].map((top) => (
        <g key={top} transform={'translate(0 ' + top + ')'}>
          <rect width="360" height="18" rx="4" fill="var(--soft)" />
          {Array.from({ length: 36 }, (_, i) => (
            <rect
              x={4 + i * 9.8}
              y={(i % 3) + 2}
              key={i}
              width="7"
              height={14 - (i % 3)}
              rx="1.5"
              fill={
                [
                  'var(--teal)',
                  'var(--teal)',
                  'var(--golden)',
                  'var(--accent)',
                ][i % 4]
              }
              opacity={0.38 + (i % 3) * 0.16}
            />
          ))}
        </g>
      ))}
      <path
        d="M16 98H344"
        stroke="var(--muted)"
        strokeDasharray="5 4"
        strokeWidth="1.5"
      />
      {Array.from({ length: moves + 1 }, (_, i) => (
        <path key={i} d={'M' + x(i) + ' 92v12'} stroke="var(--muted)" />
      ))}
      <g fill="var(--muted)" fontSize="13">
        <text x="15" y="40">
          +y ↑
        </text>
        <text x="15" y="163">
          −y ↓
        </text>
      </g>
      <polyline
        points={path.map((d, i) => x(i) + ',' + y(d)).join(' ')}
        strokeWidth="3"
        fill="none"
        stroke="var(--teal)"
        strokeLinejoin="round"
      />
      {path.slice(0, -1).map((d, i) => (
        <circle
          key={i}
          cx={x(i)}
          cy={y(d)}
          r="3"
          fill="var(--paper)"
          stroke="var(--teal)"
          strokeWidth="2"
        />
      ))}
      <Robot x={x(current)} y={y(path[current])} size={28} />
    </svg>
  );
}

const collections = ['None', '+2 only', '+2 then −2'] as const;
const logs = ['Straight run', 'Recoveries too'] as const;

function Steering({ dagger = false }: { dagger?: boolean }) {
  const [drift, setDrift] = useState(2);
  const [frame, seek] = useState(5);
  const [log, setLog] = useState<(typeof logs)[number]>('Straight run');
  const [collection, setCollection] =
    useState<(typeof collections)[number]>('+2 only');
  const data = dagger
    ? aggregate(collections.indexOf(collection))
    : log === 'Straight run'
      ? straight
      : recovery;
  const { path, steps, mae } = drive(data, drift);
  const step = steps[Math.max(0, frame - 1)];
  return (
    <div className="sys-stack">
      {dagger ? (
        <Choice
          label="Extra runs to label · drift in cm per step"
          options={collections}
          value={collection}
          onChange={setCollection}
        />
      ) : (
        <Choice
          label="Demonstrations"
          options={logs}
          value={log}
          onChange={setLog}
        />
      )}
      <div className="rlearn-row">
        {dagger ? (
          <span>
            {data.length - 1} new labels · offsets{' '}
            {sign(Math.min(...data.map((p) => p.y)))} to{' '}
            {sign(Math.max(...data.map((p) => p.y)))} cm
          </span>
        ) : (
          <span>Examples (offset → steer) in cm</span>
        )}
        <b>
          {dagger
            ? '1 original'
            : data.map((p) => sign(p.y) + ' → ' + sign(p.a)).join('  ·  ')}
        </b>
      </div>
      {dagger && data.length > 1 && (
        <details className="sys-investigate">
          <summary>Inspect the driver’s labels</summary>
          {Array.from({ length: (data.length - 1) / moves }, (_, run) => (
            <p key={run} className="sys-caption">
              Run {run + 1} · offset → steer (cm)
              <br />
              {data
                .slice(1 + run * moves, 1 + (run + 1) * moves)
                .map((p) => sign(p.y) + ' → ' + sign(p.a))
                .join('  ·  ')}
            </p>
          ))}
        </details>
      )}
      <Range
        label="Test drift per step"
        value={drift}
        min={-5}
        max={5}
        unit=" cm"
        onChange={setDrift}
      />
      <Aisle path={path.slice(0, frame + 1)} />
      <Playback frame={frame} onChange={seek} max={moves} delay={850} />
      <div className="sys-result" aria-live="polite">
        <b>Offset {sign(path[frame])} cm</b> · {frame}{' '}
        {frame === 1 ? 'move' : 'moves'} · training error {mae} cm
        <br />
        {frame === 0 ? (
          'Start on the dashed line. Take one step to see which example the robot uses.'
        ) : (
          <>
            At {sign(step.y)} cm, the nearest example ({sign(step.row.y)} cm)
            gave a {sign(step.row.a)} cm move. Drift added {sign(drift)} cm.
            <br />
            Next offset · ({sign(step.y)}) + ({sign(step.row.a)}) + (
            {sign(drift)}) = {sign(path[frame])} cm.
          </>
        )}
      </div>
    </div>
  );
}

function Corrections() {
  return <Steering dagger />;
}

const changes = ['Target moves', 'One bad reading'] as const;
function Chunks() {
  const [frame, seek] = useState(2);
  const [change, setChange] =
    useState<(typeof changes)[number]>('Target moves');
  const [decay, setDecay] = useState(0);
  const series = ensemble(change === 'One bad reading', decay);
  const { command, weights } = series[frame];
  const target = change === 'Target moves' && frame >= 2 ? -4 : 0;
  return (
    <div className="sys-stack">
      <Choice
        label="What happens at tick 3?"
        options={changes}
        value={change}
        onChange={setChange}
      />
      <Range
        label="Weight older plans more"
        value={decay}
        min={0}
        max={2}
        step={0.1}
        onChange={setDecay}
      />
      <table className="rlearn-grid">
        <caption>Planned target in cm · read down one column</caption>
        <thead>
          <tr>
            <th scope="col">Tick</th>
            {series.map((_, i) => (
              <th
                scope="col"
                key={i}
                aria-current={frame === i ? 'step' : undefined}
              >
                {i + 1}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {series.map(({ row }, i) => (
            <tr key={i}>
              <th scope="row">Plan {i + 1}</th>
              {row.map((v, t) => (
                <td
                  key={t}
                  data-vote={v !== null && frame === t}
                  data-plan={v !== null}
                >
                  {v !== null ? sign(v) : '·'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <Playback frame={frame} onChange={seek} max={series.length - 1} />
      <div className="sys-result" aria-live="polite">
        Tick {frame + 1} · votes from oldest to newest
        <br />
        {weights
          .map(
            (w, i) =>
              (w * 100).toFixed(1) + '% × (' + series[frame].votes[i] + ')',
          )
          .join(' + ')}
        <br />
        <strong>Target position {command.toFixed(2)} cm</strong> · true target{' '}
        {sign(target)} cm
      </div>
    </div>
  );
}

export const story: Story = {
  title: (
    <>
      Will a perfect copy <em>stay on the line?</em>
    </>
  ),
  setup:
    'A librarian drives straight down the centre of an aisle. The robot copies every steering command perfectly. Its wheels drift 2 cm towards the top shelf on each move. The only instruction it learnt was “go straight”. Where will it be after eight moves?',
  options: ['Still on the centre line', '16 cm above the line'],
  responses: [
    'Going straight adds no sideways correction. The offset grows from 2 cm to 4 cm and keeps growing. The driver never had to show how to get back.',
    'Eight small slips add up to 8 × 2 = 16 cm. The robot copied the commands perfectly. Which extra example could keep the next slip from making things worse?',
  ],
  Visual: ({ choice }) => (
    <div>
      <Aisle path={choice === null ? [0] : drive(straight, 2).path} />
      <p className="sys-caption">
        {choice === null
          ? 'Start at the first mark. Each gap is one move.'
          : 'Dashed line · driver. Solid line · robot. Each dot marks a step.'}
      </p>
    </div>
  ),
};
export const transfer: Question = [
  'A different controller has three equally trusted targets for the same tick. Two plans say +6 cm, the newest says −3 cm. Which lane position does their vote request?',
  ['+3 cm', '+6 cm', '−3 cm'],
  0,
  'Each plan gets one vote. The mean is (6 + 6 − 3) ÷ 3 = 3 cm. A new reading can change the command immediately without replacing the older plans.',
];

const lesson: SystemLesson = {
  chapters: [
    {
      id: 'cloning',
      label: 'Behaviour cloning',
      title: (
        <>
          Why can a perfect copy <em>drift away?</em>
        </>
      ),
      intro:
        'The librarian drives by remote control, or teleoperation. We record pairs such as “2 cm above centre → steer 2 cm down”. Learning a rule for choosing moves from these examples is behaviour cloning. Our rule, called a policy, finds the closest recorded offset and copies its move.',
      tryThis:
        'With drift at +2 cm, go to the end of Straight run. Switch to Recoveries too. Compare the final offset and the training error.',
      Lab: Steering,
      caption:
        'Synthetic steering log. Each move goes 25 cm forward. The dashed line is the centre. Training error is the mean absolute steering error on logged examples.',
      takeaway:
        'Both policies copy every example perfectly. Only one knows to steer −2 cm at +2 cm. That cancels the next slip and holds the offset at 2 cm. How could we find the missing examples ourselves?',
      explain: 'How does a good fit hide a bad drive?',
      deeper: (
        <>
          <p>
            We use centimetres to make the offsets easy to compare. The robot
            knows its offset y exactly. Each step gives y′ = y + a + d, where a
            is the copied sideways command and d is a constant test drift. All
            straight demonstrations reduce to one distinct pair (0, 0).
          </p>
          <p>
            With d = 2, eight moves without correction leave the robot 16 cm off
            centre. Add the pair (+2, −2) and it stays at +2 after the first
            move. We break ties in log order. The command limit is 4 cm, so try
            a drift of 5. Even expert labels cannot overcome that bias.
          </p>
          <p>
            This is distribution shift. The robot’s actions help determine its
            next inputs. Our drift persists at every step. A single push with no
            further drift would leave the straight clone off centre without
            making the error grow.
          </p>
        </>
      ),
    },
    {
      id: 'dagger',
      label: 'DAgger',
      title: (
        <>
          Which mistakes should <em>the driver label?</em>
        </>
      ),
      intro:
        'Let the clone drive in simulation. It visits 0, +2, +4 cm and so on. Ask the librarian how to steer at each of those offsets. Each answer is a label. Keep the old examples, add these labels and learn the rule again. Repeating this process is Dataset Aggregation (DAgger).',
      tryThis:
        'Compare None and +2 only. Reverse the test drift to −2 cm. Now add a second run in that direction.',
      Lab: Corrections,
      caption:
        'Eight expert labels per extra run, one before each move. An idealised driver requests a return to centre, capped at 4 cm. The driver never takes over during collection.',
      takeaway:
        'At −2 cm the nearest offset from the first run is 0, so the robot keeps going straight. The second run adds the missing −2 → +2 correction. We’ve taught it one move at a time. Could the driver show it a sequence instead?',
      explain: 'What exactly enters the dataset?',
      deeper: (
        <>
          <p>
            The first clone visits 0, 2, 4, …, 14 cm before its eight moves. We
            save the teacher’s requested moves 0, −2, −4, …, −4. Copying the
            clone’s own commands would reinforce the original mistake. Refit by
            adding the labelled points to the nearest-neighbour lookup.
          </p>
          <p>
            The next collection pass uses that updated policy with the opposite
            drift. Test drift changes only the evaluation run. DAgger can also
            mix in expert control during training. On hardware, prevent
            dangerous states from being reached in the first place.
          </p>
        </>
      ),
    },
    {
      id: 'chunks',
      label: 'Action chunks',
      title: (
        <>
          Which plan gets to <em>steer now?</em>
        </>
      ),
      intro:
        'Now ask for a lane position to aim for. A plan lists targets for the next three ticks, starting now. This sequence is an action chunk. Action Chunking with Transformers (ACT) learns to predict chunks. Request one every tick and the plans overlap. Which one should we trust when the reading changes?',
      tryThis:
        'At tick 3, favour older plans. Step forward twice. Switch to one bad reading and check how long its effect lasts.',
      Lab: Chunks,
      caption:
        'Each row repeats the latest reading for three ticks. Read down the highlighted column to find the plans that can vote. Zero is a target and a dot means no vote. The example uses scripted readings.',
      takeaway:
        'At tick 3, equal votes give (0 + 0 − 4) ÷ 3 ≈ −1.33 cm. Blending plans for the same instant is temporal ensembling. It softens a bad reading but can delay a real correction. How should we judge the whole trip?',
      explain: 'How does ACT train and combine plans?',
      deeper: (
        <>
          <p>
            The action has changed from a sideways increment to an absolute
            setpoint for a <a href="/robotics/control">controller</a>. The
            reading switches from 0 to −4 cm, either for good or for one tick.
            Plan i covers ticks i through i + 2. At tick 3, only plans 1–3 can
            vote. Equal weights give (0 + 0 − 4) / 3 ≈ −1.33 cm.
          </p>
          <p>
            Let m be the slider setting for how strongly to favour older plans.
            ACT numbers available votes from i = 0 for the oldest, assigns an
            unnormalised vote of exp(−mi), then divides each vote by the total.
            <Equation>{String.raw`w_i=\frac{e^{-mi}}{\sum_j e^{-mj}}`}</Equation>{' '}
            This favours earlier estimates when m is positive. Larger m can
            postpone a sudden change until an old plan expires.
          </p>
          <p>
            In ACT’s conditional variational autoencoder, a training encoder
            summarises the demonstration chunk and joint observation in a latent
            variable. A <a href="/transformer#attention">Transformer</a> policy
            predicts joint targets from that variable, camera features and joint
            positions. At test time ACT sets the variable to its prior mean,
            zero, without needing future demonstrations.
          </p>
        </>
      ),
    },
  ],
  practice: (
    <>
      <p>
        On Stanford and Berkeley’s ALOHA setup, a person guides leader arms
        while follower arms mirror their motion. ACT learns from these
        recordings. A mobile base has different controls. A joint angle from one
        arm cannot directly steer another robot down the aisle.
      </p>
      <p>
        For cross-embodiment learning, check what each label controls, in which
        frame, in what units and at what rate. Shared representations can help
        transfer skills, while the action interface must suit each body. Revisit
        this in <a href="/robotics/vla">vision-language-action models</a>.
      </p>
    </>
  ),
  sources: [
    [
      'Ross, Gordon & Bagnell · DAgger, algorithm 3.1',
      'https://proceedings.mlr.press/v15/ross11a.html',
    ],
    [
      'Zhao et al. · ALOHA and ACT, section IV',
      'https://arxiv.org/abs/2304.13705',
    ],
    [
      'ACT implementation · temporal aggregation',
      'https://github.com/tonyzhaozh/act/blob/main/imitate_episodes.py',
    ],
    [
      'Open X-Embodiment · robot datasets and RT-X',
      'https://arxiv.org/abs/2310.08864',
    ],
  ],
};
export default lesson;
