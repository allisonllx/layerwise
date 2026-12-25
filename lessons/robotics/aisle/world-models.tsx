/* eslint-disable nextjs/no-html-link-for-pages */
import { Equation } from '../../../components/equation';
import { useState } from 'react';
import type { SystemLesson } from '../../systems/types';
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
          Gain is the slope. Drift is where the line crosses the vertical axis,
          even when you ask for no sideways motion.
        </p>
        <b>
          Δy = {fixed(d.gain)}a {d.drift >= 0 ? ' + ' : ' − '}
          {fixed(Math.abs(d.drift))} m
        </b>
        <p>
          At a = {fixed(a)} m, steering contributes {fixed(d.gain * a)} m. With
          drift, the predicted shift is {fixed(y)} m.{' '}
          {clipped
            ? 'The ±0.50 m limit prevents this move.'
            : forward
              ? 'The ring follows the fitted line.'
              : 'This command reaches the requested shift in the model.'}
        </p>
      </div>
      <details className="sys-investigate">
        <summary>Inspect the five training pairs</summary>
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
          {i} moves · {fixed(Math.abs(predicted[i].y - actual[i].y))} m error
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
          a move. Before committing, the robot wants to know whether the trolley
          will still block the aisle. A world model predicts something about the
          environment. Which part of the next image would help answer that
          question?
        </>
      ),
      tryThis:
        'Set brightness to zero, then move the trolley. Which feature ignores both changes?',
      Lab: Targets,
      caption:
        'Synthetic overhead image. Each grey level runs from 0 to 255. Pixel error is the mean absolute difference over 96 cells.',
      takeaway:
        'A useful representation can discard lighting and preserve position. Discard position too and the robot loses the very signal it needs to plan.',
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
      intro: (
        <>
          Hold the aisle fixed and try two commands. Our base moves 0.50 m
          forward each tick. The command a requests a sideways shift, positive
          towards the upper shelf. Fit a line to five logged moves. It estimates
          how much sideways motion Δy actually follows the command.
        </>
      ),
      tryThis:
        'Try a zero command. Switch to Inverse and ask for +50 cm. Can this drive do it in one tick?',
      Lab: Dynamics,
      caption:
        'Least squares on synthetic records. A log offset changes the measured shifts in all five records. The drive itself stays fixed.',
      takeaway:
        'Forward dynamics predicts what an action will do. Inverse dynamics asks which action could explain a transition. There may be several answers or none.',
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
        'Remove the trolley for a calibration run. With zero sideways command, the base still drifts 4 cm per tick. The model feeds each predicted position into its next prediction. This sequence is a rollout. A biased log shifts every step in the same direction.',
      tryThis:
        'Read the gap at eight moves and at sixteen. Set the offset to zero and add random kicks. Change the seed.',
      Lab: Errors,
      caption:
        'The dashed line predicts the mean. Independent kicks of +2 or −2 cm are equally likely. The simulator reveals the true path for comparison.',
      takeaway:
        'Persistent bias adds up. Random errors can cancel. A planner needs to know whether an error is large enough to change which route it would choose.',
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
