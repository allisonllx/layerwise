'use client';
/* eslint-disable nextjs/no-html-link-for-pages */
import { Activity, useRef, useState } from 'react';
import { ArrowLeft, Layers, RotateCcw } from 'lucide-react';
import { ThemePicker, useReaderTheme } from '../../../components/lesson-reader';
import { replaceLessonStep, useLessonLink } from '../../../lib/use-lesson-link';
import { Range, Choice } from '../controls';
import { simulate, blocksFor, type Job, type Policy } from './model';
import { ids, scenarios, nameOf, describe, quantity } from './scenarios';
import { Inspect, Timelines } from './timeline';

import { Hardware } from './hardware';

const pages = [...ids, 'hardware'];

function Editor({
  jobs,
  apply,
}: {
  jobs: Job[];
  apply: (jobs: Job[]) => void;
}) {
  const [size, setSize] = useState(jobs.length);
  const form = useRef<HTMLFormElement>(null);
  const field = (
    i: number,
    key: keyof Job,
    label: string,
    min: number,
    max: number,
  ) => (
    <input
      type="number"
      inputMode="numeric"
      required
      min={min}
      max={max}
      name={key + i}
      defaultValue={jobs[i]?.[key] ?? (key === 'arrival' ? 0 : 4)}
      aria-label={nameOf(i) + ' ' + label}
    />
  );
  return (
    <details className="serve-editor">
      <summary>Edit {quantity(jobs.length, 'request')}</summary>
      <form
        className="sys-stack"
        ref={form}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          apply(
            Array.from({ length: size }, (_, i) => ({
              arrival: Number(data.get('arrival' + i)),
              prompt: Number(data.get('prompt' + i)),
              output: Number(data.get('output' + i)),
            })),
          );
        }}
      >
        <p className="sys-caption">
          Both runs use these requests. Set arrivals in ms (0–500), prompt
          length (1–64 tokens) and reply length (1–32). Ties follow letter
          order.
        </p>
        <Range
          label="Requests"
          value={size}
          min={1}
          max={8}
          onChange={setSize}
        />
        <div className="serve-fields">
          <b>ID</b>
          <b>Arrival</b>
          <b>Prompt</b>
          <b>Reply</b>
          {Array.from({ length: size }, (_, i) => (
            <div key={i}>
              <b>{nameOf(i)}</b>
              {field(i, 'arrival', 'arrival in milliseconds', 0, 500)}
              {field(i, 'prompt', 'prompt tokens', 1, 64)}
              {field(i, 'output', 'reply tokens', 1, 32)}
            </div>
          ))}
        </div>
        <p className="sys-caption">
          If a request cannot fit on its own, we raise that server’s cache to
          fit it.
        </p>
        <div className="sys-row">
          <button className="action" type="submit">
            Apply to both
          </button>
          <button
            type="button"
            onClick={() => {
              setSize(jobs.length);
              form.current?.reset();
            }}
          >
            Undo edits
          </button>
        </div>
      </form>
    </details>
  );
}

function Settings({
  policy,
  update,
  min,
}: {
  policy: Policy;
  update: (changes: Partial<Policy>) => void;
  min: number;
}) {
  return (
    <>
      <Range
        label="Batch slots"
        value={policy.width}
        min={1}
        max={8}
        onChange={(width) => update({ width })}
      />
      <div>
        <Choice
          label="Admission"
          options={['Static', 'FIFO', 'Backfill'] as const}
          value={policy.admission}
          onChange={(admission) => update({ admission })}
        />
        <p className="sys-caption">
          {policy.admission === 'Static'
            ? 'Wait for the entire batch to finish before refilling slots.'
            : policy.admission === 'FIFO'
              ? 'Refill after each call in arrival order. Stop if the next request won’t fit.'
              : 'Refill after each call. Skip requests that won’t fit and try smaller ones.'}
        </p>
      </div>
      <Range
        label="KV blocks · 4 positions each"
        min={min}
        max={64}
        value={policy.blocks}
        onChange={(blocks) => update({ blocks })}
      />
      <div>
        <Choice
          label="Prefill"
          options={['Whole', 'Chunked'] as const}
          value={policy.prefill}
          onChange={(prefill) => update({ prefill })}
        />
        <p className="sys-caption">
          {policy.prefill === 'Whole'
            ? 'Read one entire prompt per call. All streams pause until every admitted prompt is ready.'
            : 'Spend one token per ready stream first. Use the remaining budget to read prompts in order.'}
        </p>
      </div>
      {policy.prefill === 'Chunked' && (
        <>
          <Range
            label="Tokens per call"
            min={1}
            max={32}
            value={policy.budget}
            onChange={(budget) => update({ budget })}
          />
          {policy.budget < policy.width && (
            <p className="sys-caption">
              There are fewer tokens than slots. If too many streams are ready,
              the earliest admitted ones get priority.
            </p>
          )}
        </>
      )}
    </>
  );
}

