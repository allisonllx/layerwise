'use client';
import LessonSummary from '../../components/lesson-summary';
import LessonOverview from '../../components/lesson-overview';
import LessonStep from '../../components/lesson-step';
/* eslint-disable nextjs/no-html-link-for-pages */
import { useEffect, useRef, useState } from 'react';
import { Layers3, Play, Pause, RotateCcw, ArrowRight } from 'lucide-react';
import LessonSwitcher from '../../components/lesson-switcher';
import { useLessonLink, replaceLessonStep } from '../../lib/use-lesson-link';
import {
  conceptSteps as steps,
  recallExamples,
  recallState,
  recallVector,
} from './recall';
import BlockDiagram from './block-diagram';
const ids = steps.map((s) => s.id);
function Memory({
  letter,
  title,
  selected = false,
}: {
  letter: string | null;
  title: string;
  selected?: boolean;
}) {
  return (
    <div className={`recall-memory ${selected ? 'selective' : ''}`}>
      <span className="section-label">{title}</span>
      <p className="recall-code-key">
        1 marks the stored letter; 0 marks the others.
      </p>
      <div className="recall-cells">
        {recallVector(letter).map((v, i) => (
          <div key={i} className={v ? 'lit' : ''}>
            <span>{['A', 'B', 'C'][i]}</span>
            <b>{v}</b>
          </div>
        ))}
      </div>
      <p>
        {letter ? (
          <>
            Reads as <strong>{letter}</strong>
          </>
        ) : (
          'Nothing stored yet'
        )}
      </p>
    </div>
  );
}
export default function MambaJourney() {
  const [step, setStep] = useState(0),
    [example, setExample] = useState(0),
    [count, setCount] = useState(0),
    [playing, setPlaying] = useState(false),
    [inspect, setInspect] = useState(3);
  const heading = useRef<HTMLHeadingElement>(null);
  const tokens = recallExamples[example].tokens,
    current = tokens[count - 1],
    selective = recallState(tokens, count, true),
    fixed = recallState(tokens, count, false),
    target = recallState(tokens, tokens.length, true),
    ready = count === tokens.length;
  function go(i: number) {
    setStep(i);
    setPlaying(false);
    replaceLessonStep(ids, i);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
    });
  }
  useLessonLink(ids, go);
  useEffect(() => {
    if (!playing || count === tokens.length) return;
    const id = window.setInterval(
      () => setCount((c) => Math.min(tokens.length, c + 1)),
      1100,
    );
    return () => clearInterval(id);
  }, [playing, tokens.length, count]);
  useEffect(() => {
    const pause = () => {
      if (document.hidden) setPlaying(false);
    };
    document.addEventListener('visibilitychange', pause);
    return () => document.removeEventListener('visibilitychange', pause);
  }, []);
  const s = steps[step];
  const blockNotes = [
    [
      'Encode the input',
      'Letters first become numerical vectors. A projection makes two branches: one for updating state and one for the output gate.',
    ],
    [
      'Add local context',
      'A short causal convolution mixes nearby inputs. It cannot see future inputs. This is local context; the running state carries information farther.',
    ],
    [
      'Make the update depend on input',
      'Learned projections produce Δ, B and C from the processed input. They affect retention, new input contribution and readout. Their values change with input even while the learned weights stay fixed.',
    ],
    [
      'Update the running state',
      'Combine retained history with a new contribution, then read the state to produce an output. Real state coordinates carry learned features, not named A/B/C slots.',
    ],
  ];
  return (
    <main className="mamba-lesson recall-lesson">
      <header className="topbar">
        <a className="brand" href="/">
          <Layers3 size={23} />
          layerwise
        </a>
        <span className="lesson-title">Inside Mamba</span>
        <LessonSwitcher />
      </header>
      <div className="m-layout">
        <aside className="m-outline">
          <span className="section-label">FOLLOW A PIECE OF MEMORY</span>
          <h2>
            A clue passes.
            <br />
            What stays?
          </h2>
          <p>Start with a tiny memory task. Then meet the Mamba block.</p>
          {steps.map((s, i) => (
            <LessonStep
              key={s.name}
              index={i}
              label={s.name}
              active={step === i}
              onClick={() => go(i)}
            />
          ))}
          <p className="m-boundary">
            New to Mamba? Start here. The numerical walkthrough is an optional
            next chapter.
          </p>
          <a className="recall-lab-link" href="/mamba/calculations">
            Explore the calculations →
          </a>
        </aside>
        <article className="m-content">
          <LessonOverview
            eyebrow="ONE MEMORY TASK · FIVE SMALL STEPS"
            title="How can a model remember a useful clue?"
            action="Follow this memory"
            onStart={() => go(0)}>
              <p>Other information keeps arriving. What should the model keep, and what can it let pass? Follow a sequence of letters and see what its memory keeps or replaces.</p>
              <p>Start with a simple memory rule, then connect that idea to Mamba. The letter example illustrates the idea; it is not a trained Mamba model.</p>
</LessonOverview>
          <label className="m-mobile">
            Lesson step
            <select value={step} onChange={(e) => go(Number(e.target.value))}>
              {steps.map((s, i) => (
                <option key={s.id} value={i}>
                  {i + 1}. {s.name}
                </option>
              ))}
            </select>
          </label>
          <span className="section-label">THE IDEA · STEP {step + 1} OF 5</span>
          <h1 ref={heading} tabIndex={-1}>
            {s.question}
          </h1>
          <p className="m-watch">
            <b>Watch for:</b> {s.watch}
          </p>
          {step !== 3 && (
            <>
              <div className="m-controls">
                <label>
                  Try a sequence
                  <select
                    value={example}
                    onChange={(e) => {
                      setExample(Number(e.target.value));
                      setCount(0);
                      setPlaying(false);
                    }}
                  >
                    {recallExamples.map((e, i) => (
                      <option key={e.name} value={i}>
                        {e.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <section
                className="m-canvas"
                aria-label="Starred-letter memory task"
              >
                <div className="recall-task">
                  <span className="section-label">THE TASK</span>
                  <p>
                    At <b>?</b>, name the{' '}
                    <strong>most recent starred letter</strong>.
                  </p>
                  <span>★ = the task asks us to remember this letter</span>
                </div>
                <div className="m-sequence recall-sequence">
                  {tokens.map((t, i) => (
                    <button
                      key={i}
                      aria-label={`Read through position ${i + 1}: ${t.letter}${t.marked ? ' starred' : ''}`}
                      aria-pressed={count === i + 1}
                      className={`${i < count ? 'seen' : ''} ${t.marked ? 'starred' : ''}`}
                      onClick={() => {
                        setCount(i + 1);
                        setPlaying(false);
                      }}
                    >
                      <small>POSITION {i + 1}</small>
                      <b>
                        {t.letter}
                        <sup>{t.marked ? '★' : ''}</sup>
                      </b>
                      <span>
                        {t.letter === '?'
                          ? 'answer now'
                          : t.marked
                            ? 'remember'
                            : 'other input'}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="recall-stage">
                  <div className="recall-now">
                    <span className="section-label">
                      {count === 0 ? 'BEFORE THE SEQUENCE' : 'CURRENT INPUT'}
                    </span>
                    <strong key={`${example}-${count}`}>
                      {current
                        ? `${current.letter}${current.marked ? ' ★' : ''}`
                        : '—'}
                    </strong>
                    <span>
                      {count === 0
                        ? 'Press Play or Next input.'
                        : current?.letter === '?'
                          ? 'The clue is no longer the current input.'
                          : 'Earlier inputs have already passed.'}
                    </span>
                  </div>
                  {step === 0 && (
                    <div className="recall-no-memory">
                      <span className="section-label">
                        WITH ONLY THE CURRENT INPUT
                      </span>
                      <h2>
                        {ready
                          ? '? cannot tell you A or B.'
                          : 'The useful clue will pass by.'}
                      </h2>
                      <p>
                        {ready
                          ? 'In this sequence, the answer is ' +
                            target +
                            '. To answer at ?, we need information from earlier.'
                          : 'You can see the whole strip above. A model reading one position at a time must carry earlier information somehow.'}
                      </p>
                      {ready && (
                        <div className="recall-answer">
                          Most recent starred letter <b>{target}</b>
                        </div>
                      )}
                    </div>
                  )}
                  {step === 1 && (
                    <>
                      <Memory
                        letter={fixed}
                        title="STATE · COPY EVERY LETTER"
                      />
                      <p className="recall-event">
                        {!current
                          ? 'The state starts at [0, 0, 0].'
                          : current.letter === '?'
                            ? `The state still says ${fixed}. The task wanted ${target}. Remembering the latest letter was the wrong rule.`
                            : `Copy ${current.letter} into the state. The previous letter is overwritten—even if it was starred.`}
                      </p>
                    </>
                  )}
                  {step === 2 && (
                    <>
                      <div className="recall-comparison">
                        <Memory letter={fixed} title="COPY EVERY LETTER" />
                        <Memory
                          letter={selective}
                          title="COPY ONLY STARRED LETTERS"
                          selected
                        />
                      </div>
                      <p className="recall-event">
                        {!current
                          ? 'Both states start empty. They will see exactly the same inputs.'
                          : current.letter === '?'
                            ? `At ?: the first rule returns ${fixed}; the selective rule returns ${selective}, the required answer.`
                            : current.marked
                              ? `★ ${current.letter}: replace the selective state with ${current.letter}.`
                              : `${current.letter} has no star: keep the selective state unchanged. The first rule still overwrites its memory.`}
                      </p>
                    </>
                  )}
                  {step === 4 && (
                    <>
                      <Memory
                        letter={selective}
                        title="INTERNAL TEACHING STATE"
                        selected
                      />
                      <div className="recall-readout">
                        <span>Read the active coordinate</span>
                        <ArrowRight size={20} />
                        <div>
                          <span className="section-label">
                            {ready ? 'ANSWER AT ?' : 'WAITING FOR ?'}
                          </span>
                          <strong>{ready ? selective : '—'}</strong>
                        </div>
                      </div>
                      <p className="recall-event">
                        {ready
                          ? `The stored ${selective} survives the gap and supplies the answer. These 0/1 values are our explicit code, not learned probabilities.`
                          : 'The state changes before an answer is requested. Advance to ? to read it.'}
                      </p>
                    </>
                  )}
                </div>
                <div className="m-playback">
                  <div>
                    <button
                      className="secondary"
                      onClick={() => {
                        if (ready) setCount(0);
                        setPlaying(!playing || ready);
                      }}
                    >
                      {playing && !ready ? (
                        <Pause size={16} />
                      ) : ready ? (
                        <RotateCcw size={16} />
                      ) : (
                        <Play size={16} />
                      )}{' '}
                      {playing && !ready ? 'Pause' : ready ? 'Replay' : 'Play'}
                    </button>
                    <input
                      aria-label="Inputs read"
                      type="range"
                      min={0}
                      max={tokens.length}
                      step={1}
                      value={count}
                      onChange={(e) => {
                        setCount(Number(e.target.value));
                        setPlaying(false);
                      }}
                    />
                    <button
                      onClick={() => {
                        setCount((c) => Math.min(tokens.length, c + 1));
                        setPlaying(false);
                      }}
                      disabled={ready}
                    >
                      Next input
                    </button>
                  </div>
                  <p>
                    {count} / {tokens.length} inputs read. Playback stays on
                    this lesson step. Click an input to inspect that moment.
                  </p>
                </div>
              </section>
              <p className="recall-scope">
                Teaching illustration · these memory rules are hand-written, not
                a trained Mamba model.
              </p>
            </>
          )}
          {step === 3 && (
            <section className="m-canvas recall-bridge">
              <span className="section-label">
                FROM OUR RULE TO A LEARNED MODEL
              </span>
              <div className="recall-translation">
                <div>
                  <h2>Our illustration</h2>
                  <p>
                    “If starred, replace the stored letter. Otherwise, keep it.”
                  </p>
                </div>
                <ArrowRight />
                <div>
                  <h2>Mamba</h2>
                  <p>
                    The processed input determines numerical updates to a
                    learned state, and how that state is read.
                  </p>
                </div>
              </div>
              <p className="recall-event">
                Same useful idea: the update depends on what arrives. Different
                mechanism: real Mamba uses many numerical features and soft
                updates, not a star detector or letter slots.
              </p>
              <div className="recall-block-steps">
                {blockNotes.map((note, i) => (
                  <button
                    key={note[0]}
                    aria-pressed={inspect === i}
                    onClick={() => setInspect(i)}
                  >
                    <small>0{i + 1}</small>
                    <span>{note[0]}</span>
                  </button>
                ))}
              </div>
              <div className="recall-block-detail">
                <span className="section-label">INSIDE ONE MAMBA-1 BLOCK</span>
                <h2>{blockNotes[inspect][0]}</h2>
                <p>{blockNotes[inspect][1]}</p>
                {inspect === 3 && (
                  <div className="recall-formula">
                    <span>Retained history</span>
                    <b>+</b>
                    <span>New contribution</span>
                    <b>→</b>
                    <span>Updated state</span>
                  </div>
                )}
              </div>
              <details className="m-details">
                <summary>Show the complete block and its two branches</summary>
                <p>
                  This separate numerical example uses a 4 × 2 state. The gate
                  shapes the block’s output; it is not the same thing as our
                  star-based memory rule.
                </p>
                <BlockDiagram go={setInspect} />
                <p>
                  After reading the state, a direct input path is added, an
                  output gate is applied, and a projection returns the block’s
                  output features. The outer normalization and residual paths of
                  a stacked model are omitted here.
                </p>
              </details>
            </section>
          )}
          <div className="m-takeaway">
            <span className="section-label">TAKE ONE IDEA WITH YOU</span>
            <h2>{s.takeaway}</h2>
            <p>{s.text}</p>
          </div>
          {step === 4 && <LessonSummary lesson="mamba" />}
          <nav className="m-next" aria-label="Lesson steps">
            <button
              className="secondary"
              disabled={step === 0}
              onClick={() => go(step - 1)}
            >
              Back
            </button>
            <span>{step + 1} / 5</span>
            <button
              className="primary"
              onClick={() => go(step === 4 ? 0 : step + 1)}
            >
              {step === 4 ? 'Restart journey' : 'Next step'}
              <ArrowRight size={16} />
            </button>
          </nav>
          <h2 className="m-deeper">Go deeper</h2>
          {step === 1 && (
            <details className="m-details">
              <summary>Why use three numbers instead of just a letter?</summary>
              <p>
                Our explicit code is A = [1, 0, 0], B = [0, 1, 0], C = [0, 0,
                1]. Empty = [0, 0, 0]. This makes an internal state visible.
                Real neural-network states are learned features: an individual
                coordinate usually does not stand for a named letter.
              </p>
            </details>
          )}
          {step === 2 && (
            <details className="m-details">
              <summary>Is this the exact Mamba update?</summary>
              <p>
                No. These two simple rules isolate why content-dependent updates
                can help. The copy-every-letter baseline is not representative
                of every recurrent model or state-space model. Mamba-1 uses a
                discretized state-space recurrence: negative A and positive Δ
                determine retention, while Δ, B and the processed input
                determine the new contribution. C reads the state. Δ, B and C
                depend on input; learned weights stay fixed during inference.
              </p>
              <a href="/mamba/calculations#state">
                Inspect an actual miniature Mamba-1 update →
              </a>
            </details>
          )}
          <details className="m-details">
            <summary>
              How does this compare with the transformer lesson?
            </summary>
            <p>
              In our decoder transformer, attention can combine information from
              earlier token representations. In Mamba, a recurrent state carries
              information forward through input-dependent updates. Both build
              representations that a task head can use. A fixed-size state
              compresses history; it does not guarantee perfect recall of every
              earlier token.
            </p>
            <a href="/transformer">Revisit the transformer lesson →</a>
          </details>
          <details className="m-details">
            <summary>What is learned during training?</summary>
            <p>
              Our demonstration uses hand-written rules. For a trained recall
              model, the target would be the required letter at ?. A
              classification loss such as cross-entropy would compare predicted
              letter scores with that target; gradients and an optimizer would
              update the model’s weights. At inference, those weights stay fixed
              while the state changes with each input. This page does not claim
              trained recall accuracy.
            </p>
          </details>
          <details className="m-details">
            <summary>What changes for another task?</summary>
            <p>
              A language model maps representations to vocabulary scores for the
              next token. A classifier maps them to class scores. A regression
              model maps them to numerical predictions. The output head, targets
              and loss can differ while using a Mamba backbone. Autoregressive
              generation feeds a chosen output token back as the next input.
            </p>
          </details>
          <details className="m-details">
            <summary>Where can I inspect the architecture and numbers?</summary>
            <p>
              The optional numerical chapter traces a separate miniature Mamba-1
              mixer with fixed illustrative weights. Its inputs and dimensions
              differ from this scripted memory task; it demonstrates the
              computation, not learned task performance.
            </p>
            <a href="/mamba/calculations">Open the numerical walkthrough →</a>
            <a
              href="https://arxiv.org/abs/2312.00752"
              target="_blank"
              rel="noreferrer"
            >
              Original Mamba paper →
            </a>
          </details>
          {step === 4 && (
            <a className="recall-continue" href="/mamba/calculations">
              Ready for the machinery? Follow one numerical update{' '}
              <ArrowRight size={18} />
            </a>
          )}
        </article>
      </div>
    </main>
  );
}
