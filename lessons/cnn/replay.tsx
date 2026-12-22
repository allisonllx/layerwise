import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { Experiment } from './experiments';
import { format, type CnnModel, letterNames as classes } from './model';
import { heatmapCell } from '../../lib/reader-heatmap';
import { limit } from './filter-labs';

const stages = [
  'Filters',
  'Convolution',
  'ReLU',
  'Max pooling',
  'Flatten',
  'Class scores',
  'Softmax',
];
const last = stages.length - 1;

const pct = (p: number) => (100 * p).toFixed(1) + '%';

function maps(m: CnnModel, stage: number) {
  switch (stage) {
    case 0:
      return m.filters;
    case 1:
      return m.convolution;
    case 2:
      return m.activated;
    case 3:
      return m.pooled;
    default: {
      return m.pooled.map((map) => [map.flat()]);
    }
  }
}

function Output({
  model,
  stage,
  scale,
}: {
  model: CnnModel;
  stage: number;
  scale: number;
}) {
  if (stage >= 5)
    return (
      <div className="replay-scores">
        {classes.map((label, i) => (
          <div key={label}>
            <span>{label}</span>
            <b>
              {stage === 5
                ? format(model.logits[i])
                : pct(model.probabilities[i])}
            </b>
            {stage === last && (
              <div className="test-rail">
                <i style={{ width: pct(model.probabilities[i]) }} />
              </div>
            )}
          </div>
        ))}
      </div>
    );
  return (
    <div className="replay-maps">
      {maps(model, stage).map((matrix, i) => (
        <div key={i}>
          <small>
            {stage === 4
              ? matrix[0].length === 1
                ? 'Slot ' + (i + 1)
                : 'Slots ' + (i * 4 + 1) + '–' + (i * 4 + 4)
              : 'Filter ' + (i + 1)}
          </small>
          <div
            className="replay-cells"
            style={{
              gridTemplateColumns:
                'repeat(' + matrix[0].length + ',minmax(0,1fr))',
            }}
          >
            {matrix.flat().map((v, j) => (
              <span
                key={j}
                style={{ background: heatmapCell(v, scale, false).color }}
              >
                {format(v).replace('-', '−')}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function takeaway(e: Experiment, stage: number) {
  const { model, learned, stride } = e;
  const answers = [model, learned].map((m) =>
    Math.sign(m.logits[0] - m.logits[1]),
  );
  const outcome = answers.includes(0)
    ? 'At least one run is tied.'
    : answers[0] === answers[1]
      ? 'Both runs favor “' + classes[answers[0] > 0 ? 0 : 1] + '”.'
      : 'The two runs disagree on this picture.';
  return [
    'These are two sets of three filters. Move the slider to see how the ones on the right change during training.',
    'Both networks scan the same picture at stride ' +
      stride +
      '. Where are the largest numbers in each map?',
    'ReLU replaces every negative value with zero. Which parts of the picture still stand out?',
    'Each square of four numbers contributes its largest value. We do this separately for each filter.',
    'Each filter contributes four values. Read the three groups in order to get the full list of twelve.',
    'Training changed the filters and the scoring weights. Open either calculation to see all twelve contributions to each score.',
    outcome +
      ' A wider gap between scores gives the leading answer a larger share.',
  ][stage];
}

function commonScale(models: CnnModel[], stage: number) {
  const values = models.flatMap((m) => maps(m, stage).flat(2));
  return Math.max(0.1, ...values.map(Math.abs));
}

export function Replay({
  e,
  active,
  inspect,
}: {
  e: Experiment;
  active: boolean;
  inspect: (step: number, trained?: boolean) => void;
}) {
  const [stage, setStage] = useState(0);
  const [playing, play] = useState(false);
  const { step, move } = e.training;
  const models = [e.model, e.learned];
  const scale = commonScale(models, stage);
  if (playing && !active) play(false);
  function jump(i: number) {
    play(false);
    setStage(i);
  }
  useEffect(() => {
    if (!active || !playing) return;
    const timeout = setTimeout(() => {
      if (stage + 1 === last) play(false);
      setStage(stage + 1);
    }, 2500);
    return () => clearTimeout(timeout);
  }, [active, playing, stage]);
  return (
    <>
      <label className="replay-slider">
        Training step
        <input
          type="range"
          aria-label="Replay training step"
          min={0}
          max={limit}
          value={step}
          onChange={(ev) => {
            play(false);
            move(+ev.target.value);
          }}
        />
        <b>
          {step} / {limit}
        </b>
      </label>
      <div className="replay-controls">
        <button
          className="action"
          onClick={() => {
            if (stage === last) setStage(0);
            play(!playing);
          }}
        >
          {playing ? <Pause /> : stage === last ? <RotateCcw /> : <Play />}
          {playing ? 'Pause' : stage === last ? 'Replay' : 'Play'}
        </button>
        <button
          aria-label="Previous stage"
          disabled={stage === 0}
          onClick={() => jump(stage - 1)}
        >
          <ChevronLeft />
        </button>
        <select
          aria-label="Replay stage"
          value={stage}
          onChange={(ev) => jump(+ev.target.value)}
        >
          {stages.map((s, i) => (
            <option key={s} value={i}>
              {i + 1}. {s}
            </option>
          ))}
        </select>
        <button
          aria-label="Next stage"
          disabled={stage === last}
          onClick={() => jump(stage + 1)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="replay-pair">
        {models.map((m, i) => {
          const title = i
            ? step
              ? 'Yours · step ' + step
              : 'Yours · untrained'
            : 'Hand-picked';
          return (
            <div key={i} className="replay-run">
              <strong>{title}</strong>
              <Output model={m} stage={stage} scale={scale} />
              <button
                aria-label={
                  'Inspect ' +
                  title +
                  ' ' +
                  (stage === 0 ? 'convolution' : stages[stage])
                }
                aria-haspopup="dialog"
                onClick={() => {
                  play(false);
                  inspect(Math.max(1, stage), i === 1);
                }}
              >
                See math <ArrowUpRight size={14} />
              </button>
            </div>
          );
        })}
      </div>
      <p className="note" aria-live="polite">
        {takeaway(e, stage)}
      </p>
      {stage !== last && (
        <button className="compare-final" onClick={() => jump(last)}>
          Compare predictions <ChevronRight size={16} />
        </button>
      )}
    </>
  );
}
