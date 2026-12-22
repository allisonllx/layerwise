'use client';
import LessonSummary from '../../components/lesson-summary';
import { stages, stepNames } from './architecture';
import LessonStep from '../../components/lesson-step';
import ModelScale from '../../components/model-scale';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import {
  X,
  Calculator,
  BookOpen,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  RotateCcw,
  Code2,
  Info,
  Plus,
  Minus,
  MousePointer2,
} from 'lucide-react';
import TensorCanvas, {
  inspect,
  type Selection,
  type Projection,
  type MlpStage,
} from './components/tensor-canvas';
import { examples, runModel, getSteps } from './lib/transformer';
import TensorFlow from './components/tensor-flow';
import OperationGuide from './components/operation-guide';
import Orientation from './components/orientation';
import IntuitionCheck from './components/intuition-check';
import { journey, takeaways } from './lib/journey';
import { getDisplay } from './components/tensor-canvas';
import Transformation from './components/transformation';
import ValueMixing from './components/value-mixing';
import OperationTransition from './components/operation-transition';
import { heatmapScale } from '../../lib/heatmap';

export default function Calculations({
  close,
  initialStep,
  initialToken,
  initialExample,
}: {
  close: () => void;
  initialStep: number;
  initialToken: number;
  initialExample: number;
}) {
  const lessonStart = useRef<HTMLDivElement>(null);
  const orientationStart = useRef<HTMLDivElement>(null);
  const [navigation, setNavigation] = useState(0);
  const [step, setStep] = useState(initialStep),
    [token, setToken] = useState(initialToken),
    [numbers, setNumbers] = useState(false),
    [focusToken, setFocusToken] = useState(false),
    [showWelcome, setShowWelcome] = useState(false),
    [example, setExample] = useState(initialExample),
    [projection, setProjection] = useState<Projection>('q'),
    [mlp, setMlp] = useState<MlpStage>('down'),
    [selection, setSelection] = useState<Selection | null>(null),
    [phase, setPhase] = useState(1),
    [replay, setReplay] = useState(0),
    [zoom, setZoom] = useState(1),
    [about, setAbout] = useState(false);
  const words = examples[example],
    model = useMemo(() => runModel(words), [words]),
    steps = useMemo(() => getSteps(words.length), [words.length]),
    current = steps[step];
  const navigate = useCallback((n: number) => {
    setAbout(false);
    setStep(Math.max(0, Math.min(11, n)));
    setShowWelcome(false);
    setSelection(null);
    setPhase(1);
    setNavigation((n) => n + 1);
  }, []);
  useLayoutEffect(() => {
    if (!navigation) return;
    const target = showWelcome ? orientationStart.current : lessonStart.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({
      block: 'start',
      behavior: 'instant',
    });
  }, [navigation, showWelcome]);
  useEffect(() => {
    if (!replay) return;

    const timer = setTimeout(() => setPhase(1), 70);
    return () => clearTimeout(timer);
  }, [replay]);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        (e.target as HTMLElement).closest(
          'input,select,textarea,button,summary,[contenteditable]',
        )
      )
        return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigate(step + 1);
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigate(step - 1);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, step]);
  useEffect(() => {
    type Context = {
      registerTool: (
        tool: {
          name: string;
          description: string;
          inputSchema: object;
          annotations: object;
          execute: (input: unknown) => unknown;
        },
        options: { signal: AbortSignal },
      ) => void | Promise<void>;
    };
    const context = (document as Document & { modelContext?: Context })
      .modelContext;
    if (!context) return;
    const lifecycle = new AbortController();
    try {
      Promise.resolve(
        context.registerTool(
          {
            name: 'navigate_transformer_lesson',
            description:
              'Select a transformer lesson step (1–12) and optionally a token position (zero-based), updating the visible lesson.',
            inputSchema: {
              type: 'object',
              properties: {
                step: { type: 'integer', minimum: 1, maximum: 12 },
                token: {
                  type: 'integer',
                  minimum: 0,
                  maximum: words.length - 1,
                },
              },
              required: ['step'],
              additionalProperties: false,
            },
            annotations: { readOnlyHint: false, untrustedContentHint: false },
            execute(input) {
              if (!input || typeof input !== 'object')
                throw new Error('Expected an object');
              const v = input as Record<string, unknown>;
              if (
                !Number.isInteger(v.step) ||
                Number(v.step) < 1 ||
                Number(v.step) > 12 ||
                Object.keys(v).some((k) => !['step', 'token'].includes(k))
              )
                throw new Error('Step must be 1–12');
              if (
                v.token !== undefined &&
                (!Number.isInteger(v.token) ||
                  Number(v.token) < 0 ||
                  Number(v.token) >= words.length)
              )
                throw new Error('Token position is outside the sentence');
              flushSync(() => {
                navigate(Number(v.step) - 1);
                if (v.token !== undefined) setToken(Number(v.token));
              });
              return {
                step: v.step,
                title: steps[Number(v.step) - 1].title,
                token: v.token ?? null,
              };
            },
          },
          { signal: lifecycle.signal },
        ),
      ).catch(() => {});
    } catch {}
    return () => lifecycle.abort();
  }, [navigate, steps, words.length]);
  const openWelcome = () => {
    setAbout(false);
    setShowWelcome(true);
    setNavigation((n) => n + 1);
  };
  const scale = heatmapScale(
    getDisplay(model, step, projection, mlp),
    step === 6 || step === 11,
  );
  const chosen = selection ?? { row: token, col: 0, head: 0 },
    calculation = inspect(model, step, projection, mlp, chosen);
  const selectToken = (next: number) => {
    setToken(next);
    setSelection(null);
  };
  const choose = (s: Selection) => {
    setSelection(s);
    setToken(s.row);
  };
  const resultCanvas = (
    <div className="diagram-scroll">
      <div style={{ width: `${zoom * 100}%`, minWidth: 640 }}>
        <TensorCanvas
          key={`${step}-${example}`}
          model={model}
          words={words}
          step={step}
          token={token}
          focusToken={focusToken}
          numbers={numbers}
          projection={projection}
          mlp={mlp}
          phase={phase}
          selection={selection}
          onSelect={choose}
          equation={
            step === 2
              ? `${projection.toUpperCase()} = X · W${projection}`
              : current.equation
          }
          caption={current.caption}
        />
      </div>
    </div>
  );
  const mapItem = (i: number, label = steps[i].short) => (
    <LessonStep
      index={i}
      label={label}
      active={step === i}
      onClick={() => navigate(i)}
      key={i}
    />
  );
  return (
    <main>
      <header className="calculation-header">
        <strong>
          <Calculator size={20} /> Transformer calculations
        </strong>
        <div className="header-tools">
          <button
            aria-label="How to follow along"
            className="orientation-reopen"
            onClick={openWelcome}
          >
            <BookOpen size={15} /> <span>How to follow along</span>
          </button>
          <button
            className="calc-info"
            aria-label="About the model"
            aria-expanded={about}
            onClick={(e) => {
              if (!about)
                e.currentTarget.closest('dialog')?.scrollTo({ top: 0 });
              setAbout(!about);
            }}
          >
            <span>About the model</span>
            <Info size={14} />
          </button>
          <button
            className="calc-close"
            onClick={close}
            aria-label="Close calculations"
          >
            <X size={19} />
          </button>
        </div>
      </header>
      {about && (
        <section className="about-panel">
          <div>
            <h2>What’s in this model?</h2>
            <p>
              We use a single decoder block with three attention heads. Each
              head gets four of the twelve features. The MLP expands them to 48
              and brings them back to twelve. We normalize before attention and
              again before the MLP.
            </p>
            <p>
              Each word counts as one token. The weights are fixed and
              untrained, so you can repeat any calculation in your browser.
              Dropout is off for this example.
            </p>
          </div>
          <button className="secondary" onClick={() => setAbout(false)}>
            Close
          </button>
        </section>
      )}
      <div className="workspace">
        <nav className="calc-index" aria-label="Calculation steps">
          {stages.map(({ title, steps: indices }) => (
            <div key={title}>
              <h2>{title}</h2>
              {indices.map((i) => mapItem(i, stepNames[i]))}
            </div>
          ))}
          <p>Inference mode · Dropout off</p>
        </nav>
        <section className="lesson">
          {showWelcome && (
            <div
              ref={orientationStart}
              tabIndex={-1}
              className="orientation-anchor"
            >
              <Orientation
                token={words[token]}
                onFinish={() => {
                  setShowWelcome(false);
                  setNavigation((n) => n + 1);
                }}
              />
            </div>
          )}
          <label className="calc-picker">
            Calculation
            <select
              aria-label="Jump to calculation"
              value={step}
              onChange={(e) => navigate(+e.target.value)}
            >
              {stages.map(({ title, steps: indices }) => (
                <optgroup key={title} label={title}>
                  {indices.map((i) => (
                    <option key={i} value={i}>
                      {i + 1}. {stepNames[i]}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <div className="lesson-heading" ref={lessonStart} tabIndex={-1}>
            <div>
              <div className="eyebrow">
                STEP {String(step + 1).padStart(2, '0')} OF 12 ·{' '}
                {current.section}
              </div>
              <h1>{current.title}</h1>
            </div>
            <button
              className="icon-button"
              aria-label="Start from the first step"
              title="Start from the beginning"
              onClick={() => {
                navigate(0);
              }}
            >
              <RotateCcw size={18} />
            </button>
          </div>
          <div className="journey-question" aria-live="polite">
            <p>{journey[step].question(words[token])}</p>
            <span className="watch-for">{journey[step].watch}</span>
          </div>
          <div className="input-strip">
            <span className="section-label">FOLLOW A TOKEN</span>
            <div className="tokens">
              {words.map((w, i) => (
                <button
                  key={i}
                  aria-pressed={token === i}
                  className={token === i ? 'selected' : ''}
                  onClick={() => {
                    setToken(i);
                    setSelection(null);
                  }}
                >
                  <span>{w}</span>
                  <small>{i}</small>
                </button>
              ))}
            </div>
            <label className="example-picker">
              <span className="sr-only">Example sentence</span>
              <select
                aria-label="Example sentence"
                value={example}
                onChange={(e) => {
                  setExample(Number(e.target.value));
                  setToken(0);
                  setSelection(null);
                }}
              >
                {examples.map((sentence, i) => (
                  <option value={i} key={i}>
                    {sentence.join(' ')}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="canvas">
            <div className="canvas-toolbar">
              <span>
                <i className="live-dot" />
                {step >= 2 && step <= 4 ? `${projection.toUpperCase()} · ` : ''}
                {step === 10
                  ? {
                      n2: 'Normalised residual',
                      up: 'Expanded features',
                      activated: 'After GELU',
                      down: 'Compressed features',
                    }[mlp]
                  : current.matrixName}
              </span>
              <details className="display-options">
                <summary>Display options</summary>
                <div className="canvas-options">
                  <fieldset className="heatmap-mode" aria-label="Heatmap view">
                    <button
                      aria-pressed={!focusToken}
                      onClick={() => setFocusToken(false)}
                    >
                      All tokens
                    </button>
                    <button
                      aria-pressed={focusToken}
                      onClick={() => setFocusToken(true)}
                    >
                      Focus token
                    </button>
                  </fieldset>
                  <label>
                    <input
                      type="checkbox"
                      checked={numbers}
                      onChange={(e) => setNumbers(e.target.checked)}
                    />{' '}
                    Values
                  </label>
                  <button
                    className="mini-button"
                    disabled={zoom === 1}
                    aria-label="Zoom out"
                    onClick={() => setZoom(Math.max(1, zoom - 0.25))}
                  >
                    <Minus size={14} />
                  </button>
                  <button
                    className="mini-button"
                    disabled={zoom >= 1.75}
                    aria-label="Zoom in"
                    onClick={() => setZoom(Math.min(1.75, zoom + 0.25))}
                  >
                    <Plus size={14} />
                  </button>
                  <button
                    className="mini-button"
                    aria-label="Replay transformation"
                    title="Replay transformation"
                    onClick={() => {
                      setPhase(0);
                      setReplay((r) => r + 1);
                    }}
                  >
                    <RotateCcw size={14} />
                  </button>
                </div>
              </details>
            </div>
            {((step >= 2 && step <= 4) || step === 10) && (
              <div className="tensor-tabs">
                {step === 10
                  ? (['n2', 'up', 'activated', 'down'] as MlpStage[]).map(
                      (s, i) => (
                        <button
                          key={s}
                          className={mlp === s ? 'active' : ''}
                          aria-pressed={mlp === s}
                          onClick={() => {
                            setMlp(s);
                            setSelection(null);
                          }}
                        >
                          {
                            [
                              'Normalise · 12',
                              'Expand · 48',
                              'GELU · 48',
                              'Compress · 12',
                            ][i]
                          }
                        </button>
                      ),
                    )
                  : (['q', 'k', 'v'] as Projection[]).map((p) => (
                      <button
                        key={p}
                        className={projection === p ? 'active' : ''}
                        aria-pressed={projection === p}
                        onClick={() => {
                          setProjection(p);
                          setSelection(null);
                        }}
                      >
                        {p.toUpperCase()}{' '}
                        <span>
                          {p === 'q'
                            ? 'Queries'
                            : p === 'k'
                              ? 'Keys'
                              : 'Values'}
                        </span>
                      </button>
                    ))}
              </div>
            )}
            {step >= 3 && step <= 5 && (
              <Transformation
                key={`${step}-${example}-${projection}-${token}`}
                model={model}
                words={words}
                step={step}
                token={token}
                onTokenChange={selectToken}
                projection={projection}
              />
            )}
            {step === 7 ? (
              <ValueMixing
                key={example}
                model={model}
                words={words}
                token={token}
                onTokenChange={selectToken}
              >
                {resultCanvas}
              </ValueMixing>
            ) : [0, 1, 2, 6, 8, 9, 10, 11].includes(step) ? (
              <OperationTransition
                key={`${step}-${example}-${projection}-${mlp}`}
                model={model}
                words={words}
                step={step}
                token={token}
                onTokenChange={selectToken}
                projection={projection}
                mlp={mlp}
                zoom={zoom}
                finalScale={scale}
                focusToken={focusToken}
              >
                {resultCanvas}
              </OperationTransition>
            ) : (
              <details
                className="journey-detail complete-result"
                key={`result-${step}`}
              >
                <summary>Explore the complete result</summary>
                {resultCanvas}
              </details>
            )}
          </div>
          <p className="rounding-note">
            We round the numbers on screen. The model uses full precision, so
            the last digit may differ if you check it by hand.
          </p>
          <div className="heatmap-legend" aria-label="Heatmap colour scale">
            <span>
              {step === 6 || step === 11 ? '0' : `−${scale.toFixed(2)}`}
            </span>
            <span
              className={
                'colour-ramp ' + (step === 6 || step === 11 ? 'positive' : '')
              }
              aria-hidden="true"
            />
            <span>+{scale.toFixed(2)}</span>
            <span>
              {step === 6 || step === 11
                ? 'Zero → larger probability'
                : 'Negative → zero → positive'}
            </span>
            <span className="scale-note">
              {focusToken
                ? 'Other rows are dimmed. Switch to All tokens to compare.'
                : 'One scale for all rows and heads. Selection only adds an outline.'}
            </span>
          </div>
          <section className="journey-takeaway" aria-label="Step takeaway">
            <span className="section-label">THE TAKEAWAY</span>
            <h2>{current.intuition}</h2>
            <p>{takeaways[step]}</p>
          </section>
          {step === 11 && <LessonSummary lesson="transformer" />}
          <IntuitionCheck step={step} key={`intuition-${step}`} />
          <footer className="lesson-controls">
            <button
              className="secondary"
              disabled={step === 0}
              onClick={() => {
                navigate(step - 1);
              }}
            >
              <ArrowLeft size={17} /> Back
            </button>
            <div className="playback">
              <div className="progress-dots">
                {steps.map((s, i) => (
                  <button
                    key={i}
                    aria-label={`Step ${i + 1}: ${s.short}`}
                    title={s.short}
                    aria-current={i === step ? 'step' : undefined}
                    className={i === step ? 'active' : ''}
                    onClick={() => {
                      navigate(i);
                    }}
                  />
                ))}
              </div>
              <span className="progress-count">{step + 1} / 12</span>
            </div>
            <button
              className="primary"
              onClick={() => {
                navigate(step === 11 ? 0 : step + 1);
              }}
            >
              {step === 11 ? 'Start again' : 'Next step'}{' '}
              <ArrowRight size={17} />
            </button>
          </footer>
          <section
            className="journey-depth"
            aria-label="Explore this step in detail"
            key={`depth-${step}`}
          >
            <div className="depth-heading">
              <h2>A closer look</h2>
            </div>
            <ModelScale lesson="transformer" />
            <details className="journey-detail">
              <summary>Where did these inputs come from?</summary>
              <p className="detail-purpose">
                Trace each input back to its earlier step, then compare it with
                this step’s output.
              </p>
              <TensorFlow
                view="origins"
                step={step}
                tokens={words.length}
                projection={projection}
                mlp={mlp}
                onNavigate={(source, sourceProjection, sourceMlp) => {
                  if (sourceProjection) setProjection(sourceProjection);
                  if (sourceMlp) setMlp(sourceMlp);
                  navigate(source);
                }}
              />
            </details>
            <details className="journey-detail">
              <summary>How do the dimensions fit?</summary>
              <p className="detail-purpose">
                Read what each axis means and which dimensions the operation
                keeps or combines.
              </p>
              <p className="detail-purpose">
                {current.intro} {current.detail}
              </p>
              <TensorFlow
                view="dimensions"
                step={step}
                tokens={words.length}
                projection={projection}
                mlp={mlp}
                onNavigate={(source, sourceProjection, sourceMlp) => {
                  if (sourceProjection) setProjection(sourceProjection);
                  if (sourceMlp) setMlp(sourceMlp);
                  navigate(source);
                }}
              />
              <OperationGuide
                step={step}
                tokens={words.length}
                projection={projection}
              />
            </details>
            <div className="detail-stack">
              <details className="code-box">
                <summary>
                  <Code2 size={17} /> How would I write this?{' '}
                  <ChevronDown size={16} />
                </summary>
                <p className="detail-purpose">
                  Connect the visual operation to Python-like pseudocode.
                </p>
                <pre>{current.code}</pre>
                <p className="code-caption">
                  Python-like pseudocode, not runnable PyTorch. Setup, imports
                  and module definitions are omitted; this toy model’s
                  projections have no biases.
                </p>
              </details>
              {(step !== 11 || !focusToken) && (
                <details
                  className="code-box inspector"
                  open={selection !== null ? true : undefined}
                >
                  <summary>
                    <MousePointer2 size={15} /> How was this number calculated?{' '}
                    <ChevronDown size={16} />
                  </summary>
                  <p className="detail-purpose">
                    Choose a cell in the result, or select its coordinates here,
                    to inspect the calculation.
                  </p>
                  <div className="inspector-controls">
                    <label>
                      Row{' '}
                      <select
                        value={chosen.row}
                        onChange={(e) =>
                          choose({ ...chosen, row: Number(e.target.value) })
                        }
                      >
                        {words.map((w, i) => (
                          <option key={i} value={i}>
                            {i} · {w}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Column{' '}
                      <input
                        aria-label="Column to inspect"
                        type="number"
                        min={0}
                        max={
                          step === 5 || step === 6
                            ? words.length - 1
                            : step === 4 || step === 7
                              ? 3
                              : step === 10 &&
                                  (mlp === 'up' || mlp === 'activated')
                                ? 47
                                : 11
                        }
                        value={chosen.col}
                        onChange={(e) =>
                          choose({
                            ...chosen,
                            col: Math.max(
                              0,
                              Math.min(
                                Number(e.target.max),
                                Number(e.target.value) || 0,
                              ),
                            ),
                          })
                        }
                      />
                    </label>
                    {step >= 4 && step <= 7 && (
                      <label>
                        Head{' '}
                        <select
                          value={chosen.head}
                          onChange={(e) =>
                            choose({ ...chosen, head: Number(e.target.value) })
                          }
                        >
                          {[0, 1, 2].map((h) => (
                            <option key={h} value={h}>
                              {h + 1}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                  <div className="calculation">
                    <span>{calculation.coords}</span>
                    <strong>{calculation.value}</strong>
                    <p>{calculation.explanation}</p>
                  </div>
                </details>
              )}
            </div>
          </section>

          <p className="model-disclaimer">
            Illustrative weights · Untrained model · Use ← → to step through
          </p>
        </section>
      </div>
    </main>
  );
}
