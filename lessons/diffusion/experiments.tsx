import { Equation } from '../../components/equation';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Pause,
  Plus,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { diffusionChapterIds } from '../../lib/lesson-catalog';
import {
  average,
  cleanEstimate,
  data,
  errors,
  noisyImage,
  pixelLabel,
  previewChannels,
  reverseTerms,
  timeOptions,
  type NoiseTime,
} from './model';
import Grid from './pixel-grid';

const fmt = (n: number) => pixelLabel(n).replace('-', '−');
const count = (n: number) => n.toLocaleString('en-US');
const where = (p: number) =>
  'Row ' + (1 + Math.floor(p / 8)) + ' · Column ' + (1 + (p % 8));
const pickA = data.examples[1].clean,
  pickB = data.samples[2].frames[100];

export function useExperiment() {
  const [example, setExample] = useState(1);
  const [time, setTime] = useState<NoiseTime>(40);
  const [pixel, setPixel] = useState(27);
  const [sample, setSample] = useState(2);
  const [stage, setStage] = useState(0);
  const [update, setUpdate] = useState(0);
  const [reverse, setReverse] = useState(40);
  const [phase, setPhase] = useState(0);
  const [frame, setFrame] = useState(0);
  const digit = data.examples[example];
  const noisy = useMemo(() => noisyImage(example, time), [example, time]);
  return {
    example,
    setExample,
    time,
    setTime,
    pixel,
    setPixel,
    sample,
    setSample,
    stage,
    setStage,
    update,
    setUpdate,
    reverse,
    setReverse,
    phase,
    setPhase,
    frame,
    setFrame,
    digit,
    noisy,
    pred: digit.predictions[time - 1],
    run: data.samples[sample],
  };
}
export type Experiment = ReturnType<typeof useExperiment>;
type Props = { e: Experiment };
type Inspect = (step: number) => void;

export function Opening({ play, next }: { play: boolean; next: () => void }) {
  const [pick, choose] = useState<number | null>(null);
  const names = ['Picture A', 'Picture B'];
  return (
    <>
      <article>
        <div className="over chapter">
          <span>01</span>First look
        </div>
        <h2 tabIndex={-1}>
          Which one did <em>a person write?</em>
        </h2>
        <p className="welcome">
          One picture came from a handwritten digit. A diffusion model made the
          other one from random noise. Can you tell which is which?
        </p>
      </article>
      <figure className="scene diff-mystery">
        <div className="diff-desk">
          {[pickA, pickB].map((values, i) => (
            <button
              key={i}
              aria-label={'Choose ' + names[i]}
              aria-pressed={pick === i}
              onClick={() => choose(i)}
            >
              <Grid title="" values={values} />
              <span>
                {pick === null ? names[i] : i ? 'Generated' : 'Handwritten'}
              </span>
            </button>
          ))}
        </div>
        {!play && (
          <figcaption>
            <i />
            Fig. 01 · Two grids of 64 pixels
            <i />
          </figcaption>
        )}
      </figure>
      <div className="under first diff-first">
        <div className="matchlist">
          {names.map((name, i) => (
            <button key={i} aria-pressed={pick === i} onClick={() => choose(i)}>
              <span>{'AB'[i]}</span>
              {name}
              {pick !== null && i === 0 ? <Check /> : <ArrowRight />}
            </button>
          ))}
        </div>
        {pick !== null && (
          <p className="note" aria-live="polite">
            {pick === 0
              ? 'You got it. A is handwritten.'
              : 'It’s A. Someone wrote that 3 by hand.'}{' '}
            B started as a grid of random numbers. The model had no instructions
            to draw a 3.
          </p>
        )}
        <div className="buttons">
          <button className="continue" onClick={next}>
            {pick === null ? 'See how diffusion works' : 'How did it make B?'}{' '}
            <ArrowRight />
          </button>
        </div>
      </div>
    </>
  );
}

