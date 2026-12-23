import { useState } from 'react';
import { Range } from '../../controls';
import { objectives, quantile, type Settings, type Trace } from './server';

function latency(t: number | null) {
  if (t === null) return '—';
  return t >= 1000 ? (t / 1000).toFixed(2) + ' s' : t.toFixed(1) + ' ms';
}
export function describe(s: Settings) {
  return [
    s.model,
    s.weights * 8 + ' bit',
    s.tflops + ' TFLOP/s',
    s.bandwidth + ' TB/s',
    s.pool + ' MiB',
    s.allocation,
    s.reuse ? 'reuse on' : 'reuse off',
    s.width === 1 ? '1 slot' : s.width + ' slots',
    s.admission,
    s.prefill === 'Whole' ? 'whole prompts' : s.budget + ' tokens/call',
  ].join(' · ');
}

export function Comparison({
  trace,
  base,
  baseline,
  current,
}: {
  trace: Trace;
  base: Trace;
  baseline: Settings;
  current: Settings;
}) {
  const [first, setFirst] = useState(80);
  const [gap, setGap] = useState(10);
  const [request, select] = useState(0);
  const index = Math.min(request, trace.results.length - 1);
  const columns = [base, trace].map((t) => ({
    ...t,
    ...objectives(t, first, gap),
    ttfts: t.results.map((r) => r.ttft),
    gaps: t.results.flatMap((r) => r.gaps),
    rebuilt: t.calls.reduce((n, c) => n + c.recovered, 0),
    r: t.results[index],
  }));
  const run = columns[1];
  const line = (label: string, format: (t: typeof run) => string | number) => (
    <tr key={label}>
      <th scope="row">{label}</th>
      {columns.map((t, i) => (
        <td key={i}>{format(t)}</td>
      ))}
    </tr>
  );
  const head = (
    <thead>
      <tr>
        <th>Estimate</th>
        <th>Baseline</th>
        <th>Yours</th>
      </tr>
    </thead>
  );
  const count = run.results.length;
  const tail = (p: number) => Math.ceil(count * p);
  const slowest = trace.results.reduce((a, b) => (a.ttft >= b.ttft ? a : b));
  const worstGap = trace.results.reduce((a, b) =>
    a.maxGap >= b.maxGap ? a : b,
  );
  return (
    <div className="serve-inspect hw-compare">
      <div className="sys-stack">
        <h3>Across the whole run</h3>
        <p>
          Both servers see the same{' '}
          {count === 1 ? 'request' : count + ' requests'}. Change the hardware
          or scheduling policy to see how many replies start promptly and keep
          streaming.
        </p>
        <table className="serve-table">
          {head}
          <tbody>
            {line('Output tokens/s', (t) => t.rate.toFixed(1))}
            {line('Slowest first token', (t) => latency(Math.max(...t.ttfts)))}
            {line('Longest token gap', (t) =>
              latency(t.gaps.length ? Math.max(...t.gaps) : null),
            )}
            {line('Meet both limits', (t) => t.met + ' / ' + count)}
            {line('Goodput · req/s', (t) => t.goodput.toFixed(1))}
            {line('Peak KV blocks', (t) => t.peak + ' / ' + t.limit)}
            {line('Preemptions', (t) => t.preemptions)}
            {line('Tokens reused', (t) => t.hits)}
            {line('Tokens recomputed', (t) => t.rebuilt)}
          </tbody>
        </table>
        <p className="sys-caption">
          <strong>
            {describe(baseline) === describe(current)
              ? 'Both servers'
              : 'Baseline'}
          </strong>{' '}
          · {describe(baseline)}
        </p>
        {describe(baseline) !== describe(current) && (
          <p className="sys-caption">
            <strong>Yours</strong> · {describe(current)}
          </p>
        )}
      </div>
      <div className="sys-stack">
        <h3>What counts as fast enough?</h3>
        <p>
          Goodput counts requests per second that meet both limits. A reply with
          one token has no gaps to check.
        </p>
        <Range
          label="First token within"
          min={10}
          max={1000}
          step={10}
          value={first}
          unit=" ms"
          onChange={setFirst}
        />
        <Range
          label="Every gap within"
          min={1}
          max={100}
          value={gap}
          unit=" ms"
          onChange={setGap}
        />
        <p className="sys-result">
          {run.met === count
            ? 'Every reply meets both limits.'
            : count -
              run.met +
              ' of ' +
              count +
              ' miss at least one limit.'}{' '}
          {run.tokens} output tokens in {latency(run.duration)}, including{' '}
          {latency(run.idle)} idle.
        </p>
        <details>
          <summary>Latency percentiles</summary>
          <table className="serve-table">
            {head}
            <tbody>
              {[50, 95, 99].map((p) =>
                line('p' + p + ' first token', (t) =>
                  latency(quantile(t.ttfts, p / 100)),
                ),
              )}
              {[50, 95, 99].map((p) =>
                line('p' + p + ' token gap', (t) =>
                  latency(quantile(t.gaps, p / 100)),
                ),
              )}
            </tbody>
          </table>
          <p className="sys-caption">
            Sort {count} first-token waits and {run.gaps.length} individual gaps
            separately. Round each rank up. Here p99 is wait {tail(0.99)} of{' '}
            {count}. Longer replies contribute more gaps. These small samples
            describe this run only.
          </p>
        </details>
        <details>
          <summary>Follow one request</summary>
          {count > 1 && (
            <>
              <div className="sys-row">
                <button onClick={() => select(slowest.id)}>
                  Slowest start · #{slowest.id + 1}
                </button>
                {run.gaps.length > 0 && (
                  <button onClick={() => select(worstGap.id)}>
                    Longest gap · #{worstGap.id + 1}
                  </button>
                )}
              </div>
              <Range
                label="Request"
                min={1}
                max={count}
                value={index + 1}
                onChange={(n) => select(n - 1)}
              />
            </>
          )}
          <p>
            #{index + 1} arrives at {latency(run.r.arrival)} with {run.r.prompt}{' '}
            prompt tokens and asks for {run.r.output} output tokens.
          </p>
          <table className="serve-table">
            {head}
            <tbody>
              {line('Initial queue', (t) => latency(t.r.wait))}
              {line('First token', (t) => latency(t.r.ttft))}
              {line('Longest gap', (t) =>
                latency(t.r.gaps.length ? t.r.maxGap : null),
              )}
              {line('Full reply', (t) => latency(t.r.latency))}
              {line('Preemptions', (t) => t.r.preemptions)}
            </tbody>
          </table>
        </details>
      </div>
    </div>
  );
}
