/* eslint-disable nextjs/no-html-link-for-pages */
import { Equation } from '../../../components/equation';
import { useState } from 'react';
import type { SystemLesson } from '../../systems/types';
import type { Question } from '../../../components/prediction';
import { Choice, Playback, Range } from '../../systems/controls';
import { Pair } from '../ui';
import { camera, compareImages, forecast } from './experiments';
import { examples, fit, inverse, move, start } from './model';
import { Aisle, fixed } from './view';

function Pixels({ values, name }: { values: number[]; name: string }) {
  return (
    <figure>
      <svg
        viewBox="0 0 120 80"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- inline SVG carries its own accessible label
        role="img"
        aria-label={name}
        className="aisle-pixels"
      >
        {values.map((v, i) => (
          <rect
            key={i}
            x={(i % 12) * 10}
            y={Math.floor(i / 12) * 10}
            width="9.6"
            height="9.6"
            rx="1"
            fill={`rgb(${v} ${v} ${v})`}
          />
        ))}
      </svg>
      <figcaption>{name}</figcaption>
    </figure>
  );
}

function Targets() {
  const [light, setLight] = useState(60);
  const [row, setRow] = useState(3);
  const a = camera(3, 0),
    b = camera(row, light);
  const r = compareImages(a, b);
  return (
    <div className="sys-stack">
      <div className="aisle-twins">
        <Pixels values={a} name="Forecast" />
        <Pixels values={b} name="Next image" />
      </div>
      <Pair>
        <Range
          label="Floor brightness"
          min={0}
          max={80}
          step={5}
          value={light}
          onChange={setLight}
        />
        <Range
          label="Trolley top row"
          min={0}
          max={6}
          value={row}
          onChange={setRow}
        />
      </Pair>
      <p className="sys-caption">
        The slider adds grey levels to a floor that starts at 150–162. The
        trolley stays at 30.
      </p>
      <div>
        <div className="aisle-row">
          <b>Readout</b>
          <b>What we compare</b>
          <b>Error</b>
        </div>
        <div className="aisle-row">
          <span>Pixels</span>
          <span>
            {a.reduce((sum, x, i) => sum + Math.abs(x - b[i]), 0)} ÷ {a.length}
          </span>
          <b>{fixed(r.mae)} grey</b>
        </div>
        <div className="aisle-row">
          <span>Centre row</span>
          <span>
            {r.rows[0]} → {r.rows[1]}
          </span>
          <b>{r.rowError} rows</b>
        </div>
        <div className="aisle-row">
          <span>Dark area</span>
          <span>4 → 4</span>
          <b>{r.areaError} cells</b>
        </div>
      </div>
      <div className="sys-result">
        <p>
          Rows start at 0. Two dark cells on row {row} and two on row {row + 1}{' '}
          put the centre halfway between them at {r.rows[1]}.
        </p>
        <p>
          {r.rowError
            ? `The trolley moved ${r.rowError} ${r.rowError === 1 ? 'row' : 'rows'}. A count of dark cells misses this completely.`
            : light
              ? `The 4 trolley cells match. The other 92 pixels change by ${light} each, so the total absolute difference is ${92 * light}.`
              : 'All three predictions match. Move the trolley to test the two features.'}
        </p>
      </div>
    </div>
  );
}

