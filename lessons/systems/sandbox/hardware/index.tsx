/* eslint-disable nextjs/no-html-link-for-pages */
import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Choice } from '../../controls';
import { CallInspector } from './call';
import { Comparison, describe } from './comparison';
import { Controls, examples, Prefix } from './settings';
import {
  generate,
  minimumPool,
  serve,
  type Settings,
  type Load,
} from './server';
import { pageSize, startup, tile } from './roofline';

function Notes() {
  return (
    <div className="sys-notes">
      <details>
        <summary>How does the GPU clock work?</summary>
        <div>
          <p>
            Imagine multiplying a batch of rows by a matrix. Each row needs the
            same weights. With enough rows you can spend longer multiplying than
            fetching those weights. During decode, each request brings just one
            new row, even when its context is long.
          </p>
          <p>
            For each stage, divide floating-point operations by compute rate and
            bytes moved by memory bandwidth. The{' '}
            <a href="https://docs.nersc.gov/tools/performance/roofline/">
              roofline model ↗
            </a>{' '}
            uses the larger time. It assumes perfect overlap within the stage.
            We add stage times in sequence and charge an illustrative {startup}{' '}
            ms per call. TB and TFLOP use powers of ten. Memory capacity in MiB
            uses powers of two.
          </p>
          <p>
            Both upgrades rerun just the displayed batch with one rate doubled.
            Moving a slider reruns the entire queue. A faster call can finish
            before another request arrives, changing who runs together next.
          </p>
          <p>
            These are optimistic analytical estimates. No GPU was timed. Fixed
            effective rates omit shape-dependent utilisation, launch variation,
            caches and overlap between stages. We also omit sampling cost,
            normalisation, most elementwise math, networking and transfers to
            the host. Use the direction of change to ask questions about a real
            system. Measure it before choosing hardware.
          </p>
        </div>
      </details>
      <details>
        <summary>How many operations and bytes?</summary>
        <div>
          <p>
            One multiply-add counts as two operations. A dense projection of N
            rows from width X to Y costs 2NXY operations. Read XY weights once,
            read NX activations and write NY. Prefill and decode rows share
            these projections. The gated feed-forward network has two up
            projections and one down projection. We count two reads and a write
            for gating. Only rows sampling an output use the tied 32,000-word
            vocabulary projection.
          </p>
          <p>
            In{' '}
            <a href="https://arxiv.org/abs/2305.13245">
              grouped-query attention ↗
            </a>
            , several query heads share one set of keys and values. At 16 bits,
            a token stores 2 × layers × KV heads × head width × 2 bytes. The
            projection already counts that write.
          </p>
          <p>
            With C cached positions and N new tokens, causal attention sees NC +
            N(N + 1)/2 query-key pairs. Scoring and mixing values cost four
            operations per unit of model width per pair per layer. Each group
            reads the visible KV prefix through the last position of each {tile}
            -query tile once. We also count reading queries and writing outputs.
            Prefill and decode attention run separately. The model skips masked
            arithmetic, softmax and score storage. Actual tiling, fusion and KV
            reuse depend on the kernel.
          </p>
          <p>
            For a worked example, read{' '}
            <a href="https://jax-ml.github.io/scaling-book/inference/">
              All About Transformer Inference ↗
            </a>
            . Compare the calculations with the{' '}
            <a href="/systems/gpu">GPU lesson</a> and{' '}
            <a href="/systems/flash#traffic">FlashAttention tile planner</a>.
          </p>
        </div>
      </details>
      <details>
        <summary>What happens when the cache fills?</summary>
        <div>
          <p>
            One GPU runs one call at a time. Requests arriving mid-call wait for
            the next decision. Time to first token includes queueing. Throughput
            and goodput use the full interval from first arrival to last
            completion, including idle time.
          </p>
          <p>
            The pool holds interchangeable {pageSize}-token blocks. Reserve sets
            aside the prompt and all but the last reply token. Grow adds blocks
            as needed. Active requests get first claim. If they need more space,
            the newest residents give up their blocks and return to the front of
            the queue. They keep their output tokens. Replaying the context
            costs prefill work and generates only the next new token.
          </p>
          <p>
            Reuse keeps one complete common prefix. Requests admitted before it
            is ready compute private copies. Later requests can share its
            blocks, but still read them during attention. An unused prefix can
            be dropped under pressure. The block count includes cached blocks
            before finished requests release memory. Reuse counts skipped inputs
            on each admission, including retries.
          </p>
          <p>
            Compare{' '}
            <a href="https://arxiv.org/abs/2309.06180">PagedAttention ↗</a> with
            vLLM’s{' '}
            <a href="https://docs.vllm.ai/en/v0.13.0/design/prefix_caching/">
              block-level prefix cache ↗
            </a>{' '}
            and{' '}
            <a href="https://docs.vllm.ai/en/v0.14.0/configuration/optimization/">
              preemption policy ↗
            </a>
            . Production engines can track many prefixes and use different
            eviction rules.
          </p>
        </div>
      </details>
    </div>
  );
}

