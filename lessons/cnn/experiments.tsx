import { Equation } from '../../components/equation';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  contributions,
  examples,
  kernels,
  runCnn,
  scoreMaps,
  format,
  handPicked,
  strokePatches,
  letters,
  featureNames,
  letterNames as labels,
} from './model';
import { steps } from './stages';
import { Replay } from './replay';
import {
  FilterMatch,
  PatchExperiment,
  TrainFilters,
  WeightUpdate,
  useTraining,
} from './filter-labs';
import { cnnChapterIds } from '../../lib/lesson-catalog';
import { heatmapCell } from '../../lib/reader-heatmap';

const directions = ['Rightward', 'Downward'];

const percent = (x: number) => (x * 100).toFixed(1) + '%';
const short = (x: number) => Number(format(x)).toFixed(1).replace('-', '−');
const gray = (x: number) => 'hsl(205, 9%, ' + Math.round(x * 100) + '%)';

export function useCnn(
  training: ReturnType<typeof useTraining>,
  letterTask: boolean,
) {
  const inputs = letterTask ? letters : examples;
  const [images, edit] = useState(() => inputs.map((e) => e.values));
  const [example, choose] = useState(0);
  const [pixel, pick] = useState(9);
  const [channel, filter] = useState(letterTask ? 1 : 0);
  const [stride, setStride] = useState(1);
  const [cell, select] = useState(1);
  const input = images[example];

  const model = useMemo(
    () => runCnn(input, stride, letterTask ? handPicked : undefined),
    [input, stride, letterTask],
  );
  const learned = useMemo(
    () => (letterTask ? runCnn(input, 1, training.current.params) : model),
    [input, training.current.params, letterTask, model],
  );
  const side = model.convolution[0].length,
    small = side / 2;
  const row = Math.floor(cell / side),
    col = cell % side;
  const pooled = Math.floor(row / 2) * small + Math.floor(col / 2);
  const feature = channel * small * small + pooled;
  function setImage(next: number[][]) {
    edit((all) => all.map((img, i) => (i === example ? next : img)));
  }
  function setPixel(next: number) {
    setImage(
      input.map((values, r) =>
        values.map((v, c) => (r * 6 + c === pixel ? next : v)),
      ),
    );
  }
  function setFeature(i: number) {
    filter(Math.floor(i / (small * small)));
    const pos = i % (small * small);
    select(Math.floor(pos / small) * 2 * side + (pos % small) * 2);
  }
  function changeStride(n: number) {
    setStride(n);
    select(
      n === 1
        ? row * 2 * 4 + col * 2
        : Math.floor(row / 2) * 2 + Math.floor(col / 2),
    );
  }
  return {
    model,
    learned,
    training,
    images,
    example,
    choose,
    channel,
    filter,
    pixel,
    pick,
    setPixel,
    letterTask,
    inputs,
    togglePixel: (i: number) =>
      setImage(
        input.map((row, r) => row.map((v, c) => (6 * r + c === i ? 1 - v : v))),
      ),
    reset: () => setImage(inputs[example].values),
    stride,
    changeStride,
    cell,
    select,
    row,
    col,
    side,
    small,
    pooled,
    feature,
    setFeature,
  };
}
export type Experiment = ReturnType<typeof useCnn>;

function Grid({
  values,
  cols,
  name,
  grayScale = false,
  selected = [],
  focus = [],
  onPick,
  scale = 3,
  compact = false,
  hide = false,
  display = short,
}: {
  values: number[];
  cols: number;
  name: string;
  grayScale?: boolean;
  selected?: number[];
  focus?: number[];
  onPick?: (i: number) => void;
  scale?: number;
  compact?: boolean;
  hide?: boolean;
  display?: (value: number) => string;
}) {
  return (
    <div
      className={'tile-grid' + (compact ? ' tiny-grid' : '')}
      style={{
        gridTemplateColumns: 'repeat(' + cols + ', minmax(0,1fr))',
        gridTemplateRows: 'repeat(' + values.length / cols + ', auto)',
      }}
      aria-hidden={compact || undefined}
    >
      {values.map((v, i) => {
        const active = selected.includes(i);
        const peak = focus.includes(i);
        const style = {
          background: peak
            ? 'var(--accent)'
            : grayScale
              ? gray(v)
              : heatmapCell(v, scale, false).color,
          color: peak || (grayScale && v < 0.54) ? '#fff' : 'var(--ink)',
        };
        const text = compact || hide ? '' : display(v);
        const cn = 'tile' + (active ? ' chosen' : '');
        const description =
          name +
          ', row ' +
          (Math.floor(i / cols) + 1) +
          ', column ' +
          ((i % cols) + 1) +
          ', ' +
          format(v);
        return onPick ? (
          <button
            className={cn}
            key={i}
            aria-label={description}
            aria-pressed={active}
            style={style}
            onClick={() => onPick(i)}
          >
            {text}
          </button>
        ) : (
          <span className={cn} key={i} title={description} style={style}>
            {text}
          </span>
        );
      })}
      {selected.length > 1 && (
        <span
          className="patch-frame"
          aria-hidden="true"
          style={{
            gridRow:
              Math.floor(selected[0] / cols) +
              1 +
              ' / span ' +
              Math.sqrt(selected.length),
            gridColumn:
              (selected[0] % cols) +
              1 +
              ' / span ' +
              Math.sqrt(selected.length),
          }}
        />
      )}
    </div>
  );
}

