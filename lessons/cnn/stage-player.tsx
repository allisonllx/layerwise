'use client';
import { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { type CnnModel, format } from './model';
import { steps } from './stages';
import ChannelOverview from './channel-overview';
import { useMapFlight } from './use-map-flight';
import { useSceneHeight } from './use-scene-height';
import { stageFocus } from './stage-focus';
import { heatmapCell } from '../../lib/reader-heatmap';
export default function StagePlayer({
  trained,
  initialFeature,
  model,
  step,
  channel,
  selected,
  onSelect,
  onChannel,
}: {
  trained: boolean;
  initialFeature: number;
  model: CnnModel;
  step: number;
  channel: number;
  selected: number;
  onSelect: (i: number) => void;
  onChannel: (i: number) => void;
}) {
  const [progress, setProgress] = useState(0),
    [playing, setPlaying] = useState(false);
  const [classIndex, setClassIndex] = useState(0);
  const [feature, setFeature] = useState(initialFeature);
  const active = playing && progress < 100;
  const canvas = useRef<HTMLDivElement>(null);
  const hasOverview = step >= 2 && step <= 4;
  const overviewAmount = hasOverview
    ? Math.max(0, Math.min(1, (progress - 65) / 35))
    : 0;
  const sceneRef = useRef<HTMLDivElement>(null);
  const sourceMapRef = useRef<HTMLDivElement>(null);
  const targetMapRef = useRef<HTMLDivElement>(null);
  const flightStyle = useMapFlight(
    sceneRef,
    sourceMapRef,
    targetMapRef,
    overviewAmount,
    step === 4,
  );
  const sceneStyle = useSceneHeight(
    sceneRef,
    Math.min(1, overviewAmount / 0.36),
  );
  const operationProgress = hasOverview
    ? Math.min(100, progress / 0.65)
    : progress;
  const frame = stageFocus(
    model,
    step,
    channel,
    selected,
    classIndex,
    feature,
    operationProgress,
  );
  const d = frame.detail;
  const activeClass = frame.output;
  const activeFeature = frame.activeFeature;
  useEffect(() => {
    if (!active) return;
    let previous = performance.now();
    let timer: number;
    const tick = () => {
      const now = performance.now();
      const delta = (now - previous) / (hasOverview ? 85 : 60);
      previous = now;
      setProgress((p) => Math.min(100, p + delta));
      timer = requestAnimationFrame(tick);
    };
    timer = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(timer);
  }, [active, hasOverview]);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) setPlaying(false);
    });
    if (canvas.current) observer.observe(canvas.current);
    const pause = () => {
      if (document.hidden) setPlaying(false);
    };
    document.addEventListener('visibilitychange', pause);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', pause);
    };
  }, []);
  const source =
    step === 0
      ? model.input
      : step === 2
        ? model.convolution[channel]
        : step === 3
          ? model.activated[channel]
          : step === 4
            ? model.pooled[frame.displayChannel]
            : step === 5
              ? [model.flattened]
              : [model.logits];
  const target =
    step === 0
      ? model.input
      : step === 2
        ? model.activated[channel]
        : step === 3
          ? model.pooled[frame.displayChannel]
          : step === 4
            ? [model.flattened]
            : step === 5
              ? [model.logits]
              : [model.probabilities];
  const scale = Math.max(
    0.1,
    ...source.flat().map(Math.abs),
    ...target.flat().map(Math.abs),
    ...(step === 2 ? model.activated : model.pooled).flat(2).map(Math.abs),
  );
  function grid(matrix: number[][], isOutput: boolean) {
    return (
      <div
        className="cnn-stage-grid"
        ref={isOutput && hasOverview ? sourceMapRef : undefined}
        style={{
          visibility:
            isOutput && overviewAmount > 0 && flightStyle
              ? 'hidden'
              : undefined,
          gridTemplateColumns: `repeat(${matrix[0].length === 12 ? 4 : matrix[0].length}, minmax(0,1fr))`,
        }}
      >
        {matrix.flat().map((value, i) => {
          const highlighted = isOutput
            ? i === frame.output
            : frame.sources.includes(i);
          const fill = heatmapCell(
            value,
            step === 6 && isOutput ? 1 : scale,
            false,
          );
          const shown =
            !isOutput || frame.order.slice(0, frame.visible).includes(i);
          const label =
            (step >= 5 && isOutput) || step === 6
              ? `Class ${i === 0 ? 'T' : 'L'}`
              : step === 4 && isOutput
                ? `Feature ${i}`
                : `Row ${Math.floor(i / matrix[0].length)}, column ${i % matrix[0].length}`;
          return (
            <button
              key={i}
              className={'cnn-cell ' + (highlighted ? 'selected-output' : '')}
              style={
                shown
                  ? {
                      background:
                        step === 0 && !isOutput
                          ? `rgb(${[1, 1, 1].map(() => Math.round(value * 255)).join(',')})`
                          : fill.color,
                      color:
                        step === 0 && !isOutput && value < 0.54
                          ? 'white'
                          : 'var(--ink)',
                    }
                  : {}
              }
              aria-label={`${isOutput ? 'Output' : 'Input'} ${label}: ${shown ? format(value) : 'not revealed'}`}
              onClick={() => {
                if (step >= 5) {
                  if (step === 5 && !isOutput) setFeature(i);
                  else setClassIndex(i);
                  setProgress(0);
                  setPlaying(false);
                } else if (step === 4) {
                  const side = model.pooled[0].length;
                  const within = i % (side * side);
                  onChannel(
                    isOutput
                      ? Math.floor(i / (side * side))
                      : frame.displayChannel,
                  );
                  onSelect(
                    Math.floor(within / side) *
                      2 *
                      model.convolution[0].length +
                      (within % side) * 2,
                  );
                  setProgress(0);
                  setPlaying(false);
                } else if (step === 0 || step === 2) {
                  onSelect(i);
                  setProgress(0);
                  setPlaying(false);
                } else if (step === 3) {
                  const rr = isOutput
                    ? Math.floor(i / target[0].length) * 2
                    : Math.floor(i / source[0].length);
                  const cc = isOutput
                    ? (i % target[0].length) * 2
                    : i % source[0].length;
                  onSelect(rr * model.convolution[0].length + cc);
                  setProgress(0);
                  setPlaying(false);
                }
              }}
            >
              {step === 0 && !isOutput
                ? ''
                : shown
                  ? step === 6 && isOutput
                    ? `${(value * 100).toFixed(1)}%`
                    : format(value)
                  : '·'}
            </button>
          );
        })}
      </div>
    );
  }
  return (
    <div className="canvas" ref={canvas}>
      <div className="canvas-toolbar">
        <span>
          <i className="live-dot" />
          {overviewAmount > 0
            ? overviewAmount < 0.48
              ? 'Your map'
              : step === 4
                ? 'Three maps feed the list'
                : 'See all feature channels'
            : operationProgress < frame.focusEnd
              ? 'Follow one calculation'
              : 'Fill in the remaining values'}
        </span>
        <button
          className="secondary"
          onClick={() => {
            setProgress(100);
            setPlaying(false);
          }}
        >
          Show complete result
        </button>
      </div>
      <div className="transformation cnn-playback">
        <div className="transformation-controls">
          <button
            className="secondary"
            onClick={() => {
              if (progress === 100) setProgress(0);
              setPlaying(!active);
            }}
          >
            {active ? (
              <Pause size={16} />
            ) : progress === 100 ? (
              <RotateCcw size={16} />
            ) : (
              <Play size={16} />
            )}{' '}
            {active ? 'Pause' : progress === 100 ? 'Replay' : 'Play'}
          </button>
          <input
            aria-label="Stage progress"
            type="range"
            min="0"
            max="100"
            value={progress}
            onChange={(e) => {
              setPlaying(false);
              setProgress(Number(e.target.value));
            }}
          />
        </div>
        <p className="transformation-note">
          Play or drag at your own pace. The highlighted location connects the
          input to its output.
        </p>
      </div>
      <div
        className="cnn-scene"
        ref={sceneRef}
        style={
          sceneStyle && flightStyle && overviewAmount > 0
            ? {
                height: Math.max(
                  sceneStyle.height,
                  flightStyle.top + flightStyle.height + 24,
                ),
              }
            : sceneStyle
        }
      >
        <div
          className="cnn-focus-scene"
          aria-hidden={overviewAmount >= 0.5}
          inert={overviewAmount >= 0.5}
          style={{
            opacity: Math.max(0, 1 - overviewAmount / 0.22),
          }}
        >
          <div className="cnn-stage-pair">
            <section>
              <h3 className="cnn-input-tone">
                {step === 0
                  ? 'Grayscale image'
                  : step === 2
                    ? 'Convolution output'
                    : step === 3
                      ? 'After ReLU'
                      : step === 4
                        ? `Pooled channel ${frame.displayChannel}`
                        : step === 5
                          ? 'All pooled features'
                          : 'Class logits'}
              </h3>
              <p className="cnn-axis">
                {step < 5 ? 'Rows (↓) · Columns (→)' : 'Features / classes (→)'}{' '}
                · indices from 0
              </p>
              {grid(source, false)}
            </section>
            <span className="cnn-operator" aria-hidden="true">
              →
            </span>
            <section>
              <h3 className="cnn-output-tone">
                {step === 0 ? 'Pixel values' : steps[step].short + ' output'}
              </h3>
              <p className="cnn-axis">
                {step === 4
                  ? 'Channels 0, 1 and 2'
                  : step >= 5
                    ? 'Letter T / Letter L'
                    : 'Same channel · rows (↓), columns (→)'}
              </p>
              {grid(target, true)}
            </section>
          </div>
          <div className="cnn-stage-explanation">
            <span className="section-label">
              {step === 4 ? 'PRESERVE THE VALUE' : 'CURRENT CALCULATION'}
            </span>
            <pre>
              {step === 5
                ? `Class ${activeClass === 0 ? 'T' : 'L'} · feature ${activeFeature}: ${format(model.flattened[activeFeature])} × (${format(model.weights[activeFeature][activeClass])}) = ${format(model.flattened[activeFeature] * model.weights[activeFeature][activeClass])}\n${frame.products} of ${model.flattened.length} products added · sum + bias = ${format(model.bias[activeClass] + frame.featureOrder.slice(0, frame.products).reduce((sum, i) => sum + model.flattened[i] * model.weights[i][activeClass], 0))}`
                : step === 6
                  ? operationProgress < 15
                    ? `Subtract max: ${format(model.logits[activeClass])} − ${format(Math.max(...model.logits))} = ${format(model.logits[activeClass] - Math.max(...model.logits))}`
                    : operationProgress < frame.focusEnd
                      ? `Exponentiate: exp(${format(model.logits[activeClass] - Math.max(...model.logits))}) = ${format(model.exponentials[activeClass])}`
                      : `Normalise: ${format(model.exponentials[activeClass])} / ${format(model.denominator)} = ${format(model.probabilities[activeClass])}`
                  : d.calculation}
            </pre>
            {step === 4 && (
              <p>
                Each row in this list holds the four values from one channel.
              </p>
            )}
            {step === 5 && (
              <p>
                Each feature has a weight for T and a weight for L. Both letters
                use all twelve features.{' '}
                {trained
                  ? 'Training updated these weights along with the filters and biases.'
                  : 'We picked the scoring weights by hand and set both biases to zero.'}
              </p>
            )}
          </div>
        </div>
        {hasOverview && (
          <div
            className="cnn-overview-scene"
            inert={overviewAmount < 0.5}
            aria-hidden={overviewAmount < 0.5}
          >
            <ChannelOverview
              trained={trained}
              maps={step === 2 ? model.activated : model.pooled}
              channel={channel}
              amount={Math.max(0, Math.min(1, (overviewAmount - 0.85) / 0.15))}
              colorScale={scale}
              selectedGridRef={step === 4 ? undefined : targetMapRef}
              vectorRef={step === 4 ? targetMapRef : undefined}
              hideSelectedGrid={step !== 4 && overviewAmount < 1}
              hideVector={step === 4 && overviewAmount < 1}
              flatten={step === 4}
              onInspect={(c, i) => {
                onChannel(c);
                const side = model.pooled[0].length;
                onSelect(
                  step === 2
                    ? i
                    : Math.floor(i / side) * 2 * model.convolution[0].length +
                        (i % side) * 2,
                );
                setProgress(0);
                setPlaying(false);
              }}
            />
          </div>
        )}
        {hasOverview &&
          overviewAmount > 0 &&
          overviewAmount < 1 &&
          flightStyle && (
            <div
              className={
                'cnn-map-flight ' + (step === 4 ? 'cnn-vector-flight' : '')
              }
              aria-hidden="true"
              style={{
                ...flightStyle,
                gridTemplateColumns: `repeat(${step === 4 ? 4 : target[0].length}, minmax(0,1fr))`,
                gap: step === 4 ? 6 : 6 - 2 * overviewAmount,
                padding: step === 4 ? 4 : 4 * (1 - overviewAmount),
              }}
            >
              {target.flat().map((value, i) => {
                const fill = heatmapCell(value, scale, false);
                return (
                  <span
                    className="cnn-cell"
                    key={i}
                    style={{
                      background: fill.color,
                      color: 'var(--ink)',
                    }}
                  >
                    {format(value)}
                  </span>
                );
              })}
              {step !== 4 && (
                <span
                  className="cnn-flight-label"
                  style={{
                    opacity: Math.max(
                      0,
                      1 - Math.abs(overviewAmount - 0.4) / 0.25,
                    ),
                  }}
                >
                  This result stays in feature channel {channel}
                </span>
              )}
            </div>
          )}
      </div>
    </div>
  );
}
