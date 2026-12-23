import { useState, useRef } from 'react';
import { Playback } from '../controls';
import {
  blockSize,
  explain,
  overhead,
  type Policy,
  type Run,
  type RequestTrace,
  type Call,
} from './model';
import { nameOf, describe, quantity } from './scenarios';

function phase(call: Call, id: number) {
  const w = call.work.find((item) => item.id === id);
  if (w?.prompt) return 'read';
  if (w?.decode) return 'write';
  return 'hold';
}

function Lane({
  run,
  id,
  start,
  span,
}: {
  run: Run;
  id: number;
  start: number;
  span: number;
}) {
  const r = run.requests[id];
  const pos = (t: number) => (100 * t) / span + '%';
  return (
    <span aria-hidden="true" className="serve-lane">
      <span
        className="queue"
        style={{ left: pos(r.arrival - start), width: pos(r.queue) }}
      />
      {run.calls
        .filter((c) => c.start >= r.admitted && c.end <= r.finish)
        .map((c) => (
          <span
            key={c.start}
            className={phase(c, id)}
            style={{ left: pos(c.start - start), width: pos(c.end - c.start) }}
          />
        ))}
    </span>
  );
}
const ms = (n: number | null) => (n === null ? '—' : n + ' ms');

function change(before: number, after: number) {
  if (before === after) return 'stays at ' + after + ' ms';
  return (
    (after > before ? 'rises' : 'falls') +
    ' from ' +
    before +
    ' to ' +
    after +
    ' ms'
  );
}