function Options({
  name,
  items,
  index,
  change,
}: {
  name: string;
  items: string[];
  index: number;
  change: (i: number) => void;
}) {
  return (
    <fieldset className="segments" aria-label={name}>
      {items.map((v, i) => (
        <button key={i} aria-pressed={index === i} onClick={() => change(i)}>
          {v}
        </button>
      ))}
    </fieldset>
  );
}
function Filters({ e }: { e: Experiment }) {
  return (
    <Options
      name="Filter direction"
      items={directions}
      index={e.channel}
      change={e.filter}
    />
  );
}
function Pictures({ e }: { e: Experiment }) {
  return (
    <fieldset className="segments cnn-pictures">
      <legend>Test picture</legend>
      {(e.letterTask
        ? ['T', 'L', 'Cross']
        : ['Bright right', 'Bright below', 'Dark right']
      ).map((label, i) => (
        <button
          key={label}
          aria-pressed={e.example === i}
          onClick={() => e.choose(i)}
        >
          <Grid
            name={label}
            values={e.images[i].flat()}
            cols={6}
            compact
            grayScale
          />
          {label}
        </button>
      ))}
    </fieldset>
  );
}
function Pixels({ e }: { e: Experiment }) {
  const [reveal, toggle] = useState(false);
  const values = e.model.input.flat();
  return (
    <>
      <div className="row">
        <strong>Pixel {e.pixel + 1} of 36</strong>
        <button className="retry" onClick={e.reset}>
          <RotateCcw size={14} />
          Reset image
        </button>
      </div>
      <div className="pixel-board">
        <Grid
          name="Pixel"
          values={values}
          cols={6}
          selected={[e.pixel]}
          onPick={e.pick}
          grayScale
          hide={!reveal}
        />
      </div>
      <div className="row">
        <label>
          <input
            type="checkbox"
            checked={reveal}
            onChange={() => toggle(!reveal)}
          />{' '}
          Show numbers
        </label>
        <b>Brightness {short(values[e.pixel])}</b>
      </div>
      <div className="light-slider">
        <span>0</span>
        <input
          aria-label="Pixel brightness"
          type="range"
          min={0}
          max={1}
          step={0.1}
          value={values[e.pixel]}
          onChange={(ev) => e.setPixel(+ev.target.value)}
        />
        <span>1</span>
      </div>
      <label className="row">
        Image{' '}
        <select value={e.example} onChange={(ev) => e.choose(+ev.target.value)}>
          {examples.map((item, i) => (
            <option key={item.name} value={i}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

function PatchImage({ e, jump }: { e: Experiment; jump: (i: number) => void }) {
  const { row, col, stride, side, model } = e;
  const ids = contributions(
    model.input,
    kernels[0].values,
    row,
    col,
    stride,
  ).map((t) => t.row * 6 + t.col);
  function start(v: number) {
    return Math.max(0, Math.min(side - 1, Math.round((v - 1) / stride)));
  }
  return (
    <div className="patch-source">
      <strong>6 × 6 image</strong>
      <Grid
        name="Image"
        values={model.input.flat()}
        cols={6}
        grayScale
        selected={ids}
        onPick={(i) => jump(start(Math.floor(i / 6)) * side + start(i % 6))}
      />
    </div>
  );
}

function MapAddress({ e }: { e: Experiment }) {
  const { cell, row, col, model, channel } = e;
  return (
    <div className="map-address">
      <span>Patch {cell + 1}</span>
      <ArrowRight size={16} aria-hidden="true" />
      <span>
        Row {row + 1}, column {col + 1}
      </span>
      <b>{short(model.convolution[channel][row][col])}</b>
    </div>
  );
}

function Convolution({ e, active }: { e: Experiment; active: boolean }) {
  const [running, play] = useState(false);
  const { row, col, stride, model, channel, side, cell, select } = e;
  const terms = contributions(
    model.input,
    kernels[channel].values,
    row,
    col,
    stride,
  );
  const sum = (sign: number) =>
    terms.filter((t) => t.weight === sign).reduce((n, t) => n + t.value, 0);

  const score = model.convolution[channel][row][col];
  if (!active && running) play(false);
  useEffect(() => {
    if (!running || !active) return;
    const timeout = setTimeout(() => {
      if (cell + 1 === side * side) play(false);
      else select(cell + 1);
    }, 700);
    return () => clearTimeout(timeout);
  }, [cell, side, active, running, select]);
  function jump(i: number) {
    play(false);
    select(i);
  }
  return (
    <>
      <Filters e={e} />
      <MapAddress e={e} />
      <div className="tile-pair filter-pair">
        <PatchImage e={e} jump={jump} />
        <ArrowRight />
        <div>
          <strong>{directions[channel]} map</strong>
          <Grid
            name="Response"
            values={model.convolution[channel].flat()}
            cols={side}
            selected={[cell]}
            focus={[cell]}
            onPick={jump}
          />
        </div>
      </div>
      <div className="cnn-scan">
        <button
          className="action"
          onClick={() => {
            if (!running && cell + 1 === side * side) select(0);
            play(!running);
          }}
        >
          {running ? <Pause /> : <Play />}
          {running ? 'Pause' : 'Scan'}
        </button>
        <input
          type="range"
          aria-label="Filter position"
          min={0}
          max={side * side - 1}
          value={cell}
          onChange={(ev) => jump(+ev.target.value)}
        />
        <span>
          {cell + 1} / {side * side}
        </span>
      </div>
      <div className="cnn-equation" aria-live="polite">
        <div>
          <small>{channel ? 'Bottom' : 'Right'}</small>
          {short(sum(1))}
        </div>
        −
        <div>
          <small>{channel ? 'Top' : 'Left'}</small>
          {short(sum(-1))}
        </div>
        =
        <div>
          <small>Response</small>
          <b>{short(score)}</b>
        </div>
      </div>
      <label className="row">
        Stride
        <select
          value={stride}
          onChange={(ev) => {
            play(false);
            e.changeStride(+ev.target.value);
          }}
        >
          <option value={1}>Move 1 pixel</option>
          <option value={2}>Move 2 pixels</option>
        </select>
      </label>
      <p className="note">
        The window moves {stride === 1 ? 'one pixel' : 'two pixels'} at a time.
        That step size is called the stride. The window fits {side} times across
        and {side} times down.
      </p>
    </>
  );
}

function Relu({ e }: { e: Experiment }) {
  const before = e.model.convolution[e.channel].flat(),
    after = e.model.activated[e.channel].flat();
  const value = Number(format(before[e.cell]));
  const lowest = before.indexOf(Math.min(...before));
  const highest = before.indexOf(Math.max(...before));
  const showDrop = value >= 0 && Number(format(before[lowest])) < 0;
  const showRise = value <= 0 && Number(format(before[highest])) > 0;
  return (
    <>
      <Pictures e={e} />
      <Filters e={e} />
      <MapAddress e={e} />
      <div className="tile-pair">
        <div>
          <strong>{directions[e.channel]} map</strong>
          <Grid
            name="Before ReLU"
            focus={[e.cell]}
            values={before}
            cols={e.side}
            selected={[e.cell]}
            onPick={e.select}
          />
        </div>
        <ArrowRight />
        <div>
          <strong>After ReLU</strong>
          <Grid
            name="After ReLU"
            values={after}
            cols={e.side}
            selected={[e.cell]}
            onPick={e.select}
          />
        </div>
      </div>
      <div className="cnn-equation" aria-live="polite">
        <div>
          <small>Change</small>
          {short(before[e.cell])}
        </div>
        <ArrowRight />
        <div>
          <small>Increase</small>
          <b>{short(after[e.cell])}</b>
        </div>
      </div>
      <p className="note" aria-live="polite">
        {value < 0
          ? 'The light dropped here. There was no increase, so this patch passes on a zero.'
          : value > 0
            ? 'The light increased here, so ReLU keeps the full ' +
              short(value) +
              '.'
            : 'Both sides added up to the same amount, so there’s no increase to pass on.'}
      </p>
      {(showDrop || showRise) && (
        <button
          className="retry relu-jump"
          onClick={() => e.select(showDrop ? lowest : highest)}
        >
          {showDrop ? 'Show a decrease' : 'Show an increase'}{' '}
          <ArrowRight size={15} />
        </button>
      )}
    </>
  );
}

function Pool({ e }: { e: Experiment }) {
  const values = e.model.activated[e.channel].flat(),
    pooled = e.model.pooled[e.channel].flat();
  const offset =
    Math.floor(e.pooled / e.small) * 2 * e.side + (e.pooled % e.small) * 2;
  const ids = [offset, offset + 1, offset + e.side, offset + e.side + 1];
  const peaks = ids.filter(
    (i) => format(values[i]) === format(pooled[e.pooled]),
  );
  return (
    <>
      <Filters e={e} />
      <div className="tile-pair">
        <div>
          <strong>After ReLU</strong>
          <Grid
            name="Pool input"
            values={values}
            cols={e.side}
            selected={ids}
            focus={peaks}
            onPick={e.select}
          />
        </div>
        <ArrowRight />
        <div>
          <strong>Maxima</strong>
          <Grid
            name="Pooled map"
            values={pooled}
            cols={e.small}
            selected={[e.pooled]}
            onPick={(i) => e.setFeature(i + e.channel * pooled.length)}
          />
        </div>
      </div>
      <div className="cnn-equation pool-sum" aria-live="polite">
        {ids.map((i) => (
          <span key={i} className={peaks.includes(i) ? 'winner' : ''}>
            {short(values[i])}
          </span>
        ))}
        <ArrowRight />
        <b>{short(pooled[e.pooled])}</b>
      </div>
      <p className="note">
        {peaks.length > 1
          ? 'It’s a tie, so we only need to write the biggest number down once.'
          : 'The highest number in the square goes into the smaller map.'}{' '}
        Each channel now has{' '}
        {pooled.length === 1 ? 'one number' : pooled.length + ' numbers'}.
      </p>
    </>
  );
}

const filterReasons = [
  'Each white pixel in the middle column adds 1. Each white pixel on either side takes away 0.5. A solid white patch gives us zero because the two sides cancel out the middle.',
  'Turn the vertical filter a quarter turn. Now the middle row gets +1 and the rows above and below get −0.5. A white line across a dark patch gives the biggest response.',
  'The three +1s trace the bend. We subtract 1 if the line continues left or down, or if the inside of the bend is white. The zeros skip the other pixels.',
];

function LetterFilters() {
  const [sample, pick] = useState(0);
  const [channel, choose] = useState(0);
  const { pixels, name } = strokePatches[sample];
  const responses = handPicked.filters.map((weights) => {
    const terms = contributions(pixels, weights, 0, 0, 1);
    const positive = terms.filter((t) => t.weight > 0 && t.value === 1).length;
    const negative = terms.filter((t) => t.weight < 0 && t.value === 1).length;
    const total = terms.reduce((sum, t) => sum + t.product, 0);
    return { weights, positive, negative, total };
  });
  const { weights, positive, negative, total } = responses[channel];
  return (
    <>
      <fieldset className="segments cnn-pictures stroke-patches">
        <legend>Choose a patch</legend>
        {strokePatches.map(({ name, image, positions }, i) => (
          <button
            key={name}
            aria-pressed={sample === i}
            onClick={() => pick(i)}
          >
            <Grid
              name={name}
              values={image.flat()}
              cols={image.length}
              selected={positions}
              compact
              grayScale
            />
            {name}
          </button>
        ))}
      </fieldset>
      <fieldset className="segments cnn-pictures stroke-responses">
        <legend>Pick a filter to see how it got its answer</legend>
        {responses.map(({ total }, i) => (
          <button
            key={i}
            aria-pressed={channel === i}
            onClick={() => choose(i)}
          >
            {featureNames[i]}
            <b>{short(total)}</b>
          </button>
        ))}
      </fieldset>
      <div className="tile-pair stroke-demo">
        <div>
          <strong>{name}</strong>
          <Grid
            name={name}
            values={pixels.flat()}
            cols={3}
            grayScale
            display={String}
          />
        </div>
        <span aria-hidden="true">×</span>
        <div>
          <strong>{featureNames[channel]} filter</strong>
          <Grid
            name={featureNames[channel]}
            values={weights.flat()}
            cols={3}
            scale={1}
            display={(v) =>
              v === 1 ? '+1' : v === -1 ? '−1' : v === 0 ? '0' : short(v)
            }
          />
        </div>
      </div>
      <div className="stroke-result" aria-live="polite" aria-atomic="true">
        <div className="cnn-equation">
          <span>
            {positive} × 1 − {negative} × {channel === 2 ? '1' : '0.5'} ={' '}
            <b>{short(total)}</b>
          </span>
        </div>
        <p className="note">{filterReasons[channel]}</p>
      </div>
    </>
  );
}

function FeatureMaps({ e }: { e: Experiment }) {
  return (
    <div className="letter-maps">
      {e.model.pooled.map((map, i) => (
        <div key={i}>
          <strong>{featureNames[i]}</strong>
          <Grid
            name={featureNames[i]}
            values={map.flat()}
            cols={2}
            selected={[e.feature - i * 4]}
            onPick={(n) => e.setFeature(i * 4 + n)}
          />
        </div>
      ))}
    </div>
  );
}

const quadrants = ['top left', 'top right', 'bottom left', 'bottom right'];
function FeatureList({ e }: { e: Experiment }) {
  return (
    <div className="letter-list">
      {e.model.pooled.map((map, i) => (
        <div key={i}>
          <small>
            {featureNames[i]} · {i * 4 + 1}–{i * 4 + 4}
          </small>
          <Grid
            name={featureNames[i] + ' list'}
            values={map.flat()}
            cols={4}
            selected={[e.feature - i * 4]}
            onPick={(n) => e.setFeature(i * 4 + n)}
          />
        </div>
      ))}
    </div>
  );
}

function SharedFeatures({
  e,
  inspect,
}: {
  e: Experiment;
  inspect: (step: number) => void;
}) {
  const descriptions = [
    'The vertical filter responds to a bright column between darker columns. Both letters have a long upright stroke.',
    'The horizontal filter looks for a bright row between darker rows. Compare the top and bottom of this map as you switch letters.',
    'The original L gets a 3 in the bottom left where the line turns right. A straight stroke can also match part of the pattern, so you’ll see smaller numbers on the T.',
  ];
  return (
    <>
      <Pictures e={e} />
      <div className="letter-editor">
        <Grid
          name="Letter pixel"
          values={e.model.input.flat()}
          cols={6}
          grayScale
          hide
          onPick={e.togglePixel}
        />
        <div>
          <strong>Draw on the grid</strong>
          <p>
            Tap a square to turn it on or off. All three maps update together.
          </p>
          <button className="retry" onClick={e.reset}>
            <RotateCcw size={14} />
            Reset
          </button>
        </div>
      </div>
      <div className="shared-caption">After convolution, ReLU and pooling</div>
      <FeatureMaps e={e} />
      <p className="note" aria-live="polite">
        {descriptions[e.channel]}
      </p>
      <div className="cnn-links">
        <button aria-haspopup="dialog" onClick={() => inspect(1)}>
          Trace this filter <ArrowUpRight size={14} />
        </button>
        <button aria-haspopup="dialog" onClick={() => inspect(3)}>
          See pooling <ArrowUpRight size={14} />
        </button>
      </div>
    </>
  );
}

function Flatten({ e }: { e: Experiment }) {
  return (
    <>
      <Pictures e={e} />
      <FeatureMaps e={e} />
      <ArrowDown className="flow-down" />
      <FeatureList e={e} />
      <p className="note" aria-live="polite">
        The {quadrants[e.pooled]} of the {featureNames[e.channel].toLowerCase()}{' '}
        map goes into slot {e.feature + 1}. Its value is still{' '}
        {short(e.model.flattened[e.feature])}.
      </p>
    </>
  );
}

function Scores({ e }: { e: Experiment }) {
  const { model, feature } = e;
  const value = model.flattened[feature];
  return (
    <>
      <Pictures e={e} />
      <FeatureList e={e} />
      <div className="both-scores" aria-live="polite">
        <strong>
          Slot {feature + 1} · {featureNames[e.channel]}, {quadrants[e.pooled]}
        </strong>
        <div>
          {labels.map((label, k) => {
            const weight = model.weights[feature][k];
            return (
              <div key={label}>
                <strong>For {label}</strong>
                <span>
                  {short(value)} × <b>{short(weight)}</b>
                </span>
                <strong>{signed(value * weight)}</strong>
              </div>
            );
          })}
        </div>
      </div>
      <table className="contribution-table">
        <thead>
          <tr>
            <th>All 12 numbers</th>
            <th>T score</th>
            <th>L score</th>
          </tr>
        </thead>
        <tbody>
          {featureNames.map((filter, i) => (
            <tr key={filter} className={i === e.channel ? 'active-map' : ''}>
              <th scope="row">{filter}</th>
              {labels.map((label, k) => (
                <td key={label}>
                  {signed(
                    model.flattened
                      .slice(i * 4, i * 4 + 4)
                      .reduce(
                        (sum, v, j) => sum + v * model.weights[i * 4 + j][k],
                        0,
                      ),
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th>Final score</th>
            {model.logits.map((v, i) => (
              <td key={i}>{format(v)}</td>
            ))}
          </tr>
        </tfoot>
      </table>
      <p className="note">
        Each score starts with a number called a bias. We set both biases to
        zero here. Each row shows how much one map adds to each score.
      </p>
    </>
  );
}
function signed(v: number) {
  return (v > 0.00001 ? '+' : '') + format(v).replace('-', '−');
}

type ScoresAndOdds = Pick<Experiment['model'], 'logits' | 'probabilities'>;

function PredictionBars({
  model,
  baseline,
}: {
  model: ScoresAndOdds;
  baseline?: ScoresAndOdds;
}) {
  return (
    <div className="bars">
      {labels.map((label, i) => (
        <div
          key={label}
          className={model.logits[i] > model.logits[1 - i] ? 'target' : ''}
        >
          <div className="row">
            <strong>{label}</strong>
            <span>Score {format(model.logits[i])}</span>
            <b>
              {baseline && (
                <span className="original-odds">
                  {percent(baseline.probabilities[i])} →{' '}
                </span>
              )}
              {percent(model.probabilities[i])}
            </b>
          </div>
          <div className="rail">
            <i style={{ width: percent(model.probabilities[i]) }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Softmax({ e }: { e: Experiment }) {
  const { model } = e;
  const gap = Math.abs(model.probabilities[0] - model.probabilities[1]);
  return (
    <>
      <Pictures e={e} />
      <PredictionBars model={model} />
      <p className="note" aria-live="polite">
        {e.example === 2
          ? 'A cross is outside our two classes. The CNN still has to split 100% between T and L.'
          : gap < 0.15
            ? 'It’s a close call. Compare the two scores above.'
            : gap > 0.8
              ? 'The scores are far apart, so one answer gets almost all of the 100%.'
              : 'The closer the two scores get, the closer both percentages get to 50%.'}
      </p>
    </>
  );
}

const allOn = featureNames.map(() => true);
function FilterTest({ e }: { e: Experiment }) {
  const [enabled, setEnabled] = useState(allOn);
  const count = enabled.filter(Boolean).length;
  const result = scoreMaps(e.model.pooled, handPicked, enabled);
  const [t, l] = result.logits;
  const winner = Math.abs(t - l) < 1e-8 ? 'Tie' : t > l ? 'T' : 'L';
  const original = e.model.probabilities[0] >= 0.5 ? 0 : 1;
  const change =
    result.probabilities[original] - e.model.probabilities[original];
  const difference = (Math.abs(change) * 100).toFixed(1);
  function explainChange() {
    if (!count)
      return 'All twelve numbers are zero. Both biases are zero too, so we get two identical scores and a 50–50 split.';
    if (count === enabled.length)
      return 'All three maps count toward both scores. Switch one off to see which letter loses ground.';
    if (count === 1 && enabled[0] && e.example === 0 && winner === 'L')
      return 'Why L? The vertical stroke lights up the left half of the map. Our weights favor L on that side. Turn Horizontal back on to give the CNN a clue about the top of the T.';
    if (difference === '0.0')
      return 'The percentages stayed the same to one decimal place. Try another filter.';
    const setting =
      count === 1
        ? 'only ' + featureNames[enabled.indexOf(true)] + ' on'
        : featureNames[enabled.indexOf(false)] + ' off';
    return `With ${setting}, the probability of ${labels[original]} ${change > 0 ? 'rose' : 'fell'} by ${difference} percentage ${difference === '1.0' ? 'point' : 'points'}.`;
  }
  return (
    <>
      <Pictures e={e} />
      <div className="row">
        <strong>
          Filters on · {count} of {enabled.length}
        </strong>
        <button
          className="retry"
          disabled={count === enabled.length}
          onClick={() => setEnabled(allOn)}
        >
          <RotateCcw aria-hidden="true" /> All on
        </button>
      </div>
      <fieldset
        className="segments filter-switches"
        aria-label="Include a filter in the prediction"
      >
        {featureNames.map((name, i) => (
          <button
            key={name}
            aria-label={name}
            aria-pressed={enabled[i]}
            onClick={() =>
              setEnabled((previous) =>
                previous.map((on, j) => (i === j ? !on : on)),
              )
            }
          >
            {name}
            <Grid
              name={name}
              values={result.flattened.slice(i * 4, i * 4 + 4)}
              cols={2}
            />
            <span className="switch-state" aria-hidden="true">
              <i />
              {enabled[i] ? 'On' : 'Off'}
            </span>
          </button>
        ))}
      </fieldset>
      <div className="filter-outcome" aria-live="polite" aria-atomic="true">
        <div className="row">
          <strong>{winner === 'Tie' ? 'Tie' : 'Prediction · ' + winner}</strong>
          <span>All on → Now</span>
        </div>
        <PredictionBars model={result} baseline={e.model} />
        <p className="note">{explainChange()}</p>
      </div>
    </>
  );
}

function CnnMap({
  e,
  recap,
  inspect,
}: {
  e: Experiment;
  recap: boolean;
  inspect: (step: number, trained?: boolean) => void;
}) {
  const [active, choose] = useState(1);
  const [useLearned, pickRun] = useState<boolean>();
  const trained = recap && (useLearned ?? e.training.step > 0);
  const m = trained ? e.learned : e.model;
  const { side, small } = e;
  const parts = [
    {
      title: 'Image',
      detail: 'Read the light and dark pixels',
      steps: [0],
      picture: (
        <Grid compact grayScale name="Input" values={m.input.flat()} cols={6} />
      ),
      text: recap
        ? 'You started with “' +
          e.inputs[e.example].name +
          '”. One number per pixel gives us 36 numbers.'
        : 'The image has six rows of six pixels. Each one has its own brightness.',
    },
    {
      title: 'Three filters',
      detail: 'One map per filter',
      steps: [1, 2],
      picture: m.activated.map((v, i) => (
        <Grid compact name="Filter" key={i} values={v.flat()} cols={side} />
      )),
      text: recap
        ? 'With stride ' +
          e.stride +
          ', each filter makes a ' +
          side +
          ' × ' +
          side +
          ' map. ReLU sets negative results to zero.'
        : 'Our filters look for vertical strokes, horizontal strokes and a bend where a line comes down and turns right. All three get the same picture.',
    },
    {
      title: 'Pooling',
      detail: 'Keep the strongest responses',
      steps: [3, 4],
      picture: m.pooled.map((v, i) => (
        <Grid compact key={i} name="Pool" values={v.flat()} cols={small} />
      )),
      text: recap
        ? 'Pooling leaves ' +
          small * small +
          ' ' +
          (small === 1 ? 'value' : 'values') +
          ' per filter. Flattening puts all ' +
          m.flattened.length +
          ' into one list.'
        : 'Several nearby patches can pick up the same edge. We keep the strongest response in each group of four.',
    },
    {
      title: 'Prediction',
      detail: 'Choose one label for the image',
      steps: [5, 6],
      picture: (
        <span className="mini-odds">
          {m.probabilities.map((v, i) => (
            <i key={i} style={{ width: percent(v) }} />
          ))}
        </span>
      ),
      text: recap
        ? 'After softmax, T gets ' +
          percent(m.probabilities[0]) +
          ' and L gets ' +
          percent(m.probabilities[1]) +
          '.'
        : 'Both letters get a score from all three maps. The higher score decides which letter the CNN predicts.',
    },
  ];
  return (
    <div className="cnn-map">
      {recap && (
        <Options
          name="Recap filters"
          items={[
            'Hand-picked',
            e.training.step
              ? 'Yours · step ' + e.training.step
              : 'Yours · untrained',
          ]}
          index={Number(trained)}
          change={(i) => pickRun(i === 1)}
        />
      )}
      {parts.map(({ title, detail, picture }, i) => (
        <div key={title}>
          {i !== 0 && <ArrowDown className="flow-down" size={17} />}
          <button
            className="cnn-node"
            aria-pressed={i === active}
            onClick={() => choose(i)}
          >
            <span className="node-pic">{picture}</span>
            <span>
              <strong>{title}</strong>
              <small>{detail}</small>
            </span>
          </button>
        </div>
      ))}
      <p className="note" aria-live="polite">
        {parts[active].text}
      </p>
      {recap && (
        <div className="cnn-links">
          {parts[active].steps.map((step) => (
            <button
              key={step}
              aria-haspopup="dialog"
              onClick={() => inspect(step, trained)}
            >
              {steps[step].short}
              <ArrowUpRight size={14} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Figure({
  e,
  chapter,
  active,
  inspect,
}: {
  e: Experiment;
  chapter: number;
  active: boolean;
  inspect: (step: number, trained?: boolean) => void;
}) {
  switch (cnnChapterIds[chapter]) {
    case 'overview':
    case 'recap':
      return (
        <CnnMap
          e={e}
          recap={cnnChapterIds[chapter] === 'recap'}
          inspect={inspect}
        />
      );
    case 'input':
      return <Pixels e={e} />;
    case 'filters':
      return (
        <FilterMatch e={e}>
          <PatchImage e={e} jump={e.select} />
        </FilterMatch>
      );
    case 'letter-filters':
      return <LetterFilters />;
    case 'shared-features':
      return <SharedFeatures e={e} inspect={inspect} />;
    case 'training':
      return <TrainFilters training={e.training} />;
    case 'compare':
      return (
        <>
          <Pictures e={e} />
          <Replay e={e} active={active} inspect={inspect} />
        </>
      );
    case 'convolution':
      return <Convolution e={e} active={active} />;
    case 'relu':
      return <Relu e={e} />;
    case 'pooling':
      return <Pool e={e} />;
    case 'flatten':
      return <Flatten e={e} />;
    case 'class-scores':
      return <Scores e={e} />;
    case 'softmax':
      return <Softmax e={e} />;
    case 'filter-test':
      return <FilterTest e={e} />;
  }
}

export function MathNote({ chapter, e }: { chapter: number; e: Experiment }) {
  const notes = [
    null,
    null,
    [
      'Why just one number?',
      'A grayscale image has one brightness channel. A color image often has three channels, one each for red, green and blue.',
    ],
    null,
    [
      'Where are the nine weights?',
      'The ' +
        directions[e.channel].toLowerCase() +
        ' filter uses these three rows of weights. Multiply each pixel by the weight in the same spot, then add all nine products.',
      kernels[e.channel].values
        .map((row) => row.map((v) => String(v).padStart(2)).join('  '))
        .join('\n'),
    ],
    [
      'What does ReLU let a CNN learn?',
      'ReLU stands for rectified linear unit. It follows two different rules depending on the sign of the input. That switch is what makes it nonlinear. If we stacked layers that only multiplied by fixed weights and added biases, we could replace them all with one such layer. With ReLU in between, later layers can learn more complex patterns, like a corner where two edges meet.',
      'ReLU(x) = max(0, x)',
    ],
    [
      'Why does the map shrink?',
      'For pooling we move two cells at a time, so neighboring squares don’t overlap. A ' +
        e.side +
        ' × ' +
        e.side +
        ' map becomes ' +
        e.small +
        ' × ' +
        e.small +
        '.',
    ],
    [
      'Could we pick different numbers?',
      'Yes. Doubling the stroke weights to −1, +2, −1 would double the response. We could also rotate the corner filter to look for a bend facing another way. A CNN can learn several of these patterns in the same layer.',
    ],
    [
      'Do we always need three filters?',
      'We chose three to make the maps easy to compare. A bigger CNN can have dozens or hundreds of filters in a layer. The number of possible answers only sets the size of the final score list in this classifier.',
    ],
    [
      'What if we changed the order?',
      'We’d need to move the weights in the next layer too, so each number still gets multiplied by the right weight.',
    ],
    [
      'Who picked these scoring weights?',
      'We did. A horizontal stroke near the top makes a T more likely, so we gave it a weight of 0.4 for T and −0.2 for L. Near the bottom we swapped those weights. These are just example values. Later you’ll train the CNN to learn its own weights and starting scores, called biases.',
    ],
    [
      'How does softmax split the total?',
      'Raise e (about 2.718) to each score, then divide each result by their sum. Subtracting the larger score from both first keeps the numbers small and gives the same percentages.',
    ],
    [
      'Why does a bend near the bottom favor L?',
      'We gave the bottom two squares of the corner map a weight of +0.2 for L and −0.2 for T. The 3 at the bend of the original L adds 0.6 to its score and takes 0.6 away from T. At the top, we reversed the weights. These are guesses we made for this example.',
    ],
  ];
  if (cnnChapterIds[chapter] === 'filters') return <PatchExperiment e={e} />;
  if (cnnChapterIds[chapter] === 'training') return <WeightUpdate />;
  const note = notes[chapter];
  return note ? (
    <details className="math">
      <summary>{note[0]}</summary>
      <div>
        {note[1]}
        {note[2] && <pre>{note[2]}</pre>}
        {cnnChapterIds[chapter] === 'softmax' && (
          <>
            {' '}
            For the T bar in this picture, use T’s score on top and include both
            scores below.
            <Equation>{String.raw`P(\mathrm{T})=\frac{e^{${e.model.logits[0].toFixed(2)}}}{e^{${e.model.logits[0].toFixed(2)}}+e^{${e.model.logits[1].toFixed(2)}}}\approx ${(e.model.probabilities[0] * 100).toFixed(1)}\%`}</Equation>
            Giving both scores the same boost multiplies top and bottom by the
            same factor. Only their gap matters.
          </>
        )}
      </div>
    </details>
  ) : null;
}