function Dynamics() {
  const [mode, setMode] = useState<'Forward' | 'Inverse'>('Forward');
  const [cm, setCm] = useState(25);
  const [bias, setBias] = useState(0);
  const data = examples(bias / 100);
  const d = fit(data);
  const forward = mode === 'Forward';
  const a = forward ? cm / 100 : inverse(cm / 100, d);
  const y = move(start, a, d).y;
  const clipped = !forward && Math.abs(y - cm / 100) > 0.0001;
  const driftCm = Math.round(d.drift * 100);
  const requestedCm = Number(((cm - driftCm) / d.gain).toFixed(2));
  const sy = (v: number) => 99 - 140 * v;
  const sx = (v: number) => 200 + 285 * v;
  return (
    <div className="sys-stack">
      <Choice
        label="Given a command or a desired change?"
        options={['Forward', 'Inverse']}
        value={mode}
        onChange={setMode}
      />
      <svg
        viewBox="0 0 400 212"
        className="aisle-map"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- inline SVG carries its own accessible label
        role="img"
        aria-label={`Five records and fitted line. Command ${fixed(a)} m, fitted displacement ${fixed(y)} m.`}
      >
        <path d="M35 99H368M200 12V184" stroke="var(--muted)" />
        <g fontSize="14" fill="var(--ink)">
          <text x="8" y="16">
            Δy (m)
          </text>
          <text x="200" textAnchor="middle" y="205">
            Command a (m)
          </text>
          {[-0.5, 0.5].map((t) => (
            <g key={t}>
              <text x={sx(t)} y={193} textAnchor="middle">
                {t}
              </text>
              <text x={9} y={sy(t) + 5}>
                {t}
              </text>
              <path
                d={`M${sx(t)} 23V174 M47 ${sy(t)}h306`}
                stroke="var(--line)"
                strokeDasharray="4 3"
              />
            </g>
          ))}
        </g>
        <path
          d={`M${sx(-0.5)} ${sy(d.drift - 0.5 * d.gain)} L${sx(0.5)} ${sy(d.drift + 0.5 * d.gain)}`}
          stroke="var(--teal)"
          strokeWidth="3"
        />
        {data.map((r) => (
          <circle
            key={r.a}
            cx={sx(r.a)}
            cy={sy(r.dy)}
            r="5"
            fill="var(--mint)"
            stroke="var(--teal)"
            strokeWidth="2"
          />
        ))}
        <path
          d={`M200 ${sy(y)}H${sx(a)}V99`}
          stroke="var(--accent)"
          strokeDasharray="3 3"
          fill="none"
          strokeWidth="2"
        />
        <circle
          cx={sx(a)}
          cy={sy(y)}
          r="9"
          stroke="var(--accent)"
          strokeWidth="3"
          fill="none"
        />
      </svg>
      <Pair>
        <Range
          label={forward ? 'Command' : 'Desired Δy'}
          min={-50}
          max={50}
          step={5}
          value={cm}
          unit=" cm"
          onChange={setCm}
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
      <div className="sys-result">
        <p>
          An extra 10 cm of command gives {Math.round(d.gain * 10)} cm of
          movement. That ratio is the gain. The drift is the shift at command
          zero.
        </p>
        <b>
          Δy = {fixed(d.gain)}a {d.drift >= 0 ? ' + ' : ' − '}
          {fixed(Math.abs(d.drift))} m
        </b>
        {forward ? (
          <p>
            At a = {fixed(a)} m, steering contributes {fixed(d.gain * a)} m.
            With drift, the predicted shift is {fixed(y)} m. The ring follows
            the fitted line.
          </p>
        ) : (
          <p>
            Required command · ({cm} − ({driftCm})) ÷ {fixed(d.gain)} ={' '}
            {requestedCm} cm.
            <br />
            {clipped ? 'The motor caps it at ' : 'Send '}
            {Number((a * 100).toFixed(2))} cm. The model predicts a shift of{' '}
            {Math.round(y * 100)} cm.
          </p>
        )}
      </div>
      <details className="sys-investigate">
        <summary>Inspect the five training pairs</summary>
        <p className="sys-caption">
          The commands average to zero, so the average measured shift gives the
          drift. In centimetres, (
          {data
            .map((r) => Math.round(r.dy * 100))
            .join(' + ')
            .replaceAll('+ -', '− ')}
          ) ÷ 5 = {Math.round(d.drift * 100)}.
        </p>
        {data.map((r) => (
          <div className="aisle-row" key={r.a}>
            <span>a {fixed(r.a)}</span>
            <span>Δy {fixed(r.dy)}</span>
            <span>fit {fixed(move(start, r.a, d).y)}</span>
          </div>
        ))}
      </details>
    </div>
  );
}

