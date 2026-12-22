import { useState, type ReactNode } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { heatmapCell } from '../../lib/reader-heatmap';
import { contributions, letters, kernels, runCnn, letterNames } from './model';
import {
  batch,
  initialParameters,
  trainingStep,
  learningRate,
} from './training';
import type { Experiment } from './experiments';

function number(v: number, digits = 1) {
  return (Math.abs(v) < 0.5 * 10 ** -digits ? 0 : v)
    .toFixed(digits)
    .replace('-', '−');
}

function Weights({
  values,
  selected,
  title,
}: {
  values: number[][];
  selected?: number;
  title: string;
}) {
  const training = selected === undefined;
  return (
    <fieldset className="weight-grid" aria-label={title + ' weights'}>
      {values.flat().map((w, i) => (
        <span
          key={i}
          className={selected === i ? 'tracked' : ''}
          style={{
            background: heatmapCell(w, training ? 0.55 : 1, false).color,
          }}
        >
          {training ? number(w, 2) : w === 1 ? '+1' : number(w, 0)}
        </span>
      ))}
    </fieldset>
  );
}

function patchAt(e: Experiment) {
  return e.model.input
    .slice(e.row * e.stride, e.row * e.stride + 3)
    .map((r) => r.slice(e.col * e.stride, e.col * e.stride + 3));
}

export function PatchExperiment({ e }: { e: Experiment }) {
  const [view, change] = useState(0);
  const original = patchAt(e);
  const patch = original.map((row, r) =>
    row.map((v, c) => (view === 1 ? original[2 - c][r] : view === 2 ? 1 : v)),
  );
  return (
    <details className="math patch-experiment">
      <summary>What if we turn just this patch?</summary>
      <div>
        Try these changes on a copy. Your picture and its maps stay the same.
        <fieldset
          className="segments match-views"
          aria-label="Change a copy of the patch"
        >
          {['Original', 'Turn 90°', 'All white'].map((label, i) => (
            <button
              key={label}
              aria-pressed={view === i}
              onClick={() => change(i)}
            >
              {label}
            </button>
          ))}
        </fieldset>
        <div className="copy-comparison">
          <div className="weight-grid" aria-hidden="true">
            {patch.flat().map((v, i) => (
              <span
                key={i}
                style={{
                  background: 'hsl(205, 9%, ' + Math.round(v * 100) + '%)',
                  color: v < 0.54 ? 'white' : 'var(--ink)',
                }}
              >
                {number(v)}
              </span>
            ))}
          </div>
          <div aria-live="polite">
            {kernels.map(({ values }, i) => (
              <p key={i}>
                {i ? 'Downward' : 'Rightward'}{' '}
                <b>
                  {number(
                    contributions(patch, values, 0, 0, 1).reduce(
                      (total, t) => total + t.product,
                      0,
                    ),
                  )}
                </b>
              </p>
            ))}
          </div>
        </div>
      </div>
    </details>
  );
}

export function FilterMatch({
  e,
  children,
}: {
  e: Experiment;
  children: ReactNode;
}) {
  const [pixel, pick] = useState(5);
  const patch = patchAt(e);
  const results = kernels.map((k) => {
    const terms = contributions(patch, k.values, 0, 0, 1);
    const sum = (sign: number) =>
      terms.filter((t) => t.weight === sign).reduce((a, t) => a + t.value, 0);
    return {
      add: sum(1),
      subtract: sum(-1),
      score: sum(1) - sum(-1),
      term: terms[pixel],
    };
  });
  return (
    <>
      <div className="tile-pair patch-demo">
        {children}
        <ArrowRight aria-hidden="true" />
        <div>
          <strong>Patch {e.cell + 1} · enlarged</strong>
          <fieldset className="weight-grid" aria-label="Pick a pixel">
            {patch.flat().map((v, i) => (
              <button
                key={i}
                aria-pressed={pixel === i}
                aria-label={
                  'Row ' +
                  (1 + Math.floor(i / 3)) +
                  ', column ' +
                  (1 + (i % 3)) +
                  ', brightness ' +
                  number(v)
                }
                onClick={() => pick(i)}
                style={{
                  background: 'hsl(205, 9%, ' + Math.round(v * 100) + '%)',
                  color: v < 0.54 ? 'white' : 'var(--ink)',
                }}
              >
                {number(v)}
              </button>
            ))}
          </fieldset>
        </div>
      </div>
      <p className="patch-guide">
        Follow the highlighted pixel through both filters.
      </p>
      <div className="weight-pair">
        {results.map(({ add, subtract, term, score }, i) => {
          const title = i ? 'Downward' : 'Rightward';
          return (
            <div key={title}>
              <strong>{title}</strong>
              <Weights
                title={title}
                values={kernels[i].values}
                selected={pixel}
              />
              <small>
                {number(term.value)} × {term.weight < 0 ? '(−1)' : term.weight}{' '}
                = {number(term.product)}
              </small>
              <button
                className="filter-total"
                aria-pressed={e.channel === i}
                onClick={() => e.filter(i)}
                aria-label={
                  'Follow the ' +
                  title.toLowerCase() +
                  ' response of ' +
                  number(score) +
                  ' on the next map'
                }
              >
                <small>{i ? 'Bottom − top' : 'Right − left'}</small>
                {number(add)} − {number(subtract)} = <b>{number(score)}</b>
              </button>
            </div>
          );
        })}
      </div>
      <p aria-live="polite" className="note">
        We’ll follow the {e.channel ? 'downward' : 'rightward'} result,{' '}
        <b>{number(results[e.channel].score)}</b>, onto its map. Pick either
        result to change which map you see first.
      </p>
    </>
  );
}

