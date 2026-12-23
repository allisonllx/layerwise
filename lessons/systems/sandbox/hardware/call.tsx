import { useState } from 'react';
import { Playback } from '../../controls';
import { cost, startup } from './roofline';
import type { Settings, Trace } from './server';

type Estimate = ReturnType<typeof cost>;
function Breakdown({
  estimate,
  settings,
}: {
  estimate: Estimate;
  settings: Settings;
}) {
  const projection = estimate.stages[0];
  const intensity = projection.flops / projection.bytes;
  const balance = settings.tflops / settings.bandwidth;
  return (
    <details className="hw-math">
      <summary>Where does the time go?</summary>
      <p className="sys-caption">
        Each row groups the same operation across layers. The longer time in
        each row sets the pace. Add those times and {startup} ms to start the
        call. Values in milliseconds, rounded after calculation.
      </p>
      <table className="serve-table">
        <thead>
          <tr>
            <th>Stage</th>
            <th>Math</th>
            <th>Memory</th>
          </tr>
        </thead>
        <tbody>
          {estimate.stages.map((s) => (
            <tr key={s.name}>
              <th>{s.name}</th>
              {[s.math, s.memory].map((x, i) => (
                <td key={i}>
                  <span className={x === s.ms ? 'hw-limit' : ''}>
                    {x > 0 && x < 0.001 ? '<0.001' : x.toFixed(3)}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sys-caption">
        Take the first row. Forming queries, keys and values takes{' '}
        {(projection.flops / 1e9).toFixed(2)} billion operations and moves{' '}
        {(projection.bytes / 1e6).toFixed(2)} MB. That’s{' '}
        <strong>{intensity.toFixed(1)} operations per byte</strong>. The GPU can
        do {Number(balance.toFixed(1))} in the time it moves one byte, so{' '}
        {intensity > balance
          ? 'arithmetic takes longer.'
          : intensity < balance
            ? 'data transfer takes longer.'
            : 'the times match.'}
      </p>
      <p className="sys-caption">
        <strong>Traffic for all stages</strong> counts each read and write.
      </p>
      {Object.entries({
        Weights: estimate.weights,
        'KV reads': estimate.kvRead,
        'KV writes': estimate.kvWrite,
        'Other activations': estimate.activations,
      }).map(([label, bytes]) => (
        <div key={label} className="hw-byte">
          <span>{label}</span>
          <b>{(bytes / 1e6).toFixed(2)} MB</b>
        </div>
      ))}
    </details>
  );
}

function Alternatives({ estimate: e }: { estimate: Estimate }) {
  const rows = [
    { label: 'Now', ms: e.ms, compute: 1, bandwidth: 1 },
    { label: '2× compute', ms: e.doubleCompute, compute: 2, bandwidth: 1 },
    { label: '2× bandwidth', ms: e.doubleBandwidth, compute: 1, bandwidth: 2 },
  ];
  const computeWins = e.doubleCompute < e.doubleBandwidth;
  const best = Math.min(e.doubleCompute, e.doubleBandwidth);
  const gain = 100 * (1 - best / e.ms);
  const dominant =
    e.weights > e.bytes / 2
      ? 'Weights'
      : e.kvRead > e.bytes / 2
        ? 'KV reads'
        : null;
  return (
    <>
      <div className="hw-bars">
        {rows.map(({ label, ms, compute, bandwidth }) => {
          const math = e.stages.reduce(
            (total, s) =>
              total +
              (s.math / compute > s.memory / bandwidth ? s.math / compute : 0),
            0,
          );
          const memory = Math.max(0, ms - startup - math);
          return (
            <div className="hw-bar" key={label}>
              <span>{label}</span>
              <figure
                className="hw-track"
                aria-label={
                  math.toFixed(3) +
                  ' ms compute-bound, ' +
                  memory.toFixed(3) +
                  ' ms memory-bound, ' +
                  startup +
                  ' ms startup'
                }
              >
                <i
                  className="read"
                  style={{ width: (100 * math) / e.ms + '%' }}
                />
                <i
                  className="write"
                  style={{ width: (100 * memory) / e.ms + '%' }}
                />
                <i
                  className="queue"
                  style={{ width: (100 * startup) / e.ms + '%' }}
                />
              </figure>
              <b>{ms.toFixed(2)} ms</b>
            </div>
          );
        })}
      </div>
      <div className="serve-legend">
        <span>
          <i className="read" />
          Compute bound
        </span>
        <span>
          <i className="write" />
          Memory bound
        </span>
        <span>
          <i className="queue" />
          Startup
        </span>
      </div>
      <p className="sys-result">
        <strong>
          {Math.abs(e.doubleBandwidth - e.doubleCompute) < 0.005
            ? 'Both upgrades give nearly the same time.'
            : (computeWins ? 'Doubling compute' : 'Doubling bandwidth') +
              ' cuts this call by ' +
              (gain < 1 ? 'less than 1' : gain.toFixed(0)) +
              '%.'}
        </strong>{' '}
        {computeWins
          ? 'Many input tokens use the same weights. The GPU has more calculations to do per byte it reads.'
          : dominant
            ? dominant +
              ' account for ' +
              (
                (100 * (dominant === 'Weights' ? e.weights : e.kvRead)) /
                e.bytes
              ).toFixed(0) +
              '% of traffic. Extra arithmetic capacity can’t move those bytes any faster.'
            : 'Some stages spend longer moving data than doing arithmetic. Inspect the times below to find them.'}
      </p>
    </>
  );
}

export function CallInspector({
  trace,
  settings,
}: {
  trace: Trace;
  settings: Settings;
}) {
  const { calls, limit } = trace;
  const [position, seek] = useState(0);
  const [revision, bump] = useState(0);
  const frame = Math.min(position, calls.length - 1);
  const c = calls[frame];
  const estimate = cost(c.inputs, settings);
  const emitted = c.inputs.filter((i) => i.emit).length;
  const jumps = [
    { name: 'Prefill', index: calls.findIndex((c) => c.prompt && !c.decode) },
    { name: 'Decode', index: calls.findIndex((c) => c.decode && !c.prompt) },
    { name: 'Mixed', index: calls.findIndex((c) => c.prompt && c.decode) },
    { name: 'Reuse', index: calls.findIndex((c) => c.hit) },
    { name: 'Eviction', index: calls.findIndex((c) => c.evicted.length) },
  ].filter((j) => j.index >= 0);
  return (
    <div className="panel serve-chart hw-call">
      <div className="panelhead">
        <div className="over">Call {frame + 1} · estimate</div>
        <small>
          {c.start.toFixed(2)} – {c.end.toFixed(2)} ms
        </small>
      </div>
      <div className="sys-stack">
        {jumps.length > 1 && (
          <div className="sys-row hw-jumps">
            <span>Jump to first</span>
            {jumps.map((j) => (
              <button
                key={j.name}
                aria-pressed={j.index === frame}
                onClick={() => {
                  seek(j.index);
                  bump(revision + 1);
                }}
              >
                {j.name}
              </button>
            ))}
          </div>
        )}
        <p className="hw-composition">
          <strong>{c.prompt} prefill</strong> +{' '}
          <strong>{c.decode} decode</strong> · {emitted} output{' '}
          {emitted === 1 ? 'token' : 'tokens'}
        </p>
        {trace.results.length === 1 ? (
          <p className="sys-caption">
            {c.decode
              ? 'Token ' +
                (c.inputs[0].context - trace.results[0].prompt + 2) +
                ' of ' +
                trace.tokens +
                '. Attention reads ' +
                (c.inputs[0].context + 1) +
                ' positions, including the current input.'
              : emitted
                ? 'The prompt is complete. This call produces the first token.'
                : c.inputs[0].context +
                  c.prompt +
                  ' of ' +
                  trace.results[0].prompt +
                  ' prompt tokens read. The first output needs the full prompt.'}
          </p>
        ) : c.prompt > 0 && c.decode > 0 ? (
          <p className="sys-caption">
            This call mixes prompt work with ongoing replies. They share weight
            reads.
          </p>
        ) : null}
        <Alternatives estimate={estimate} />
        <p className="sys-caption">
          Shorter bars mean less time for this same batch. Changing the server
          reruns the whole queue, so different requests may run together.
        </p>
        {calls.length > 1 && (
          <Playback
            frame={frame}
            max={calls.length - 1}
            onChange={seek}
            key={JSON.stringify([revision, settings])}
            delay={850}
          />
        )}
        <div className="hw-memory">
          <div className="hw-byte">
            <b>KV blocks</b>
            <span>
              {c.used} / {limit}
            </span>
          </div>
          <div className="hw-track">
            <i style={{ width: (100 * c.used) / limit + '%' }} />
          </div>
          <p className="sys-caption">
            {c.live} admitted · {c.waiting} waiting · {c.finished.length}{' '}
            completed here
          </p>
          {c.hit > 0 && <p>Reused {c.hit} prompt tokens at admission.</p>}
          {c.evicted.length > 0 && (
            <p>
              Evicted KV for {c.evicted.map((id) => '#' + (id + 1)).join(', ')}.
              This pause is a preemption. The bar shows usage after eviction.
              Resuming requires rebuilding the lost context.
            </p>
          )}
          {c.drop && <p>Dropped the unused prefix to free blocks.</p>}
          {c.recovered > 0 && <p>Recomputed {c.recovered} earlier inputs.</p>}
          {c.blocked && !c.evicted.length && (
            <p>Limited KV space kept a request from running.</p>
          )}
        </div>
        <Breakdown estimate={estimate} settings={settings} />
        <details>
          <summary>Which requests ran?</summary>
          <p className="sys-caption">
            Context counts tokens already cached for each request as this call
            starts. Finishing prefill produces the first token for a new request
            or the next token for a resumed one.
          </p>
          <table className="serve-table">
            <thead>
              <tr>
                <th>Request</th>
                <th>Context</th>
                <th>Input</th>
                <th>Output</th>
              </tr>
            </thead>
            <tbody>
              {c.inputs.map((w) => (
                <tr key={w.id}>
                  <th>#{w.id + 1}</th>
                  <td>{w.context}</td>
                  <td>
                    {w.tokens} {w.decode ? 'decode' : 'prefill'}
                  </td>
                  <td>{Number(w.emit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="sys-caption">
            {c.freeTail} unused positions in the last written blocks, before
            completions release memory.{' '}
            {c.cached
              ? 'The common prefix is cached with ' +
                c.prefixRefs +
                ' active references.'
              : ''}
          </p>
        </details>
      </div>
    </div>
  );
}