const floorFor = (jobs: ReturnType<typeof generate>, s: Settings) =>
  Math.ceil(minimumPool(jobs, s) / 16) * 16;

function Experiment({ index }: { index: number }) {
  const example = examples[index];
  const [load, setLoad] = useState<Load>(example.load);
  const [current, setCurrent] = useState<Settings>(example.current);
  const [baseline, pin] = useState<Settings>(example.baseline);
  const [notice, say] = useState('');
  const [revision, reset] = useState(0);
  const jobs = useMemo(() => generate(load), [load]);
  const base = useMemo(
    () => serve(jobs, baseline, load.shared),
    [jobs, baseline, load.shared],
  );
  const trace = useMemo(
    () => serve(jobs, current, load.shared),
    [jobs, current, load.shared],
  );
  const sharing = load.count > 1 && load.shared > 0;
  const floor = floorFor(jobs, current);
  const changed = describe(current) !== describe(baseline);

  function update(changes: Partial<Settings>) {
    const next = { ...current, ...changes };
    const min = floorFor(jobs, next);
    say(
      min > next.pool
        ? 'Raised your pool to ' + min + ' MiB so every request fits alone.'
        : '',
    );
    setCurrent({ ...next, pool: Math.max(min, next.pool) });
  }
  function change(changes: Partial<Load>) {
    const next = { ...load, ...changes };
    const shortest = next.varied ? next.prompt / 2 : next.prompt;
    next.shared = Math.min(
      next.shared,
      pageSize * Math.floor((shortest - 1) / pageSize),
    );
    const inputs = generate(next);
    const adjust = (s: Settings) => ({
      ...s,
      pool: Math.max(s.pool, floorFor(inputs, s)),
    });
    const a = adjust(baseline),
      b = adjust(current);
    const raised = a.pool > baseline.pool || b.pool > current.pool;
    say(
      (raised
        ? 'Raised the KV pool where needed to fit each request alone. '
        : '') +
        (next.shared !== changes.shared && next.shared < load.shared
          ? 'Shortened the shared prefix to fit.'
          : ''),
    );
    setLoad(next);
    setCurrent(b);
    pin(a);
  }
  const custom = load !== example.load;
  const longest = Math.max(...trace.results.map((r) => r.maxGap));
  return (
    <>
      <div className="serve-main">
        <div className="serve-plan">
          <h2>
            {custom ? 'How does your ' : example.title}
            <em>{custom ? 'server cope?' : example.em}</em>
          </h2>
          <p>
            {custom
              ? 'Both servers see the same arrivals and token counts. Pick one change, then check the slowest reply.'
              : example.story}
          </p>
          {!custom && <div className="serve-question">{example.task}</div>}
          <div className="hw-load">
            {load.count === 1
              ? '1 request'
              : load.count +
                ' requests · ' +
                (load.arrivals === 'Together'
                  ? 'all at once'
                  : load.rate + ' req/s')}{' '}
            · {load.varied ? 'up to ' : ''}
            {load.prompt} in / {load.output} out
            {sharing ? ' · ' + load.shared + ' shared' : ''}
          </div>
        </div>
        <CallInspector
          key={JSON.stringify([revision, load])}
          settings={current}
          trace={trace}
        />
        <div className="sys-stack serve-settings">
          <div className="serve-shorthand" aria-live="polite">
            <b>{trace.rate.toFixed(1)} tok/s</b>{' '}
            {longest > 0 && <> · Longest gap {longest.toFixed(1)} ms</>}{' '}
            {trace.preemptions > 0 && <> · {trace.preemptions} preemptions</>}
          </div>
          {sharing && <Prefix settings={current} update={update} />}
          <Controls
            settings={current}
            load={load}
            update={update}
            change={change}
            floor={floor}
          />
          <div className="sys-row">
            <button
              disabled={!changed}
              onClick={() => {
                pin(current);
                say('Saved these server settings as the baseline.');
              }}
            >
              Save as baseline
            </button>
            <button
              onClick={() => {
                setLoad(example.load);
                setCurrent(example.current);
                pin(example.baseline);
                reset(revision + 1);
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
      <Comparison
        key={revision}
        trace={trace}
        base={base}
        baseline={baseline}
        current={current}
      />
      <Notes />
      <div className="sys-index">
        <a href="/systems/batching">Review batching</a>
        <a href="/#systems">All systems lessons →</a>
      </div>
    </>
  );
}

export function Hardware() {
  const [index, choose] = useState(0);
  return (
    <div className="sys-lab hw-lab">
      <div className="serve-tabs">
        <Choice
          label="Choose an experiment"
          value={examples[index].label}
          options={examples.map((s) => s.label)}
          onChange={(v) => choose(examples.findIndex((s) => s.label === v))}
        />
      </div>
      <Experiment key={index} index={index} />
    </div>
  );
}