function Choices({
  items,
  index,
  select,
  name,
}: {
  items: string[];
  index: number;
  select: (i: number) => void;
  name: string;
}) {
  return (
    <fieldset className="segments" aria-label={name}>
      {items.map((name, i) => (
        <button key={name} aria-pressed={index === i} onClick={() => select(i)}>
          {name}
        </button>
      ))}
    </fieldset>
  );
}
function Inputs({ e, levels = true }: Props & { levels?: boolean }) {
  return (
    <div className="df-inputs">
      <label>
        Digit
        <select
          value={e.example}
          onChange={(ev) => e.setExample(+ev.target.value)}
        >
          {data.examples.map((d, i) => (
            <option key={i} value={i}>
              {d.label}
            </option>
          ))}
        </select>
      </label>
      {levels && (
        <label>
          Noise level
          <select
            value={e.time}
            onChange={(ev) => e.setTime(+ev.target.value as NoiseTime)}
          >
            {timeOptions.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
function Seeds({ e }: Props) {
  return (
    <Choices
      name="Recorded run"
      items={data.samples.map((s) => 'Seed ' + s.seed)}
      index={e.sample}
      select={(i) => {
        e.setSample(i);
      }}
    />
  );
}
function Legend() {
  return (
    <div className="df-key">
      <span>Negative</span>
      <i />0<i />
      <span>Positive</span>
    </div>
  );
}
function Overview() {
  const [mode, set] = useState(0);
  const sample = data.samples[2],
    digit = data.examples[1];
  const tiles = mode
    ? [sample.frames[0], sample.frames[65], pickB]
    : [pickA, digit.noise, noisyImage(1, 40)];
  const labels = mode
    ? ['Fresh noise', 'Step 65', 'New picture']
    : ['Digit', 'Noise', 'Mixture'];
  return (
    <>
      <Choices
        name="Part of diffusion"
        items={['Train', 'Generate']}
        index={mode}
        select={set}
      />
      <div className="df-route">
        {tiles.map((v, i) => (
          <div key={i}>
            <Grid
              title={labels[i]}
              values={v}
              tone={!mode && i === 1 ? 'signed' : 'image'}
            />
            {i < 2 && (!mode && i === 0 ? <Plus /> : <ArrowRight />)}
          </div>
        ))}
      </div>
      <div className="df-callout" aria-live="polite">
        <strong>
          {mode ? 'Use the learned weights' : 'Adjust the weights'}
        </strong>
        <p>
          {mode
            ? 'Each time the network guesses the noise, we use that guess to take a small step toward a clearer picture. We repeat this 100 times.'
            : 'We save the noise we added so we can check the network’s guess. Each batch of guesses helps us adjust the same network.'}
        </p>
      </div>
      {!mode && <Legend />}
    </>
  );
}
function Levels({ e }: Props) {
  const a = Math.sqrt(data.alphaBar[e.time]),
    b = Math.sqrt(1 - data.alphaBar[e.time]);
  return (
    <>
      <Inputs e={e} levels={false} />
      <div className="df-pair">
        <Grid title="Original" values={e.digit.clean} />
        <ArrowRight />
        <Grid title={'Level ' + e.time} values={e.noisy} />
      </div>
      <Choices
        items={timeOptions.map((t) => 't = ' + t)}
        name="Noise level"
        index={timeOptions.indexOf(e.time)}
        select={(i) => e.setTime(timeOptions[i])}
      />
      <div className="bars">
        {[a, b].map((v, i) => (
          <div key={i} className={i ? '' : 'target'}>
            <div className="row">
              <strong>{i ? 'Noise weight' : 'Picture weight'}</strong>
              <b>{fmt(v)}</b>
            </div>
            <div className="rail">
              <i style={{ width: v * 100 + '%' }} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
function Mix({ e }: Props) {
  const a = Math.sqrt(data.alphaBar[e.time]),
    b = Math.sqrt(1 - data.alphaBar[e.time]);
  const p = e.pixel;
  return (
    <>
      <Inputs e={e} />
      <div className="df-trio">
        {[e.digit.clean, e.digit.noise, e.noisy].map((v, i) => (
          <Grid
            key={i}
            title={['Original', 'Noise', 'Mixture'][i]}
            values={v}
            tone={i === 1 ? 'signed' : 'image'}
            onSelect={e.setPixel}
            selected={p}
          />
        ))}
      </div>
      <Legend />
      <div className="df-callout" aria-live="polite">
        <strong>{where(p)}</strong>
        <div className="df-line">
          <span>Picture</span>
          <span>
            {fmt(a)} × ({fmt(e.digit.clean[p])})
          </span>
          <b>{fmt(a * e.digit.clean[p])}</b>
        </div>
        <div className="df-line">
          <span>Noise</span>
          <span>
            {fmt(b)} × ({fmt(e.digit.noise[p])})
          </span>
          <b>{fmt(b * e.digit.noise[p])}</b>
        </div>
        <div className="row df-sum">
          <strong>Noisy pixel</strong>
          <b>{fmt(e.noisy[p])}</b>
        </div>
      </div>
      <p className="df-hint">
        Tap a square or use the arrow keys. We round the numbers for display.
      </p>
    </>
  );
}
function Guess({ e }: Props) {
  const p = e.pixel;
  return (
    <>
      <div className="df-solo">
        <Grid
          title={'Noisy picture · level ' + e.time}
          values={e.noisy}
          onSelect={e.setPixel}
          selected={p}
        />
      </div>
      <div className="row">
        <span>{where(p)}</span>
        <b>{fmt(e.noisy[p])}</b>
      </div>
      <GuessControl e={e} key={[e.example, e.time, p].join('-')} />
    </>
  );
}
function GuessControl({ e }: Props) {
  const [guess, set] = useState(0),
    [shown, reveal] = useState(false);
  const p = e.pixel;
  return (
    <>
      <label className="df-slider">
        <span className="row">
          Your noise guess <b>{fmt(guess)}</b>
        </span>
        <input
          type="range"
          min={-4}
          max={4}
          step={0.05}
          value={guess}
          onChange={(ev) => {
            set(+ev.target.value);
            reveal(false);
          }}
        />
        <span className="row">
          <small>−4 · Darken</small>
          <small>+4 · Brighten</small>
        </span>
      </label>
      {shown ? (
        <div className="df-callout" aria-live="polite">
          <div className="row">
            Saved noise <b>{fmt(e.digit.noise[p])}</b>
          </div>
          <div className="row">
            Network’s guess <b>{fmt(e.pred[p])}</b>
          </div>
          <p>
            You were off by {fmt(Math.abs(guess - e.digit.noise[p]))}. The
            network was off by {fmt(Math.abs(e.pred[p] - e.digit.noise[p]))}.
          </p>
          <button onClick={() => e.setPixel((p + 13) % 64)}>
            Try another square <ArrowRight />
          </button>
        </div>
      ) : (
        <button className="action" onClick={() => reveal(true)}>
          Check my guess <ArrowRight />
        </button>
      )}
    </>
  );
}

const stages = [
  [
    'Encode',
    'The first filters look for patterns in the noisy digit. We save all 16 maps so we can use them again at Join.',
  ],
  [
    'Shrink',
    'Average each group of four neighboring squares. Now each map is 4 × 4 and covers the same digit.',
  ],
  [
    'Look wider',
    'More filters work on the smaller grid. A 3 × 3 filter here can see most of the digit at once.',
  ],
  [
    'Enlarge',
    'Copy each value into a 2 × 2 block. We’re back to 8 × 8, but copying can’t bring back the details we lost.',
  ],
  [
    'Join',
    'Put the 16 saved maps alongside the 32 enlarged maps. The shortcut across the top is called a skip connection.',
  ],
  [
    'Decode',
    'Filters combine all 48 maps. A final filter turns the result into one noise guess at each of the 64 positions.',
  ],
];
function Network({ e }: Props) {
  const trace = e.digit.traces[e.time];
  return (
    <>
      <Inputs e={e} />
      <div className="df-unet">
        <svg
          aria-hidden="true"
          viewBox="0 0 300 200"
          preserveAspectRatio="none"
        >
          <path d="M50 51V150H250V100H150V50H250" />
          <path d="M44 90l6 7 6-7M94 144l7 6-7 6M195 144l7 6-7 6M209 95l-7 5 7 5M194 44l7 6-7 6" />
          <path className="df-skip" d="M62 50H145M92 44l7 6-7 6" />
        </svg>
        {stages.map(([label], i) => (
          <button
            key={i}
            className={'df-stage-' + i}
            aria-pressed={i === e.stage}
            onClick={() => e.setStage(i)}
          >
            <Grid
              title=""
              side={i === 1 || i === 2 ? 4 : 8}
              values={trace[i][previewChannels[i]]}
              tone="signed"
            />
            <span>
              {i + 1}. {label}
            </span>
          </button>
        ))}
      </div>
      <div className="df-callout" aria-live="polite">
        <strong>
          {stages[e.stage][0]} · {trace[e.stage].length} maps
        </strong>
        <p>{stages[e.stage][1]}</p>
      </div>
      <div className="df-pair df-io">
        <Grid title="Noisy input" values={e.noisy} />
        <ArrowRight />
        <Grid title="Noise guess" values={e.pred} tone="signed" />
      </div>
      <Legend />
    </>
  );
}

function Loss({ e }: Props) {
  const p = e.pixel,
    squared = errors(e.example, e.time);
  return (
    <>
      <Inputs e={e} />
      <div className="df-pair">
        <Grid
          title="Guessed noise"
          values={e.pred}
          selected={p}
          onSelect={e.setPixel}
          tone="signed"
        />
        <ArrowRight />
        <Grid
          title="Saved noise"
          values={e.digit.noise}
          selected={p}
          onSelect={e.setPixel}
          tone="signed"
        />
      </div>
      <Legend />
      <div className="df-callout" aria-live="polite">
        <strong>{where(p)}</strong>
        <p>
          ({e.pred[p].toFixed(5)} − ({e.digit.noise[p].toFixed(5)}))² ≈{' '}
          <b>{squared[p].toFixed(3)}</b>
        </p>
        <div className="row df-sum">
          Mean squared error <b>{average(squared).toFixed(3)}</b>
        </div>
      </div>
      <button onClick={() => e.setPixel(squared.indexOf(Math.max(...squared)))}>
        Find the biggest miss
      </button>
    </>
  );
}

type PlaybackProps = {
  active: boolean;
  value: number;
  end: number;
  set: (n: number) => void;
  label: string;
  delay: number;
  unit: string;
};
function Playback({
  active,
  value,
  end,
  set,
  label,
  delay,
  unit,
}: PlaybackProps) {
  const [playing, play] = useState(false);
  if (playing && (!active || value >= end)) play(false);
  useEffect(() => {
    if (!playing || !active || value >= end) return;
    const timer = setTimeout(() => set(value + 1), delay);
    const pause = () => {
      if (document.hidden) play(false);
    };
    document.addEventListener('visibilitychange', pause);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', pause);
    };
  }, [active, playing, value, end, set, delay]);
  return (
    <div className="df-controls">
      <button
        className="action"
        onClick={() => {
          if (value === end) set(0);
          play(!playing);
        }}
      >
        {playing ? <Pause /> : value === end ? <RotateCcw /> : <Play />}
        {playing ? 'Pause' : value === end ? 'Replay' : 'Play'}
      </button>
      <input
        aria-label={label}
        aria-valuetext={unit}
        type="range"
        min={0}
        max={end}
        value={value}
        onChange={(ev) => {
          play(false);
          set(+ev.target.value);
        }}
      />
      <button
        onClick={() => {
          play(false);
          set(end);
        }}
      >
        End
      </button>
    </div>
  );
}
function Training({ e, active }: Props & { active: boolean }) {
  const { history } = data;
  const point = history[e.update];
  const x = (i: number) => 12 + (i * 296) / (history.length - 1),
    y = (loss: number) => 155 - loss * 135;
  return (
    <>
      <div className="df-loop">
        <span>128 digits</span>
        <ArrowRight />
        <span>Check guesses</span>
        <ArrowRight />
        <span>Adjust weights</span>
      </div>
      <div className="df-callout">
        <div className="row">
          Updates <b>{count(point.step)} / 4,000</b>
        </div>
        <div className="row">
          Test error <b>{point.loss.toFixed(3)}</b>
        </div>
      </div>
      <svg
        className="df-plot"
        viewBox="0 0 320 187"
        aria-label={
          'Mean squared error after ' +
          point.step +
          ' updates is ' +
          point.loss.toFixed(3)
        }
      >
        {[0, 0.5, 1].map((n) => (
          <g key={n}>
            <path d={'M12 ' + y(n) + ' H308'} stroke="var(--line)" />
            <text x={308} y={y(n) - 5} textAnchor="end">
              {n.toFixed(1)}
            </text>
          </g>
        ))}
        <polyline
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.5"
          points={history
            .slice(0, e.update + 1)
            .map((d, i) => x(i) + ',' + y(d.loss))
            .join(' ')}
        />
        {history.slice(0, e.update + 1).map((d, i) => (
          <circle
            key={i}
            cx={x(i)}
            cy={y(d.loss)}
            r={i === e.update ? 5 : 2.5}
            fill="var(--accent)"
          />
        ))}
        <text x="12" y="176">
          0
        </text>
        <text x="160" y="176" textAnchor="middle">
          Training updates
        </text>
        <text x="308" y="176" textAnchor="end">
          4,000
        </text>
      </svg>
      <Playback
        active={active}
        value={e.update}
        set={e.setUpdate}
        end={history.length - 1}
        label="Training progress"
        unit={point.step + ' updates'}
        delay={310}
      />
      <p className="note">
        {e.update === 0
          ? 'The first dot shows the network before training. A lower error means better noise guesses.'
          : e.update === history.length - 1
            ? 'The error fell from ' +
              history[0].loss.toFixed(3) +
              ' to ' +
              point.loss.toFixed(3) +
              '. We’ll use these final weights to make new pictures.'
            : 'Each dot is a check on the same test images. The line joins recorded measurements.'}
      </p>
    </>
  );
}

function Recovery({ e }: Props) {
  const [source, pick] = useState(1);
  const noise = source ? e.pred : e.digit.noise;
  const recovered = cleanEstimate(e.noisy, noise, e.time);
  const p = e.pixel,
    a = Math.sqrt(data.alphaBar[e.time]),
    b = Math.sqrt(1 - data.alphaBar[e.time]);
  return (
    <>
      <Inputs e={e} />
      <Choices
        name="Noise to subtract"
        items={['Saved noise', 'U-Net guess']}
        index={source}
        select={pick}
      />
      <div className="df-trio">
        {[e.noisy, recovered, e.digit.clean].map((values, i) => (
          <Grid
            key={i}
            title={['Noisy', 'Recovered', 'Original'][i]}
            values={values}
            selected={p}
            onSelect={e.setPixel}
          />
        ))}
      </div>
      <div className="df-callout" aria-live="polite">
        <strong>{where(p)}</strong>
        <p>
          Start with the noisy pixel {fmt(e.noisy[p])}. Subtract the noise
          weight {fmt(b)} times the {source ? 'network’s guess' : 'saved noise'}{' '}
          {fmt(noise[p])}. Divide by the picture weight {fmt(a)}.
        </p>
        <Equation>{String.raw`\frac{${pixelLabel(e.noisy[p])}-${pixelLabel(b)}\times(${pixelLabel(noise[p])})}{${pixelLabel(a)}}\approx ${pixelLabel((e.noisy[p] - b * noise[p]) / a)}`}</Equation>
        <div className="row df-sum">
          Recovered <b>{fmt(recovered[p])}</b> Original{' '}
          <b>{fmt(e.digit.clean[p])}</b>
        </div>
      </div>
      <p className="note">
        {source
          ? 'The estimate uses only the noisy picture, the level and the network’s guess. We keep the result between −1 and +1.'
          : 'With the exact noise we added, every square comes back to its original brightness.'}
      </p>
      <details className="math">
        <summary>Why does a small miss matter?</summary>
        <div>
          Suppose the guess is 0.1 too high. We subtract {fmt(0.1 * b)} too
          much. Dividing by {fmt(a)} puts the raw answer about{' '}
          {fmt((0.1 * b) / a)} below the original, before limiting brightness to
          the display range. Try a different noise level.
        </div>
      </details>
    </>
  );
}

function FreshNoise({ e }: Props) {
  const [level, move] = useState(100);
  const signal = Math.sqrt(data.alphaBar[level]);
  return (
    <>
      <div className="df-pair">
        <Grid
          title={'Digit at level ' + level}
          values={noisyImage(e.example, level)}
        />
        <span />
        <Grid title="Fresh noise" values={e.run.frames[0]} />
      </div>
      <label className="df-slider">
        <span className="row">
          Noise level on the left <b>{level}</b>
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={level}
          onChange={(ev) => move(+ev.target.value)}
        />
      </label>
      <div className="df-callout">
        <div className="row">
          Picture weight <b>{signal.toFixed(4)}</b>
        </div>
        <div className="row">
          Noise weight <b>{Math.sqrt(1 - data.alphaBar[level]).toFixed(4)}</b>
        </div>
      </div>
      <p className="note">
        From here on we’ll use the grid on the right. It’s the first frame of
        seed {e.run.seed}.
      </p>
    </>
  );
}
const reverseLabels = ['Guess noise', 'Estimate', 'Blend', 'Next picture'];
function Reverse({ e }: Props) {
  const { phase, reverse: t, run, pixel: p } = e;
  const k = 100 - t;
  const terms = reverseTerms(e.sample, t, p);
  const frames = [
    run.predictions[k],
    cleanEstimate(run.frames[k], run.predictions[k], t),
    run.means[k],
    run.frames[k + 1],
  ];
  const details = [
    'The trained U-Net sees the current picture and its level. It guesses the noise at every square.',
    'Undo the mix with that guess. This is our best estimate of the finished picture at this step.',
    'The schedule tells us how much of the estimate to mix with the current picture. We call the result the mean.',
    t === 1
      ? 'This is the final step. The sampler uses the mean directly.'
      : 'Add a little fresh noise to the mean. This picture goes back into the U-Net at level ' +
        (t - 1) +
        '.',
  ];
  return (
    <>
      <Seeds e={e} />
      <label className="row">
        Current noise level
        <select value={t} onChange={(ev) => e.setReverse(+ev.target.value)}>
          {[100, 80, 40, 10, 1].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <div className="df-pair">
        <Grid
          title={'Level ' + t}
          values={run.frames[k]}
          selected={p}
          onSelect={e.setPixel}
        />
        <ArrowRight />
        <Grid
          title={
            phase === 3
              ? 'Level ' + (t - 1)
              : ['Noise guess', 'Clean estimate', 'Mean'][phase]
          }
          values={frames[phase]}
          selected={p}
          onSelect={e.setPixel}
          tone={phase === 0 ? 'signed' : 'image'}
        />
      </div>
      <div className="df-phases">
        <Choices
          name="Reverse step"
          items={reverseLabels.map((s, i) => i + 1 + '. ' + s)}
          index={phase}
          select={e.setPhase}
        />
      </div>
      <div className="df-callout" aria-live="polite">
        <strong>
          {where(p)} ·{' '}
          {fmt([terms.pred, terms.clean, terms.mean, terms.next][phase])}
        </strong>
        <p>{details[phase]}</p>
        {phase === 2 && (
          <p>
            Clean estimate × its weight + current square × its weight
            <br />
            {terms.clean.toFixed(3)} × {terms.c1.toFixed(4)} + (
            {terms.x.toFixed(3)}) × {terms.c2.toFixed(4)} ≈{' '}
            {terms.mean.toFixed(3)}
          </p>
        )}
        {phase === 3 && t > 1 && (
          <p>
            Mean + fresh noise
            <br />
            {terms.mean.toFixed(3)} + (
            {(terms.z * Math.sqrt(terms.variance)).toFixed(3)}) ≈{' '}
            {terms.next.toFixed(3)}
          </p>
        )}
      </div>
    </>
  );
}

function Generation({
  e,
  active,
  compare,
}: Props & { active: boolean; compare: boolean }) {
  const [position, move] = useState(100);
  const frame = compare ? position : e.frame;
  return (
    <>
      {compare ? (
        <div className="df-trio">
          {data.samples.map((s) => (
            <Grid
              title={'Seed ' + s.seed}
              key={s.seed}
              values={s.frames[frame]}
            />
          ))}
        </div>
      ) : (
        <>
          <Seeds e={e} />
          <div className="df-solo">
            <Grid
              title={
                frame === 0
                  ? 'Starting noise'
                  : frame === 100
                    ? 'Final image'
                    : 'Level ' + (100 - frame)
              }
              values={e.run.frames[frame]}
            />
          </div>
        </>
      )}
      <div className="row">
        <strong>Step {frame} of 100</strong>
        <span>t = {100 - frame}</span>
      </div>
      <Playback
        active={active}
        value={frame}
        set={compare ? move : e.setFrame}
        end={100}
        delay={95}
        unit={frame + ' of 100'}
        label={compare ? 'Compare runs' : 'Generation step'}
      />
      {!compare && (
        <div className="df-film">
          {[0, 25, 50, 75, 100].map((n) => (
            <button
              key={n}
              aria-label={'Jump to step ' + n}
              aria-pressed={n === frame}
              onClick={() => e.setFrame(n)}
            >
              {n}
            </button>
          ))}
        </div>
      )}
      <p className="note">
        {frame === 0
          ? 'Every run starts from random noise.'
          : frame === 100
            ? 'At level zero, the sampler stops. The final step adds no fresh noise.'
            : 'The picture has passed through the network ' +
              frame +
              (frame === 1 ? ' time.' : ' times.') +
              ' Each pass brings the noise level down by one.'}
      </p>
    </>
  );
}
function Recap({ inspect }: { inspect: Inspect }) {
  return (
    <>
      <div className="df-pair df-end">
        <Grid title="A · Handwritten" values={pickA} />
        <span />
        <Grid title="B · Generated" values={pickB} />
      </div>
      <div className="df-recap">
        {[
          'Mix a digit with noise',
          'Guess the noise with a U-Net',
          'Check the guesses',
          'Adjust the weights',
          'Take one reverse step',
          'Repeat from fresh noise',
        ].map((title, i) => (
          <div key={i}>
            {(i === 0 || i === 4) && (
              <strong>
                {i === 0 ? 'Learning from handwriting' : 'Making a new image'}
              </strong>
            )}
            <button onClick={() => inspect(i)} aria-haspopup="dialog">
              <span>{i + 1}</span>
              {title}
              <ArrowUpRight />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

export function Figure({
  id,
  e,
  active,
  inspect,
}: Props & {
  id: (typeof diffusionChapterIds)[number];
  active: boolean;
  inspect: Inspect;
}) {
  switch (id) {
    case 'overview':
      return <Overview />;
    case 'noise-schedule':
      return <Levels e={e} />;
    case 'one-pixel':
      return <Mix e={e} />;
    case 'your-guess':
      return <Guess e={e} />;
    case 'unet':
      return <Network e={e} />;
    case 'noise-prediction':
      return <Loss e={e} />;
    case 'training':
      return <Training e={e} active={active} />;
    case 'clean-estimate':
      return <Recovery e={e} />;
    case 'fresh-noise':
      return <FreshNoise e={e} />;
    case 'reverse-step':
      return <Reverse e={e} />;
    case 'generation':
    case 'seeds':
      return <Generation e={e} active={active} compare={id === 'seeds'} />;
    case 'recap':
      return <Recap inspect={inspect} />;
  }
}
