'use client';
import LessonSummary from '../../components/lesson-summary';
import LessonStep from '../../components/lesson-step';
import ModelScale from '../../components/model-scale';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Calculator, X, ArrowLeft, ArrowRight } from 'lucide-react';
import type { Experiment } from './experiments';
import PipelineShape from './pipeline-shape';
import ConvolutionStep from './lesson';
import StagePlayer from './stage-player';
import { handPicked, runCnn, kernels, featureNames } from './model';
import { steps, describeStage } from './stages';

export default function Calculations({
  initialStep,
  trained,
  initial,
  close,
}: {
  initialStep: number;
  trained: boolean;
  initial: Experiment;
  close: () => void;
}) {
  const [step, setStep] = useState(initialStep),
    [example, setExample] = useState(initial.example),
    [stride, setStride] = useState(initial.stride),
    [channel, setChannel] = useState(initial.channel),
    [selected, setSelected] = useState(
      initialStep === 0 ? initial.pixel : initial.cell,
    ),
    [navigation, setNavigation] = useState(0),
    [answer, setAnswer] = useState<number | null>(null);
  const heading = useRef<HTMLDivElement>(null);
  const { letterTask, inputs } = initial;
  const filters = letterTask
    ? trained
      ? initial.training.current.params
      : handPicked
    : undefined;
  const available = letterTask ? steps : steps.slice(0, 4);
  const end = available.length - 1;
  const names = letterTask ? featureNames : kernels.map((k) => k.name);
  const model = useMemo(
    () => runCnn(initial.images[example], stride, filters),
    [initial.images, example, stride, filters],
  );
  const current = steps[step],
    d = describeStage(model, step, channel, selected);
  function go(n: number) {
    setStep(n);
    if (n > 0)
      setSelected((i) => Math.min(i, model.convolution[0].length ** 2 - 1));
    setAnswer(null);
    setNavigation((v) => v + 1);
  }
  useLayoutEffect(() => {
    if (!navigation) return;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'start' });
  }, [navigation]);
  const controls = (
    <nav className="cnn-continue" aria-label="CNN lesson steps">
      <button
        className="secondary"
        disabled={step === 0}
        onClick={() => go(step - 1)}
      >
        <ArrowLeft size={16} />
        Back
      </button>
      <span className="muted">
        {step + 1} / {available.length}
      </span>
      <button
        className="primary"
        onClick={() => go(step === end ? 0 : step + 1)}
      >
        {step === end ? 'Back to the start' : 'Next step'}
        <ArrowRight size={16} />
      </button>
    </nav>
  );
  return (
    <main className="cnn-lesson">
      <header className="calculation-header">
        <strong>
          <Calculator size={20} /> CNN calculations{' '}
          {trained && ' · Step ' + initial.training.step}
        </strong>
        <button
          className="calc-close"
          onClick={close}
          aria-label="Close calculations"
        >
          <X size={19} />
        </button>
      </header>
      <div className="workspace">
        <nav className="calc-index" aria-label="Calculation steps">
          <div>
            <h2>{letterTask ? 'Letter classifier' : 'Lighthouse edges'}</h2>
            {available.map((s, i) => (
              <LessonStep
                key={s.short}
                index={i}
                label={s.short}
                active={step === i}
                onClick={() => go(i)}
              />
            ))}
          </div>
          <p>
            One image, {names.length} filters.{' '}
            {letterTask
              ? 'Both letters use every map.'
              : 'Here we stop after pooling.'}
          </p>
        </nav>
        <section className="lesson">
          <label className="calc-picker">
            Calculation
            <select
              aria-label="Jump to calculation"
              value={step}
              onChange={(e) => go(+e.target.value)}
            >
              {available.map((item, i) => (
                <option key={i} value={i}>
                  {i + 1}. {item.short}
                </option>
              ))}
            </select>
          </label>
          <div className="lesson-heading" ref={heading} tabIndex={-1}>
            <div>
              <div className="eyebrow">
                {letterTask ? 'LETTERS' : 'LIGHTHOUSE'} · STEP {step + 1} OF{' '}
                {available.length} ·{' '}
                {trained
                  ? 'YOUR FILTERS · TRAINING STEP ' + initial.training.step
                  : 'HAND-PICKED FILTERS'}
              </div>
              <h1>{current.title}</h1>
            </div>
          </div>
          <div className="journey-question">
            <span className="section-label">
              {step === 0
                ? 'GRAYSCALE INPUT · ONE CHANNEL'
                : step < 5
                  ? `INSPECTING FEATURE CHANNEL ${channel} · ${names.length} MAPS · LOCATION [${d.r}, ${d.c}]`
                  : 'COMBINING THREE FEATURE CHANNELS'}
            </span>
            <p>{current.question}</p>
            <span className="watch-for">{current.watch}</span>
          </div>
          <div className="cnn-settings">
            <label>
              Image
              <select
                value={example}
                onChange={(e) => setExample(Number(e.target.value))}
              >
                {inputs.map((v, i) => (
                  <option key={v.name} value={i}>
                    {v.name}
                    {initial.images[i] !== v.values ? ' (edited)' : ''}
                  </option>
                ))}
              </select>
            </label>
            {step > 0 && step < 5 && (
              <fieldset className="cnn-channel-picker">
                <legend className="section-label">Inspect channel</legend>
                <div className="cnn-channel-options">
                  {names.map((name, i) => (
                    <button
                      key={i}
                      className="secondary"
                      aria-pressed={channel === i}
                      onClick={() => setChannel(i)}
                    >
                      <span>Channel {i}</span>
                      <small>{trained ? 'Your filter ' + (i + 1) : name}</small>
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            {!letterTask && step === 1 && (
              <label>
                Stride
                <select
                  value={stride}
                  onChange={(e) => {
                    setStride(+e.target.value);
                    setSelected(0);
                  }}
                >
                  <option value={1}>1 pixel</option>
                  <option value={2}>2 pixels</option>
                </select>
              </label>
            )}
            <span className="muted">
              {step === 0
                ? 'Every filter sees the same grayscale image.'
                : `Each channel keeps its own map. Stride ${stride}.`}
            </span>
          </div>
          {step === 1 ? (
            <ConvolutionStep
              key={`${example}-${channel}-${stride}`}
              model={model}
              trained={trained}
              kernelIndex={channel}
              setKernelIndex={setChannel}
              setStride={(n) => {
                setStride(n);
                setSelected(0);
              }}
              stride={stride}
              selected={selected}
              setSelected={setSelected}
              navigation={controls}
            />
          ) : (
            <>
              <StagePlayer
                trained={trained}
                initialFeature={d.featureIndex}
                key={`${step}-${example}-${stride}-${channel}-${selected}`}
                model={model}
                step={step}
                channel={channel}
                selected={selected}
                onChannel={setChannel}
                onSelect={(i) =>
                  setSelected(
                    Math.min(
                      i,
                      (step === 0 ? 36 : model.convolution[0].length ** 2) - 1,
                    ),
                  )
                }
              />

              <p className="rounding-note">
                We round the numbers on screen to two decimal places. The model
                uses full precision.
              </p>
              <section className="journey-takeaway">
                <span className="section-label">THE TAKEAWAY</span>
                <h2>{current.takeaway}</h2>
                <p>{current.idea}</p>
              </section>
              {step === 6 && <LessonSummary lesson="cnn" />}
              {controls}
              <section className="journey-depth" key={step}>
                <div className="depth-heading">
                  <h2>A closer look</h2>
                </div>
                <ModelScale lesson="cnn" />
                <details className="journey-detail">
                  <summary>Where did these inputs come from?</summary>
                  <div className="cnn-detail-body">
                    <p>{d.origin}</p>
                    {step > 0 && (
                      <button
                        className="secondary"
                        onClick={() => go(step - 1)}
                      >
                        Return to {steps[step - 1].short}
                      </button>
                    )}
                  </div>
                </details>
                <details className="journey-detail">
                  <summary>How do the dimensions fit?</summary>
                  <div className="cnn-detail-body">
                    <p>
                      {step < 4
                        ? 'Axis order: [batch, channels, height, width].'
                        : 'Vectors use [batch, features] or [batch, classes].'}{' '}
                      Batches stay separate throughout the network.
                    </p>
                    <div className="cnn-shapes">
                      <p>
                        <b className="cnn-input-tone">Input</b>
                        <PipelineShape
                          shape={d.inputShape}
                          classes={step === 6}
                        />
                      </p>
                      <p>
                        <b className="cnn-output-tone">Output</b>
                        <PipelineShape
                          shape={d.outputShape}
                          classes={step >= 5}
                        />
                      </p>
                    </div>
                    <p>
                      {step === 0
                        ? 'One image has one grayscale channel, six rows and six columns.'
                        : step === 2
                          ? 'ReLU changes values element by element. All four dimensions stay the same.'
                          : step === 3
                            ? `A 2 × 2 window and stride 2 divide each spatial dimension by two here. We keep all ${names.length} channels. ${model.convolution[0].length} × ${model.convolution[0].length} becomes ${model.pooled[0].length} × ${model.pooled[0].length}.`
                            : step === 4
                              ? `${names.length} channels × ${model.pooled[0].length} rows × ${model.pooled[0].length} columns = ${model.flattened.length} features. The order is channel, row, column.`
                              : step === 5
                                ? `[1, ${model.flattened.length}] × [${model.flattened.length}, 2] + bias [2] = [1, 2]. Each class combines all features.`
                                : 'Softmax normalises over the two classes of this image, preserving [1, 2].'}
                    </p>
                  </div>
                </details>
                <details className="journey-detail">
                  <summary>How would I write this?</summary>
                  <div className="cnn-detail-body">
                    <span className="section-label">PSEUDOCODE</span>
                    <pre>{d.code}</pre>
                  </div>
                </details>
                <details className="journey-detail">
                  <summary>How was this number calculated?</summary>
                  <div className="cnn-detail-body">
                    <pre className="cnn-worked">{d.calculation}</pre>
                    {step === 6 && (
                      <p>
                        Subtracting the maximum keeps exponentials numerically
                        stable without changing the probabilities. The
                        denominator is the sum of both exponentials.
                      </p>
                    )}
                  </div>
                </details>
                {(step === 2 || step === 4 || step === 6) && (
                  <details className="journey-detail intuition-check">
                    <summary>
                      Try a quick prediction <span>optional</span>
                    </summary>
                    <div className="intuition-body">
                      <p>
                        {step === 2
                          ? 'Does ReLU change the number of channels?'
                          : step === 4
                            ? 'Does flatten add the pooled values together?'
                            : 'Does a high probability prove this model recognises the image?'}
                      </p>
                      <div className="intuition-options">
                        {['Yes', 'No'].map((a, i) => (
                          <button
                            className="secondary"
                            key={a}
                            aria-pressed={answer === i}
                            onClick={() => setAnswer(i)}
                          >
                            {a}
                          </button>
                        ))}
                      </div>
                      {answer !== null && (
                        <output className="cnn-answer">
                          {answer === 1 ? 'Correct.' : 'Not quite.'}{' '}
                          {current.idea}
                        </output>
                      )}
                    </div>
                  </details>
                )}
              </section>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