function Notes() {
  return (
    <div className="sys-notes">
      <details>
        <summary>How to read the numbers</summary>
        <div>
          <p>
            Every row starts at arrival. A request queues until it gets a slot
            and enough KV memory. It can still sit idle after admission. Each
            coloured segment is one whole GPU call, including the work shared
            with other requests. White seams separate calls.
          </p>
          <p>
            The first output appears at the end of the call that finishes
            reading the prompt. Every later decode produces one token per
            participating stream. The slowest start is the largest time from
            arrival to that first output (TTFT). The longest gap is the maximum
            time between successive outputs of any one reply. A single-token
            reply contributes no gaps.
          </p>
          <p>
            Throughput counts all output tokens, including first tokens, divided
            by time from the first arrival to the final completion, including
            idle time. Maxima describe just this trace. A handful of requests
            cannot establish a production percentile.
          </p>
        </div>
      </details>
      <details>
        <summary>What does the server assume?</summary>
        <div>
          <p>
            One GPU runs one call at a time. Each call costs 4 ms of shared work
            plus 1 ms per prompt token read and 1 ms per stream decoded. These
            deliberately simple costs extend the batching lesson. They differ
            from the 2 ms overhead in the isolated chunking example. Real
            kernels can overlap work and change speed with context length.
          </p>
          <p>
            Arrivals during a call wait until the next boundary. Static
            admission fills a new batch in order, then closes it. FIFO and
            Backfill refill available slots at each boundary. Backfill can leave
            a large job waiting behind many smaller ones. Decodes and prompts
            each follow admission order within their group.
          </p>
          <p>
            Each request reserves enough blocks for its known lifetime at
            admission. Divide prompt length + reply length − 1 by four and round
            up. The final output is never fed back. Blocks are interchangeable
            and released on completion. This avoids deadlock but can exaggerate
            memory pressure. There is no prefix reuse, eviction or network time.
          </p>
        </div>
      </details>
      <details>
        <summary>How does vLLM handle a full cache?</summary>
        <div>
          <p>
            Look for the token budget in{' '}
            <a href="https://github.com/vllm-project/vllm/blob/v0.10.1/vllm/v1/core/sched/scheduler.py#L191-L284">
              vLLM v0.10.1 · Scheduler.schedule ↗
            </a>
            . Follow a running request to allocate_slots. This scheduler can
            preempt work when it cannot grow the cache. Here we prevent that
            situation by reserving the full reply up front.
          </p>
          <p>
            Compare{' '}
            <a href="https://arxiv.org/abs/2308.16369">
              SARATHI’s mixed batches ↗
            </a>{' '}
            with our flexible token budget. Here several prompts can use the
            same call and all work adds linearly. For the reasoning behind KV
            blocks, see the{' '}
            <a href="https://arxiv.org/abs/2309.06180">
              PagedAttention paper ↗
            </a>
            .
          </p>
        </div>
      </details>
    </div>
  );
}