function Errors() {
  const [bias, setBias] = useState(6);
  const [mode, setMode] = useState<'Steady' | 'Random kicks'>('Steady');
  const [seed, setSeed] = useState(1);
  const [i, setI] = useState(8);
  const kicks = mode === 'Random kicks';
  const { actual, predicted } = forecast(bias / 100, kicks, seed);
  return (
    <div className="sys-stack">
      <Aisle
        room={{ goal: 0, trolley: null, radius: 0 }}
        actual={actual.slice(0, i + 1)}
        chosen={predicted.slice(0, i + 1)}
        label={`After ${i} ticks, simulated y ${fixed(actual[i].y)}, predicted y ${fixed(predicted[i].y)} metres.`}
      />
      <div className="aisle-key">
        <span>Simulator</span>
        <span>Prediction</span>
      </div>
      <Pair>
        <Range
          label="Log offset"
          min={-6}
          max={6}
          unit=" cm"
          value={bias}
          onChange={setBias}
        />
        <Choice
          label="Floor"
          options={['Steady', 'Random kicks']}
          value={mode}
          onChange={setMode}
        />
      </Pair>
      {kicks && (
        <Range
          label="Random seed"
          min={1}
          max={20}
          value={seed}
          onChange={setSeed}
        />
      )}
      <Playback frame={i} max={16} onChange={setI} delay={500} />
      <div className="sys-result">
        <b>
          {i} {i === 1 ? 'move' : 'moves'} ·{' '}
          {fixed(Math.abs(predicted[i].y - actual[i].y))} m error
        </b>
        <p>
          Predicted y {fixed(predicted[i].y)} m · observed here in the simulator{' '}
          {fixed(actual[i].y)} m.
        </p>
        <p>
          Mean signed error {i} × ({bias} cm) = {fixed((i * bias) / 100)} m ·
          standard deviation {fixed(kicks ? 0.02 * Math.sqrt(i) : 0)} m.
        </p>
      </div>
    </div>
  );
}

export const transfer: Question = [
  'With no kicks, another floor drifts 3 cm per tick. A model predicts only 1 cm. After ten ticks from the same starting point, where is the prediction relative to the robot?',
  ['20 cm above', '20 cm below', '30 cm below'],
  1,
  'The forecast adds 10 × 1 = 10 cm while the robot moves 10 × 3 = 30 cm. Prediction minus actual is −20 cm. A small consistent underestimate compounds.',
];