export const limit = 20;
const firstStep = trainingStep(initialParameters());

export function WeightUpdate() {
  const before = firstStep.params.filters[0][0][2],
    slope = firstStep.gradient[0][0][2],
    after = firstStep.updated.filters[0][0][2];
  return (
    <details className="math">
      <summary>How does one weight change?</summary>
      <div>
        Take the top right weight in filter 1. On the first step,
        backpropagation gives it a negative gradient ({number(slope, 3)}). That
        means increasing this weight a little should lower the loss.
        <pre>
          New weight = old weight − learning rate × gradient{'\n'}
          {number(before, 3)} − {learningRate} × ({number(slope, 3)}) ≈{' '}
          {number(after, 3)}
        </pre>
        The learning rate is how much of the gradient we use. Here we take a
        fifth of it on each step. Repeating this process is called gradient
        descent.
      </div>
    </details>
  );
}

function Sample({ image }: { image: number[][] }) {
  return (
    <span className="cnn-sample" aria-hidden="true">
      {image.flat().map((v, i) => (
        <i
          key={i}
          style={{ background: 'hsl(205, 9%, ' + Math.round(v * 100) + '%)' }}
        />
      ))}
    </span>
  );
}
export function useTraining() {
  const [history, record] = useState([firstStep]);
  const [step, show] = useState(0);
  const current = history[step];
  function move(next: number) {
    const target = Math.min(limit, next);
    if (target >= history.length) {
      const steps = history.slice();
      while (steps.length <= target)
        steps.push(trainingStep(steps[steps.length - 1].updated));
      record(steps);
    }
    show(target);
  }
  return { history, step, move, current };
}
export function TrainFilters({
  training,
}: {
  training: ReturnType<typeof useTraining>;
}) {
  const { history, step, move, current } = training;
  const test = letters
    .slice(0, 2)
    .map(({ values }, i) => runCnn(values, 1, current.params).probabilities[i]);
  return (
    <>
      <div className="weight-pair training-set">
        {letterNames.map((title, i) => (
          <div key={title}>
            <strong>{title}</strong>
            <div
              className="training-examples"
              aria-label={'Four images labeled ' + title}
            >
              {batch
                .filter((x) => x.label === i)
                .map(({ image }, j) => (
                  <Sample key={j} image={image} />
                ))}
            </div>
          </div>
        ))}
      </div>
      <div className="weight-pair trained-bank">
        {current.params.filters.map((values, i) => (
          <div key={i}>
            <strong>Filter {i + 1}</strong>
            <Weights title={'Filter ' + (i + 1)} values={values} />
          </div>
        ))}
      </div>
      <div className="learned-readout">
        <span>Weights for slot 1</span>
        {letterNames.map((label, i) => (
          <span key={label}>
            {label} weight <b>{number(current.params.weights[0][i], 3)}</b>
          </span>
        ))}
      </div>
      <div className="train-readout" aria-live="polite">
        <span>
          Step <b>{step}</b> / {limit}
        </span>
        <span>
          Loss{' '}
          <b>
            {step > 0 && number(history[0].loss, 3) + ' → '}
            {number(current.loss, 3)}
          </b>
        </span>
      </div>
      <div className="train-controls">
        <button
          className="action"
          onClick={() => move(step + 1)}
          disabled={step === limit}
        >
          Train 1 step
        </button>
        <button onClick={() => move(step + 5)} disabled={step === limit}>
          {step >= limit - 5 ? 'Finish' : '+5 steps'}
        </button>
        <button
          aria-label="Reset training"
          onClick={() => move(0)}
          disabled={!step}
        >
          <RotateCcw size={16} />
        </button>
      </div>
      <input
        type="range"
        aria-label="Training step"
        value={step}
        min={0}
        max={limit}
        onChange={(ev) => move(+ev.target.value)}
      />
      <div className="training-test">
        <strong>Two pictures outside the training set</strong>
        <small>Probability given to the correct label</small>
        {test.map((p, i) => (
          <div key={i} className="test-score">
            <Sample image={letters[i].values} />
            <span>Letter {letterNames[i]}</span>
            <span className="test-rail">
              <i style={{ width: p * 100 + '%' }} />
            </span>
            <b>{number(p * 100)}%</b>
          </div>
        ))}
      </div>
      <p className="note">
        {step === 0
          ? 'Both guesses start close to a coin toss. Each step updates all three filters and the weights that score T and L.'
          : step < 6
            ? 'The loss is an average over eight pictures. It can go down even if the CNN gets a little worse at one of them.'
            : 'The filters look different from the ones we drew. Check how often the correct letter gets the higher score on these two new pictures.'}
      </p>
    </>
  );
}