function Experiment({ index }: { index: number }) {
  const scenario = scenarios[index];
  const [jobs, setJobs] = useState(scenario.jobs);
  const [original, pin] = useState<Policy>(scenario.original);
  const [policy, set] = useState<Policy>(scenario.current);
  const [id, select] = useState(scenario.focus);
  const [notice, say] = useState('');
  const [revision, bump] = useState(0);
  const min = Math.max(...jobs.map(blocksFor));
  const run = simulate(jobs, policy);
  const base = simulate(jobs, original);
  const custom = jobs !== scenario.jobs;
  const update = (changes: Partial<Policy>) => {
    set({ ...policy, ...changes });
    say('');
  };
  const changed = describe(policy) !== describe(original);
  return (
    <>
      <div className="serve-main">
        <div className="serve-plan">
          <h2>
            {custom ? 'Who waits in ' : scenario.title}
            <em>{custom ? 'your queue?' : scenario.emphasis}</em>
          </h2>
          <p>
            {custom || original !== scenario.original
              ? 'Both schedules use the same arrivals and token counts. Change one setting and check who benefits.'
              : scenario.story}
          </p>
          {!custom && original === scenario.original && (
            <div className="serve-question">{scenario.challenge}</div>
          )}
          <div className="sys-stack serve-settings">
            <div className="serve-shorthand" aria-live="polite">
              <b>{run.rate.toFixed(1)} tok/s</b> · Slowest start{' '}
              {run.worstStart} ms
              {run.worstGap !== null && <> · Longest gap {run.worstGap} ms</>}
            </div>
            <Editor
              key={revision}
              jobs={jobs}
              apply={(next) => {
                const floor = Math.max(...next.map(blocksFor));
                const raised = Math.min(original.blocks, policy.blocks) < floor;
                setJobs(next);
                requestAnimationFrame(() => {
                  const summary = document.querySelector<HTMLElement>(
                    '.serve-editor > summary',
                  );
                  summary?.focus({ preventScroll: true });
                  summary?.scrollIntoView({ block: 'center' });
                });
                select(0);
                pin({ ...original, blocks: Math.max(original.blocks, floor) });
                set({ ...policy, blocks: Math.max(policy.blocks, floor) });
                bump(revision + 1);
                say(
                  'Both runs updated.' +
                    (raised
                      ? ' Raised the minimum cache to ' + floor + ' blocks.'
                      : ''),
                );
              }}
            />
            <Settings policy={policy} min={min} update={update} />
            <div className="sys-row">
              <button
                disabled={!changed}
                onClick={() => {
                  pin(policy);
                  say('Your settings are now the original for comparison.');
                }}
              >
                Save as baseline
              </button>
              <button
                onClick={() => {
                  setJobs(scenario.jobs);
                  pin(scenario.original);
                  set(scenario.current);
                  select(scenario.focus);
                  bump(revision + 1);
                  say('Restored this example.');
                }}
              >
                <RotateCcw size={15} /> Reset
              </button>
            </div>
            <output className={notice ? 'sys-caption' : 'sr-only'}>
              {notice}
            </output>
          </div>
        </div>
        <div className="panel serve-chart">
          <div className="panelhead">
            <div className="over">Two schedules</div>
            <small>
              {jobs.length} {jobs.length === 1 ? 'request' : 'requests'}
            </small>
          </div>
          <div className="sys-stack">
            <Timelines
              base={base}
              run={run}
              original={original}
              policy={policy}
              id={id}
              onSelect={select}
            />
          </div>
        </div>
      </div>
      <Inspect
        key={JSON.stringify([id, policy, revision])}
        run={run}
        base={base}
        policy={policy}
        id={id}
        first={index === 2 || custom}
      />
      <Notes />
      <div className="sys-index">
        <a href={scenario.link}>
          <ArrowLeft size={16} /> Review {scenario.review}
        </a>
        <a href="/#systems">All systems lessons →</a>
      </div>
    </>
  );
}

export default function Sandbox() {
  const reader = useRef<HTMLDivElement>(null);
  const { theme, selectTheme } = useReaderTheme(reader);
  const [index, choose] = useState(0);
  const [hardware, showHardware] = useState(false);
  function navigate(i: number) {
    showHardware(i === ids.length);
    if (i < ids.length) choose(i);
  }
  useLessonLink(pages, navigate);
  return (
    <div className={'lesson-reader systems serving ' + theme}>
      <div className="reader" ref={reader}>
        <header>
          <div className="reader-brand">
            <a href="/" className="logo">
              <Layers /> layerwise
            </a>
            <h1>Server sandbox</h1>
          </div>
          <div className="tools">
            <ThemePicker theme={theme} selectTheme={selectTheme} />
          </div>
        </header>
        <main data-current>
          <div className="sys-index">
            <a href="/#systems">
              <ArrowLeft size={16} />
              Inference systems
            </a>
            <fieldset className="serve-levels" aria-label="Simulation level">
              {['1 · Guided', '2 · Hardware'].map((label, i) => (
                <button
                  key={label}
                  aria-pressed={hardware === Boolean(i)}
                  onClick={() => {
                    const page = i ? ids.length : index;
                    replaceLessonStep(pages, page);
                    navigate(page);
                  }}
                >
                  {label}
                </button>
              ))}
            </fieldset>
          </div>
          <Activity mode={hardware ? 'hidden' : 'visible'}>
            <div className="sys-lab">
              <div className="serve-tabs">
                <Choice
                  label="Choose a workload"
                  options={scenarios.map((s) => s.label)}
                  value={scenarios[index].label}
                  onChange={(label) => {
                    const i = scenarios.findIndex((s) => s.label === label);
                    replaceLessonStep(ids, i);
                    choose(i);
                  }}
                />
              </div>
              <Experiment key={index} index={index} />
            </div>
          </Activity>
          <Activity mode={hardware ? 'visible' : 'hidden'}>
            <Hardware />
          </Activity>
        </main>
      </div>
    </div>
  );
}