export function Timelines({
  base,
  run,
  policy,
  original,
  id,
  onSelect,
}: {
  base: Run;
  run: Run;
  policy: Policy;
  original: Policy;
  id: number;
  onSelect: (id: number) => void;
}) {
  const start = run.calls[0].start;
  const span = Math.max(base.duration, run.duration);
  const row = run.requests[id];
  const originalRow = base.requests[id];
  const maxGap = (r: RequestTrace) => Math.max(...r.gaps);
  const slowest = run.requests
    .filter((r) => r.ttft === run.worstStart)
    .map((r) => nameOf(r.id))
    .join(', ');
  const metrics = [
    ['Output tokens/s', base.rate.toFixed(1), run.rate.toFixed(1)],
    ['Slowest first token', ms(base.worstStart), ms(run.worstStart)],
    ['Longest token gap', ms(base.worstGap), ms(run.worstGap)],
    [
      'Peak reserved blocks',
      base.peak + ' / ' + original.blocks,
      run.peak + ' / ' + policy.blocks,
    ],
  ];
  return (
    <>
      <div className="serve-legend">
        {['Queue', 'Admitted, idle', 'Prefill', 'Decode'].map((label, i) => (
          <span key={label}>
            <i className={['queue', 'hold', 'read', 'write'][i]} />
            {label}
          </span>
        ))}
      </div>
      <p className="sys-caption">
        Each pair follows one request. The thin line is the original run. The
        thick line is yours. Select a letter to follow its reply.
      </p>
      <div className="serve-rows">
        <div className="serve-axis">
          <span>{start}</span>
          <span>{start + span / 2}</span>
          <span>{start + span} ms</span>
        </div>
        {run.requests.map((r, i) => (
          <button
            key={i}
            aria-pressed={i === id}
            aria-label={
              'Inspect request ' +
              nameOf(i) +
              ', first token after ' +
              r.ttft +
              ' ms, finishes at ' +
              r.finish +
              ' ms'
            }
            onClick={() => onSelect(i)}
          >
            <b>{nameOf(i)}</b>
            <span className="serve-pair">
              <Lane run={base} id={i} start={start} span={span} />
              <Lane run={run} id={i} start={start} span={span} />
            </span>
          </button>
        ))}
      </div>
      <p className="sys-result" aria-live="polite">
        <b>{nameOf(id)}’s wait for token 1</b>{' '}
        {change(originalRow.ttft, row.ttft)}.
        {row.gaps.length > 0 ? (
          <> Its longest gap {change(maxGap(originalRow), maxGap(row))}.</>
        ) : (
          ' This reply has just one token.'
        )}{' '}
        In your run, {slowest} {slowest.length === 1 ? 'waits' : 'wait'} longest
        for the first token.
      </p>
      <table
        className="serve-table"
        aria-label="Performance on the same workload"
      >
        <thead>
          <tr>
            <th scope="col">Simulated</th>
            <th scope="col">Original</th>
            <th scope="col">Yours</th>
          </tr>
        </thead>
        <tbody>
          {metrics.map(([key, a, b]) => (
            <tr key={key}>
              <th scope="row">{key}</th>
              <td>{a}</td>
              <td>{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sys-caption">
        <b>Original</b> · {describe(original)}
        <br />
        <b>Yours</b> · {quantity(run.tokens, 'token')} in {run.duration} ms
      </p>
      <details>
        <summary>Who gained time?</summary>
        <p className="sys-caption">
          Milliseconds from arrival. Each cell compares the original run with
          yours. Queue time ends at admission.
        </p>
        <table
          className="serve-table serve-breakdown"
          aria-label="Request latencies in milliseconds"
        >
          <thead>
            <tr>
              <th>ID</th>
              <th>Queue</th>
              <th>First token</th>
              <th>Finish</th>
            </tr>
          </thead>
          <tbody>
            {run.requests.map((r, i) => {
              const prev = base.requests[i];
              return (
                <tr key={r.id}>
                  <th scope="row">{nameOf(i)}</th>
                  {[
                    [prev.queue, r.queue],
                    [prev.ttft, r.ttft],
                    [prev.finish - r.arrival, r.finish - r.arrival],
                  ].map(([a, b], j) => (
                    <td key={j}>
                      {a} → {b}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </details>
      <details>
        <summary>Where does the time go?</summary>
        <div className="sys-stack">
          <p>
            Both servers read {quantity(run.promptTokens, 'prompt token')} and
            perform {quantity(run.tokens - run.requests.length, 'decode step')}.
            The first token of each reply comes from prefill. At 1 ms per input,
            this work costs the same either way.
          </p>
          <div>
            {[base, run].map((result, i) => (
              <p key={i}>
                <b>{i ? 'Yours' : 'Original'}</b> ·{' '}
                {result.promptTokens + result.tokens - result.requests.length}{' '}
                ms of work + {result.calls.length} × {overhead} ms per call +{' '}
                {result.idle} ms idle = {result.duration} ms
              </p>
            ))}
          </div>
          <p>
            {run.duration === base.duration
              ? 'Both runs finish together. Check whether the same readers wait the longest.'
              : 'Only call overhead and idle time can change total throughput here. Check who waits through those calls.'}{' '}
            In a real server, even the cost per input can change with batch
            size.
          </p>
        </div>
      </details>
    </>
  );
}

const reasons = {
  batch: 'waiting for the static batch to drain',
  slots: 'all slots taken',
  memory: 'too few free KV blocks',
  order: 'behind a request that cannot fit',
};

function Replay({
  run,
  policy,
  initial,
}: {
  run: Run;
  policy: Policy;
  initial: number;
}) {
  const [step, setStep] = useState(initial);
  const call = run.calls[step];
  const prompt = call.work.reduce((n, w) => n + w.prompt, 0);
  const decode = call.work.filter((w) => w.decode).length;
  const released = call.released.reduce(
    (sum, id) => sum + run.requests[id].blocks,
    0,
  );
  const remaining = policy.blocks - call.reserved;
  return (
    <div className="sys-stack">
      <Playback frame={step} max={run.calls.length - 1} onChange={setStep} />
      <div>
        <b>
          Call {step + 1} · {call.start}–{call.end} ms
        </b>
        <p>
          {overhead} ms shared + {prompt} ms prefill + {decode} ms decode ={' '}
          {call.end - call.start} ms
        </p>
      </div>
      <div>
        <b>
          At the start · {call.work.length} of {quantity(policy.width, 'slot')}{' '}
          taken
        </b>
        {call.work.map((w) => (
          <p key={w.id}>
            {nameOf(w.id)} ·{' '}
            {w.prompt
              ? 'read ' + quantity(w.prompt, 'prompt token')
              : w.decode
                ? 'decode'
                : 'idle'}
            {w.emit
              ? ' → emit token ' +
                (run.requests[w.id].times.indexOf(call.end) + 1)
              : ''}
          </p>
        ))}
        {call.waiting.map((w) => (
          <p key={w.id}>
            {nameOf(w.id)} needs {quantity(run.requests[w.id].blocks, 'block')}{' '}
            · {reasons[w.reason]}
          </p>
        ))}
        {!call.waiting.length && <p>No one is queued at this boundary.</p>}
      </div>
      <div>
        <b>
          KV reservations · {remaining} free of{' '}
          {quantity(policy.blocks, 'block')}
        </b>
        <div className="serve-blocks" aria-label="Blocks by owner">
          {call.work.flatMap((w) =>
            Array.from({ length: run.requests[w.id].blocks }, (_, i) => (
              <span key={w.id + '-' + i}>{nameOf(w.id)}</span>
            )),
          )}
          {Array.from({ length: remaining }, (_, i) => (
            <span key={i} className="unused">
              ·
            </span>
          ))}
        </div>
        <p>
          {call.positions} of {call.reserved * blockSize} reserved positions
          hold KV at the end of this call, before release.{' '}
          {released
            ? call.released.map(nameOf).join(', ') +
              ' finished, returning ' +
              quantity(released, 'block') +
              '.'
            : 'No blocks return yet.'}
        </p>
      </div>
      {step > 0 && call.start > run.calls[step - 1].end && (
        <p>
          GPU idle for {call.start - run.calls[step - 1].end} ms before this
          call.
        </p>
      )}
    </div>
  );
}

function tokenWait(row: RequestTrace, t: number) {
  return t === 0 ? row.ttft : row.gaps[t - 1];
}
function TokenTrace({
  run,
  base,
  id,
  t,
  jump,
  interval,
}: {
  run: Run;
  base: Run;
  id: number;
  t: number;
  jump: (token: number, focus: boolean) => void;
  interval: ReturnType<typeof explain>;
}) {
  const row = run.requests[id];
  const {
    start,
    end,
    queue,
    overhead: shared,
    prompt,
    decode,
    calls,
    firstCall,
    finalCall,
  } = interval;
  const other = [
    ...new Set(
      calls.flatMap((c) =>
        c.work
          .filter((w) => w.id !== id && w.prompt > 0)
          .map((w) => nameOf(w.id)),
      ),
    ),
  ];
  const blocked = run.calls
    .slice(firstCall, finalCall + 1)
    .flatMap((c) => c.waiting.map((w) => ({ ...w, at: c.start })))
    .find((w) => w.id === id);
  const parts = [
    ['Queue', queue, 'queue'],
    ['Call overhead', shared, 'overhead'],
    ['Prefill', prompt, 'read'],
    ['Decode', decode, 'write'],
  ] as const;
  const original = tokenWait(base.requests[id], t);
  return (
    <div className="sys-stack">
      <p>
        {nameOf(id)} arrives at {row.arrival} ms with{' '}
        {quantity(row.prompt, 'prompt token')} and needs{' '}
        {quantity(row.blocks, 'KV block')}. Select an output token to account
        for the time leading up to it.
      </p>
      <div className="serve-tokens">
        {row.times.map((time, i) => (
          <button
            key={i}
            aria-pressed={t === i}
            aria-label={'Token ' + (i + 1) + ' at ' + time + ' ms'}
            onClick={() => jump(i, false)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div>
        <b>
          {t ? 'Gap before token ' + (t + 1) : 'Time to first token'} · {start}–
          {end} ms
        </b>
        <div className="serve-split" aria-hidden="true">
          {parts.map(([label, n, color]) => (
            <i className={color} key={label} style={{ flexGrow: n }} />
          ))}
        </div>
        <div className="serve-legend">
          {parts.map(([label, n, color]) => (
            <span key={label}>
              <i className={color} />
              {label} {n} ms
            </span>
          ))}
        </div>
      </div>
      <p className="sys-result">
        {queue > 0 && <>{queue} ms in queue + </>}
        {end - start - queue} ms across {quantity(calls.length, 'GPU call')}
        {queue > 0 && (
          <>
            {' '}
            = <b>{end - start} ms</b>
          </>
        )}
        . Originally {original} ms.{' '}
        {blocked ? (
          <>
            At {blocked.at} ms, {nameOf(id)} was still waiting (
            {reasons[blocked.reason]}).
          </>
        ) : other.length ? (
          <>Time spent reading prompts for {other.join(', ')} is included.</>
        ) : queue ? (
          'The request arrived during a call and had to wait for the next one.'
        ) : (
          'The breakdown includes work for everyone in those calls.'
        )}
      </p>
      <button onClick={() => jump(t, true)}>
        Show{' '}
        {firstCall === finalCall
          ? 'call ' + (firstCall + 1)
          : 'calls ' + (firstCall + 1) + '–' + (finalCall + 1)}{' '}
        in replay ↓
      </button>
    </div>
  );
}

export function Inspect({
  base,
  run,
  id,
  policy,
  first,
}: {
  base: Run;
  run: Run;
  id: number;
  policy: Policy;
  first: boolean;
}) {
  const row = run.requests[id];
  const [cursor, seek] = useState({
    token:
      first || !row.gaps.length
        ? 0
        : row.gaps.indexOf(Math.max(...row.gaps)) + 1,
    revision: 0,
  });
  const interval = explain(run, id, cursor.token);
  const replay = useRef<HTMLHeadingElement>(null);
  function jump(token: number, focus: boolean) {
    seek({ token, revision: cursor.revision + 1 });
    if (focus) {
      replay.current?.focus({ preventScroll: true });
      replay.current?.scrollIntoView({ block: 'start' });
    }
  }
  return (
    <div className="serve-inspect">
      <div>
        <h3>Inside {nameOf(id)}’s reply</h3>
        <TokenTrace
          jump={jump}
          run={run}
          base={base}
          id={id}
          t={cursor.token}
          interval={interval}
        />
      </div>
      <div>
        <h3 ref={replay} tabIndex={-1}>
          Replay your GPU calls
        </h3>
        <Replay
          key={cursor.revision}
          initial={interval.firstCall}
          run={run}
          policy={policy}
        />
      </div>
    </div>
  );
}