const lesson: SystemLesson = {
  chapters: [
    {
      id: 'targets',
      label: 'Prediction targets',
      title: (
        <>
          Must a robot imagine <em>every pixel?</em>
        </>
      ),
      intro: (
        <>
          Rewind to the start of the delivery. Our{' '}
          <a href="/robotics/vla">vision-language-action policy</a> has proposed
          a move. A world model predicts what might happen next. Here it expects
          the trolley to stay put. The camera then sees a brighter floor. Is
          that a bad prediction for a robot trying to avoid the trolley?
        </>
      ),
      tryThis:
        'Set brightness to zero, then move the trolley. Which feature ignores both changes?',
      Lab: Targets,
      caption:
        'Each overhead image has 12 columns × 8 rows = 96 pixels. Brightness ranges from 0 to 255. Pixel error averages the size of the brightness change across those 96 squares.',
      takeaway:
        'Counting four dark cells ignores the lighting but also misses a moving trolley. The centre row ignores the lighting and keeps the position. Now we need to predict how our own position changes when we steer.',
      explain: 'How do JEPA models choose a target?',
      deeper: (
        <>
          <p>
            Our hand-built encoder turns the image into a feature z, the mean
            row of cells darker than 80. Counting those cells instead gives the
            same value for every position. Even a perfect predictor of that
            count cannot locate an obstacle.
          </p>
          <p>
            A joint-embedding predictive architecture (JEPA) learns the
            features. A context encoder sees part of an input. A predictor uses
            those features and target locations to estimate embeddings from a
            slowly updated target encoder. I-JEPA hides regions of images.
            V-JEPA hides regions across space and time in video. V-JEPA 2.1 also
            trains on visible features to improve local detail.
          </p>
          <p>
            Masked prediction can use context on either side of a gap. Filling a
            gap alone cannot tell us what changing a motor command would do.
            That needs a different input.
          </p>
        </>
      ),
    },
    {
      id: 'dynamics',
      label: 'Action conditioning',
      title: (
        <>
          What changes if I <em>steer left?</em>
        </>
      ),
      intro:
        'The base travels 0.50 m forward each tick. It also requests a sideways move called a, positive towards the top of the map. A dot pairs one command with the measured change in position, Δy. Fit a line to the five records to predict how the drive responds.',
      tryThis:
        'Try a zero command. Switch to Inverse and ask for +50 cm. Can this drive do it in one tick?',
      Lab: Dynamics,
      caption:
        'The fitted line minimises the sum of the squared vertical misses at all five dots. Log offset adds the same error to every measured shift. It leaves the drive unchanged.',
      takeaway:
        'At zero offset a +50 cm command moves the robot 0.8 × 50 + 4 = 44 cm. That’s a forward prediction. Working backwards, a desired 50 cm shift needs a command above the limit. What happens when we chain predictions together?',
      explain: 'From a fitted line to V-JEPA 2-AC',
      deeper: (
        <>
          <p>
            Choose the slope g and drift b that minimise the sum of squared gaps
            from the line. Here the five commands average to zero, so b is the
            mean recorded shift. The slope is
            <Equation>{String.raw`g=\frac{\sum_i a_i \Delta y_i}{\sum_i a_i^2}
=\frac{0.50}{0.625}=0.80`}</Equation>
            Adding the same offset to each shift leaves the numerator unchanged
            because the commands sum to zero. At zero offset, g = 0.80 and b =
            0.04 m. A 0.25 m request predicts 0.24 m. Inverting the line gives a
            = (Δy − b)/g, clipped to ±0.50 m.
          </p>
          <p>
            For a learned latent state z, the analogous forward model is z′ =
            F(z, a). A history can help distinguish identical views with
            different velocities. Action-free V-JEPA 2 pretraining learns visual
            features. V-JEPA 2-AC uses robot trajectories to train an
            action-conditioned predictor on top of the visual representation.
            Its authors tested image-goal planning on Franka arms in two labs.
          </p>
          <p>
            The experiment here knows the relevant coordinate and fits two
            numbers. Getting that coordinate from a camera, or inferring a
            unique action from two ambiguous views, is a separate learning
            problem.
          </p>
        </>
      ),
    },
    {
      id: 'error',
      label: 'Rollout error',
      title: (
        <>
          How far can one small error <em>travel?</em>
        </>
      ),
      intro:
        'Remove the trolley and set steering to zero. The drive drifts 4 cm per tick. With a +6 cm recording error, the model predicts 10 cm. Feed each predicted position into the next step and you get a rollout. How far apart will the paths be after eight ticks?',
      tryThis:
        'Read the gap at eight moves and at sixteen. Set the offset to zero and add random kicks. Change the seed.',
      Lab: Errors,
      caption:
        'The dashed line is the forecast. The solid line shows this run. Each random kick is equally likely to add or subtract 2 cm. A seed chooses a repeatable sequence of kicks.',
      takeaway:
        'A 6 cm bias adds up to 48 cm in eight moves and 96 cm in sixteen. Independent kicks can cancel. A planner needs a forecast long enough to see the trolley, but will the predicted route still be accurate when it gets there?',
      explain: 'Why do the two errors grow differently?',
      deeper: (
        <>
          <p>
            With offset b metres, prediction minus truth after H moves is Hb
            minus the sum of the kicks. Its mean is Hb and its variance is H ×
            0.02² when kicks are on. The standard deviation grows as √H. One run
            can still land far from its mean.
          </p>
          <p>
            This linear result relies on additive, independent disturbances. In
            a learned model, each error changes the next input. A rollout can
            enter regions missing from training. Multiple sampled futures can
            express randomness, while disagreement between separately fitted
            models can expose some uncertainty about the dynamics. Neither
            catches every shared bias.
          </p>
        </>
      ),
    },
  ],
  practice: (
    <>
      <p>
        A video model can generate different camera views after proposed
        movements. A latent model can compare predicted features directly to a
        goal embedding. Both need features that distinguish success from a near
        miss.
      </p>
      <p>
        In the next lesson we will give this fitted base its trolley back and
        compare five possible futures.
      </p>
    </>
  ),
  sources: [
    ['I-JEPA · Predicting image features', 'https://arxiv.org/abs/2301.08243'],
    ['V-JEPA · Predicting video features', 'https://arxiv.org/abs/2404.08471'],
    [
      'V-JEPA 2 and action-conditioned planning',
      'https://arxiv.org/abs/2506.09985',
    ],
    ['Meta FAIR · V-JEPA 2 code', 'https://github.com/facebookresearch/vjepa2'],
    [
      'V-JEPA 2.1 · Dense predictive learning',
      'https://arxiv.org/abs/2603.14482',
    ],
    [
      'Grounding representations with inverse dynamics · preprint',
      'https://arxiv.org/abs/2609.03565',
    ],
    [
      'PETS · Probabilistic ensembles and trajectory sampling',
      'https://arxiv.org/abs/1805.12114',
    ],
  ],
};
export default lesson;
