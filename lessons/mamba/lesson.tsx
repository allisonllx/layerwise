'use client';
import LessonStep from '../../components/lesson-step';
/* eslint-disable nextjs/no-html-link-for-pages */
import { useEffect, useRef, useState } from 'react';
import {
  Calculator,
  X,
  Play,
  Pause,
  RotateCcw,
  ArrowRight,
} from 'lucide-react';
import { useStoredReaderTheme } from '../../components/lesson-reader';
import type { Experiment } from './experiments';
import { useLessonLink, replaceLessonStep } from '../../lib/use-lesson-link';
import { A, D, examples, run, steps } from './model';
import BlockDiagram from './block-diagram';
import StateMotion from './state-motion';
import { stateMotion } from './motion';
const ids = steps.map((s) => s.id);
const f = (v: number) => v.toFixed(3);
function Values({ title, values }: { title: string; values: number[] }) {
  return (
    <div className="m-values">
      <span>{title}</span>
      <div>
        {values.map((v, i) => (
          <code key={i} className={v < 0 ? 'negative' : ''}>
            {f(v)}
          </code>
        ))}
      </div>
    </div>
  );
}
export default function MambaLesson() {
  const theme = useStoredReaderTheme();
  return (
    <div
      className={
        'calculation-inspector reader-palette mamba-inspector mb-standalone ' +
        theme
      }
    >
      <Calculations />
    </div>
  );
}
const noLinks: string[] = [];
export function Calculations({
  initial,
  initialStep = 0,
  close,
}: {
  initial?: Experiment;
  initialStep?: number;
  close?: () => void;
}) {
  const sequences = initial ? [initial.input, ...examples] : examples;
  const [step, setStep] = useState(initialStep),
    [example, setExample] = useState(0),
    [progress, setProgress] = useState(
      initial ? (initial.position + 0.999999) / initial.trace.length : 0,
    ),
    [playing, setPlaying] = useState(false),
    [reduceMotion, setReduceMotion] = useState(false),
    [channel, setChannel] = useState(initial?.channel ?? 0),
    [coordinate, setCoordinate] = useState(initial?.coordinate ?? 0),
    [answer, setAnswer] = useState<number | null>(null);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduceMotion(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const heading = useRef<HTMLHeadingElement>(null),
    canvas = useRef<HTMLElement>(null);
  const e = sequences[example],
    trace = run(e.values, e.marks),
    index = Math.min(trace.length - 1, Math.floor(progress * trace.length)),
    r = trace[index],
    d = channel,
    n = coordinate,
    current = steps[step],
    done = progress >= 1;
  useEffect(() => {
    // Keep the current card and history bar visible without moving the page.
    for (const strip of canvas.current?.querySelectorAll<HTMLElement>(
      '.m-sequence, .m-timeline',
    ) ?? []) {
      const button = strip.querySelector<HTMLElement>('[aria-pressed=true]');
      if (!button) continue;
      const bounds = strip.getBoundingClientRect();
      const item = button.getBoundingClientRect();
      if (item.left < bounds.left || item.right > bounds.right)
        strip.scrollLeft +=
          item.left - bounds.left + (item.width - bounds.width) / 2;
    }
  }, [index, step, example]);
  const trajectoryMax = Math.max(
    1e-6,
    ...trace.flatMap((v) => [
      Math.abs(v.state[d][n]),
      Math.abs(v.before[d][n]),
    ]),
  );
  const updatePhase = done ? 1 : progress * trace.length - index;
  const animatedValue = stateMotion(
    r.before[d][n],
    r.kept[d][n],
    r.written[d][n],
    reduceMotion
      ? updatePhase < 0.42
        ? 0
        : updatePhase < 0.86
          ? 0.46
          : 1
      : updatePhase,
  ).current;
  function go(i: number) {
    setStep(i);
    setPlaying(false);
    setAnswer(null);
    if (!initial) replaceLessonStep(ids, i);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: 'start' });
    });
  }
  useLessonLink(initial ? noLinks : ids, go);
  useEffect(() => {
    if (!playing || done) return;
    let id: number, last: number | undefined;
    const tick = (now: number) => {
      const delta = last === undefined ? 0 : Math.max(0, now - last);
      last = now;
      setProgress((p) =>
        Math.min(1, p + delta / (step === 3 ? trace.length * 4000 : 10000)),
      );
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, done, step, trace.length]);
  useEffect(() => {
    const pause = () => {
      if (document.hidden) setPlaying(false);
    };
    const observer = new IntersectionObserver(([v]) => {
      if (!v.isIntersecting) setPlaying(false);
    });
    if (canvas.current) observer.observe(canvas.current);
    document.addEventListener('visibilitychange', pause);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', pause);
    };
  }, []);
  function select(i: number) {
    setProgress(i / trace.length);
    setPlaying(false);
  }
  return (
    <main className="mamba-lesson">
      <header className="calculation-header">
        <strong>
          <Calculator size={20} /> Mamba calculations
        </strong>
        {close ? (
          <button
            className="calc-close"
            aria-label="Close calculations"
            onClick={close}
          >
            <X size={19} />
          </button>
        ) : (
          <a href="/mamba">Back to lesson</a>
        )}
      </header>
      <div className="workspace">
        <nav className="calc-index" aria-label="Calculation steps">
          <div>
            <h2>Inside the block</h2>
            {steps.map((s, i) => (
              <LessonStep
                key={s.id}
                index={i}
                label={s.name}
                active={step === i}
                onClick={() => go(i)}
              />
            ))}
          </div>
          <p>
            We chose the weights by hand. Each step uses the same Mamba-1 block.
          </p>
        </nav>
        <article className="lesson m-content">
          <label className="calc-picker">
            Calculation
            <select value={step} onChange={(ev) => go(+ev.target.value)}>
              {steps.map((s, i) => (
                <option key={s.id} value={i}>
                  {i + 1}. {s.name}
                </option>
              ))}
            </select>
          </label>
          <span className="section-label">
            FORWARD PASS · STEP {step + 1} OF {steps.length}
          </span>
          <h1 className="lesson-heading" ref={heading} tabIndex={-1}>
            {current.question}
          </h1>
          <p className="m-watch">
            <b>Follow along</b> · {current.cue}
          </p>
          <div className="m-controls">
            <label>
              Sequence
              <select
                value={example}
                onChange={(ev) => {
                  setExample(+ev.target.value);
                  setProgress(0);
                  setPlaying(false);
                }}
              >
                {sequences.map((v, i) => (
                  <option key={v.name} value={i}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>
            {step > 0 && (
              <label>
                Inner channel
                <select
                  value={channel}
                  onChange={(ev) => setChannel(+ev.target.value)}
                >
                  {[0, 1, 2, 3].map((i) => (
                    <option key={i}>{i}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <section
            className="m-canvas canvas"
            ref={canvas}
            aria-label={current.name}
          >
            <div className="m-sequence">
              {trace.map((v, i) => (
                <button
                  key={i}
                  aria-pressed={i === index}
                  onClick={() => select(i)}
                >
                  <small>
                    {initial && example === 0
                      ? 'Card ' + (i + 1) + ' · ' + initial.cards[i].letter
                      : 'Position ' + (i + 1)}
                  </small>
                  <b>
                    {v.value > 0 ? '+' : ''}
                    {v.value}
                  </b>
                  <span>{v.mark ? 'marked' : 'unmarked'}</span>
                </button>
              ))}
            </div>
            <div className="m-panel">
              {step === 0 && (
                <>
                  <div className="m-pair">
                    <Values
                      title={`Input at position ${index + 1} · [value, marker]`}
                      values={[r.value, r.mark]}
                    />
                    <div className="m-note">
                      <h3>Two features enter together</h3>
                      <p>
                        “Marked” means the second feature is 1. It does not mean
                        the model has decided to keep this position. Even an
                        unmarked input can affect the state.
                      </p>
                    </div>
                  </div>
                  <div className="m-flow">
                    <span>
                      Input vector
                      <br />
                      <b>2 features</b>
                    </span>
                    <ArrowRight />
                    <span>
                      Two linear branches
                      <br />
                      <b>x: 4 · z: 4</b>
                    </span>
                    <ArrowRight />
                    <span>State-space path + gate</span>
                  </div>
                  <Values
                    title="Projected state-space branch · x"
                    values={r.x}
                  />
                  <Values title="Projected gate branch · z" values={r.z} />
                </>
              )}
              {step === 1 && (
                <>
                  <div className="m-pair">
                    <Values
                      title={`Previous projected input · channel ${d}`}
                      values={[r.previousX[d]]}
                    />
                    <Values
                      title={`Current projected input · channel ${d}`}
                      values={[r.x[d]]}
                    />
                  </div>
                  <div className="m-equation">
                    <span>
                      0.2 × {f(r.previousX[d])} + 0.8 × {f(r.x[d])}
                    </span>
                    <b>= {f(r.conv[d])}</b>
                    <span>
                      SiLU → <b>{f(r.u[d])}</b>
                    </span>
                  </div>
                  <p className="m-caption">
                    At the first position, the missing previous input is zero.
                    This width-2 convolution operates separately in every
                    channel.
                  </p>
                  <Values
                    title="Processed input · u (all four channels)"
                    values={r.u}
                  />
                </>
              )}
              {step === 2 && (
                <>
                  <Values title="Processed input · u" values={r.u} />
                  <div className="m-selectors">
                    <Values
                      title="Δ · positive step size per channel"
                      values={r.delta}
                    />
                    <Values
                      title="B · input coefficients for two state coordinates"
                      values={r.B}
                    />
                    <Values
                      title="C · readout coefficients for two state coordinates"
                      values={r.C}
                    />
                  </div>
                  <div className="m-note">
                    <h3>What stays fixed?</h3>
                    <p>
                      The projection weights and A stay fixed. At channel {d}, A
                      = [{A[d].join(', ')}]. Δ, B and C are activations
                      calculated from the current input, which already includes
                      local context.
                    </p>
                  </div>
                  <div className="m-equation">
                    Selected Δ = {f(r.delta[d])}
                    <span>Retention factors exp(Δ × A):</span>
                    <b>{r.retain[d].map(f).join(' · ')}</b>
                  </div>
                  <p className="m-caption">
                    A is negative, so a larger Δ leaves less of the old state.
                    It also changes how much we add. You need B and u to work
                    out that amount.
                  </p>
                </>
              )}
              {step === 3 && (
                <>
                  <div className="m-state-head">
                    <span>STATE BEFORE</span>
                    <span>STATE AFTER · SELECT A CELL</span>
                  </div>
                  <div className="m-state-pair">
                    {[r.before, r.state].map((matrix, k) => (
                      <div className="m-state" key={k}>
                        {matrix.map((row, c) => (
                          <div key={c}>
                            <small>ch {c}</small>
                            {row.map((v, j) => (
                              <button
                                key={j}
                                aria-label={`${k ? 'After' : 'Before'}, channel ${c}, state ${j}: ${f(v)}`}
                                aria-pressed={d === c && n === j}
                                onClick={() => {
                                  setChannel(c);
                                  setCoordinate(j);
                                }}
                              >
                                <small>state {j}</small>
                                <b>{f(v)}</b>
                              </button>
                            ))}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                  <p className="m-caption">
                    Following channel {d}, state coordinate {n}. Both matrices
                    are 4 channels × 2 state coordinates.
                  </p>
                  <StateMotion
                    reduceMotion={reduceMotion}
                    playing={playing && !done}
                    onPlay={() => {
                      if (done) setProgress(0);
                      setPlaying(!playing || done);
                    }}
                    before={r.before[d][n]}
                    kept={r.kept[d][n]}
                    written={r.written[d][n]}
                    retain={r.retain[d][n]}
                    channel={d}
                    coordinate={n}
                    phase={updatePhase}
                    scale={Math.max(
                      1e-6,
                      ...trace.flatMap((v) => [
                        Math.abs(v.before[d][n]),
                        Math.abs(v.kept[d][n]),
                        Math.abs(v.state[d][n]),
                      ]),
                    )}
                    onPhase={(phase) => {
                      setPlaying(false);
                      setProgress((index + phase * 0.999999) / trace.length);
                    }}
                  />
                  <div
                    className="m-equation"
                    aria-label="Exact completed update"
                  >
                    <span>
                      Retained history
                      <br />
                      {f(r.retain[d][n])} × {f(r.before[d][n])} ={' '}
                      <b>{f(r.kept[d][n])}</b>
                    </span>
                    <span>+</span>
                    <span>
                      New contribution
                      <br />
                      {f(r.delta[d])} × {f(r.B[n])} × {f(r.u[d])} ={' '}
                      <b>{f(r.written[d][n])}</b>
                    </span>
                    <span>
                      = <b>{f(r.state[d][n])}</b>
                    </span>
                  </div>
                  <div className="m-timeline">
                    {trace.map((v, i) => (
                      <button
                        key={i}
                        aria-pressed={i === index}
                        onClick={() => select(i)}
                      >
                        <small>{i + 1}</small>
                        <i
                          style={{
                            height: `${(90 * Math.abs(i === index ? animatedValue : v.state[d][n])) / trajectoryMax}px`,
                            background:
                              (i === index ? animatedValue : v.state[d][n]) < 0
                                ? 'var(--purple)'
                                : 'var(--accent)',
                          }}
                        />
                        <code>
                          {f(i === index ? animatedValue : v.state[d][n])}
                        </code>
                      </button>
                    ))}
                  </div>
                  <p className="m-caption">
                    The selected bar moves as the cell updates. The others show
                    the final value at each position. The numbers show the sign.
                    Bar heights use a scale of 0 to
                    {f(trajectoryMax)} for this cell and sequence. Choosing
                    another cell or sequence changes the scale.
                  </p>
                </>
              )}
              {step === 4 && (
                <>
                  <BlockDiagram go={go} />
                  <div className="m-equation">
                    <span>
                      Read state: {f(r.state[d][0])} × {f(r.C[0])} +{' '}
                      {f(r.state[d][1])} × {f(r.C[1])} = <b>{f(r.read[d])}</b>
                    </span>
                    <span>
                      Direct path: D × u = <b>{f(r.skip[d])}</b>
                    </span>
                    <span>
                      ({f(r.read[d])} + {f(r.skip[d])}) × SiLU({f(r.z[d])}) ={' '}
                      <b>{f(r.gated[d])}</b>
                    </span>
                  </div>
                  <Values
                    title="After gating · four channels"
                    values={r.gated}
                  />
                  <Values
                    title="Block output · two features"
                    values={r.output}
                  />
                  <p className="m-caption">
                    The gate can be negative or greater than one. The shortcut
                    adds D × u inside the mixer. In a full model there’s also a
                    residual connection around the mixer.
                  </p>
                </>
              )}
            </div>
            <div className="m-playback">
              <div>
                <button
                  className="secondary"
                  onClick={() => {
                    if (done) setProgress(0);
                    setPlaying(!playing || done);
                  }}
                >
                  {playing && !done ? (
                    <Pause size={16} />
                  ) : done ? (
                    <RotateCcw size={16} />
                  ) : (
                    <Play size={16} />
                  )}{' '}
                  {playing && !done ? 'Pause' : done ? 'Replay' : 'Play'}
                </button>
                <input
                  type="range"
                  aria-label="Sequence progress"
                  min="0"
                  max="1"
                  step=".001"
                  value={progress}
                  onChange={(ev) => {
                    setProgress(+ev.target.value);
                    setPlaying(false);
                  }}
                />
                <button
                  onClick={() => {
                    setProgress(1);
                    setPlaying(false);
                  }}
                >
                  Last position
                </button>
              </div>
              <p>
                Play or drag to follow positions. Selecting a position keeps all
                calculations in sync.
              </p>
            </div>
          </section>
          <section className="m-takeaway">
            <span className="section-label">TAKE ONE IDEA WITH YOU</span>
            <h2>{current.takeaway}</h2>
            <p>{current.text}</p>
          </section>
          <nav className="m-next">
            <button
              className="secondary"
              disabled={step === 0}
              onClick={() => go(step - 1)}
            >
              Back
            </button>
            <span>
              {step + 1} / {steps.length}
            </span>
            <button
              className="primary"
              onClick={() => go(step === 4 ? 0 : step + 1)}
            >
              {step === 4 ? 'First step' : 'Next step'} <ArrowRight size={16} />
            </button>
          </nav>
          <h2 className="m-deeper">Go deeper</h2>
          <details className="m-details">
            <summary>New to recurrent state?</summary>
            <p>
              A recurrent computation carries a state from one position to the
              next. Here, each state cell follows “retention × previous state +
              new contribution”. At the first position, every state cell starts
              at zero. As the model reads, the state changes and the weights
              stay fixed.
            </p>
            <p>
              Think of a cell as a running total. Several earlier inputs can
              contribute to the number you see.
            </p>
            <button className="secondary" onClick={() => go(3)}>
              Inspect a state update
            </button>
          </details>
          <details className="m-details">
            <summary>Where do these inputs and weights come from?</summary>
            <p>
              Values and binary markers are supplied toy features. All
              projection matrices, convolution coefficients, A and D are
              hand-chosen and untrained. This implements the real-valued Mamba-1
              mixer equations at tiny dimensions, using an explicit sequential
              loop. It is not a pretrained model, a trained recall system or
              Mamba-2.
            </p>
            <p>
              Input width is 2, expansion is 2 (four inner channels), state
              width is 2, convolution width is 2 and the Δ projection rank is 1.
              B and C are shared across inner channels at each position; Δ
              varies by channel. The output has no vocabulary head.
            </p>
          </details>
          <details className="m-details">
            <summary>How do the dimensions fit?</summary>
            <div className="m-shapes">
              <span>
                Input per position <b>[2]</b>
              </span>
              <span>
                Projected x and z <b>[4] each</b>
              </span>
              <span>
                Processed u and Δ <b>[4] each</b>
              </span>
              <span>
                B and C <b>[2] each</b>
              </span>
              <span>
                Recurrent state h <b>[4 channels, 2 state coordinates]</b>
              </span>
              <span>
                Readout and gated output <b>[4]</b>
              </span>
              <span>
                Projected block output <b>[2]</b>
              </span>
            </div>
            <p>
              Shapes omit the batch axis. For a sequence of L positions, block
              input and output are [L, 2]. A is [4, 2] and D is [4]. B and C
              broadcast across the four channels; Δ broadcasts across the two
              state coordinates.
            </p>
          </details>
          <details className="m-details">
            <summary>
              How are the input-dependent coefficients computed?
            </summary>
            <p>
              We reuse the same weights on every card. For B and C, we take
              weighted sums of the four values in u. For Δ, we start with one
              weighted sum called rank here. Each channel scales that number,
              subtracts 1.2 and applies softplus to make the result positive.
            </p>
            <pre>{`rank = 0.4u₀ + 0.3u₁ − 0.2u₂ + 0.1u₃ = ${f(r.rank)}
Δ = softplus([1, 0.7, 1.2, 0.5] × rank − 1.2)
B = [0.6u₀ + 0.4u₂, 0.5u₁ − 0.3u₃]
C = [0.5u₀ − 0.2u₂, 0.4u₁ + 0.3u₃]

Input projection (v = value, m = marker):
x = [v+0.7m, 0.5v+m, −0.4v+0.8m, 0.3v+0.4m]
z = [0.4v+0.6m, −0.2v+0.5m, 0.3v+0.7m, 0.5v−0.2m]

Output projection (g = gated four-channel vector):
o₀ = 0.6g₀ − 0.3g₁ + 0.4g₂ + 0.2g₃
o₁ = −0.2g₀ + 0.5g₁ + 0.1g₂ + 0.7g₃`}</pre>
          </details>
          <details className="m-details">
            <summary>How was this state cell calculated?</summary>
            <pre>{`channel ${d}, state ${n}, position ${index + 1}\nA = ${A[d][n]} (fixed)\nretention = exp(Δ × A) = ${f(r.retain[d][n])}\nwrite = Δ × B × u = ${f(r.written[d][n])}\nh = retention × previous_h + write\n  = ${f(r.kept[d][n])} + ${f(r.written[d][n])}\n  = ${f(r.state[d][n])}\n\nread = sum(C × h) = ${f(r.read[d])}\nD = ${D[d]} (fixed)`}</pre>
            <p>
              We count cells from zero and positions from one. The
              implementation uses exp(ΔA) for retention and ΔBu for the input
              term, matching the original Mamba reference recurrence. Displayed
              numbers are rounded. We use full precision in the calculations.
            </p>
          </details>
          <details className="m-details">
            <summary>How would I write this?</summary>
            <pre>{`x, z = split(input_projection(token))\nu = silu(causal_depthwise_conv(x))\nΔ = softplus(delta_projection(u))\nB, C = input_projections(u)\nh = exp(Δ * A) * h + Δ * B * u\ny = sum(C * h, state_axis) + D * u\noutput = output_projection(y * silu(z))`}</pre>
            <p>
              Python-like pseudocode. A, D and projection weights are fixed
              across positions. This visual loop explains the recurrence;
              optimized implementations can use a parallel scan during training.
            </p>
            <a
              href="https://github.com/state-spaces/mamba/blob/main/mamba_ssm/modules/mamba_simple.py"
              target="_blank"
              rel="noreferrer"
            >
              Original Mamba implementation
            </a>
          </details>
          <details className="m-details">
            <summary>How big is this in a real model?</summary>
            <p>
              Our example uses four inner channels and two state coordinates per
              channel: eight state values. The original implementation defaults
              to state width 16, convolution width 4 and expansion 2. Its inner
              width is twice the chosen model width.
            </p>
            <p>
              For example, choosing model width 768 with those defaults gives
              1,536 inner channels and 24,576 SSM state values per block and
              sequence, plus the convolution cache. This is an illustrative
              configuration calculation, not a claim about a specific
              checkpoint.
            </p>
            <p>
              For a fixed architecture, recurrent inference carries a fixed-size
              state and convolution cache as the sequence grows. Training
              activations and model weights are separate memory costs.
            </p>
          </details>
          <details className="m-details">
            <summary>Try a quick prediction · optional</summary>
            <p>If A is negative and Δ increases, what happens to exp(ΔA)?</p>
            <div className="m-answers">
              {['It decreases', 'It increases', 'It is unchanged'].map(
                (v, i) => (
                  <button
                    className="secondary"
                    key={v}
                    onClick={() => setAnswer(i)}
                  >
                    {v}
                  </button>
                ),
              )}
            </div>
            {answer !== null && (
              <output>
                {answer === 0 ? 'Yes.' : 'Not quite.'} The exponent becomes more
                negative, so less of the previous state survives. The new
                contribution also depends on Δ, B and u.
              </output>
            )}
          </details>
        </article>
      </div>
    </main>
  );
}
