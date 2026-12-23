/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import { Lab, Range, Choice, Result, Bars, lesson, fmt, vec } from './ui';
import { capacity, route, dot, expertCost } from './model';
const names = ['Expert A', 'Expert B', 'Expert C', 'Expert D'];
function Route() {
  const [a, set] = useState(1),
    [k, pick] = useState(2);
  const r = route([a, 1, 0.5, -1], k),
    v = [-2, 3, 1, 4];
  return (
    <Lab>
      <Range
        label="Logit A"
        min={-2}
        max={3}
        step={0.25}
        value={a}
        onChange={set}
      />
      <Range
        label="Experts per token"
        min={1}
        max={4}
        value={k}
        onChange={pick}
      />
      <p className="sys-caption">
        Softmax of {vec([a, 1, 0.5, -1])} · selected bars in full colour
      </p>
      <Bars
        names={names}
        values={r.probs}
        limit={1}
        active={r.selected}
        percent
      />
      <svg
        className="ml-wires"
        viewBox="0 0 350 165"
        aria-label="The selected experts send weighted responses to the output."
      >
        {v.map((out, i) => {
          const y = 20 + i * 41,
            weight = r.weights[i];
          return (
            <g key={i}>
              {weight > 0 && (
                <>
                  <path
                    d={'M50 82L125 ' + y + 'H208L300 82'}
                    fill="none"
                    stroke="var(--teal)"
                    strokeWidth={1.5 + 6 * weight}
                    opacity=".78"
                  />
                  <text x="240" y={y + (i < 2 ? 0 : 6)} textAnchor="middle">
                    {(100 * weight).toFixed(0)}%
                  </text>
                </>
              )}
              <rect
                x="120"
                y={y - 16}
                width="92"
                height="32"
                fill={weight ? 'var(--mint)' : 'var(--wash)'}
                rx="6"
              />
              <text x="166" y={y + 5} textAnchor="middle">
                {'ABCD'[i]} · {weight ? 'out ' + out : 'idle'}
              </text>
            </g>
          );
        })}
        <rect x="0" y="62" width="63" height="40" rx="8" fill="var(--pale)" />
        <text x="31" y="87" textAnchor="middle">
          Token
        </text>
        <rect x="285" y="62" width="65" height="40" rx="8" fill="var(--pale)" />
        <text x="317" y="87" textAnchor="middle">
          {fmt(dot(r.weights, v))}
        </text>
      </svg>
      <Result>
        Keep {r.selected.map((i) => 'ABCD'[i]).join(' + ')}. Renormalised
        weights {vec(r.weights)} applied to {vec(v)} give{' '}
        <strong>{fmt(dot(r.weights, v))}</strong>.
      </Result>
    </Lab>
  );
}
function Balance() {
  const [bias, set] = useState(0),
    [kind, choose] = useState('Varied');
  const rows = Array.from({ length: 12 }, (_, i) => [
    1.2 + (kind === 'Varied' ? i * 0.12 : 0),
    ...[0, 1, 2].map((j) => (i % 3 === j ? 1 : 0)),
  ]);
  const winners = rows.map(
    (row) => route(row, 1, [-bias, 0, 0, 0]).selected[0],
  );
  const loads = names.map((_, i) => winners.filter((v) => v === i).length);
  return (
    <Lab>
      <Choice
        label="Preference for A"
        options={['Varied', 'Equal']}
        value={kind}
        onChange={choose}
      />
      <Range
        label="Selection penalty on A"
        min={0}
        max={0.6}
        step={0.01}
        value={bias}
        onChange={set}
      />
      <Bars names={names} values={loads} limit={12} />
      <p className="sys-caption">
        Assignments in token order · {winners.map((i) => 'ABCD'[i]).join(' ')}
      </p>
      <Result>
        With three slots per expert,{' '}
        <strong>
          {loads.reduce((n, v) => n + Math.max(v - 3, 0), 0)} assignments
        </strong>{' '}
        need another wave. The busiest expert gets {Math.max(...loads)} of 12
        tokens.
      </Result>
    </Lab>
  );
}
function Budget() {
  const [n, set] = useState(8),
    [k, pick] = useState(2),
    [shared, extra] = useState(1);
  const r = capacity(n, shared, k, 10, 20);
  return (
    <Lab>
      <Range label="Routed pool" min={4} max={32} value={n} onChange={set} />
      <div className="ml-pair">
        <Range label="Selected" min={1} max={4} value={k} onChange={pick} />
        <Range
          label="Always on"
          min={0}
          max={3}
          value={shared}
          onChange={extra}
        />
      </div>
      <Bars
        names={['Stored · M', 'Active · M']}
        values={[r.stored, r.active]}
      />
      <Result>
        20M common weights + ({k} routed + {shared} shared) × 10M ={' '}
        <strong>{r.active}M active</strong>. Storing the full layer at two bytes
        per weight takes {2 * r.stored} MB.
      </Result>
    </Lab>
  );
}
function Latent() {
  const [k, set] = useState(2),
    [width, size] = useState(2048);
  const r = expertCost(4096, 1024, width, k);
  return (
    <Lab>
      <div className="ml-pair">
        <Range label="Experts used" value={k} onChange={set} min={1} max={16} />
        <Range
          label="Latent width"
          value={width}
          onChange={size}
          min={512}
          max={4096}
          step={512}
        />
      </div>
      <p className="sys-caption">Dispatch and return · KiB per token</p>
      <Bars
        names={['Full', 'Latent']}
        values={[r.plainBytes / 1024, r.latentBytes / 1024]}
      />
      <p className="sys-caption">
        Projection work · million multiply-accumulates
      </p>
      <Bars
        names={['Full', 'Latent']}
        values={[r.plainMacs / 1e6, r.latentMacs / 1e6]}
      />
      <Result>
        Send {(100 * r.latentBytes) / r.plainBytes}% of the original payload.
        Projection work is <strong>{fmt(r.latentMacs / r.plainMacs)}×</strong>{' '}
        the original, including {fmt((2 * 4096 * width) / 1e6)} million
        operations to enter and leave the latent space.
      </Result>
    </Lab>
  );
}
export default lesson(
  [
    {
      id: 'route',
      label: 'Top-k routing',
      title: (
        <>
          Which network <em>takes this token?</em>
        </>
      ),
      intro:
        'Imagine replacing one feed-forward network with four alternatives. A small router scores each expert from the token’s hidden vector. Only the highest-scoring experts run.',
      tryThis:
        'Set Experts per token to 1. Move A just below B’s score of 1. Then allow two experts and compare the output.',
      Lab: Route,
      caption:
        'Four fixed scalar expert responses make the mixture easy to check. Ties favour earlier letters.',
      takeaway:
        'Soft scores can lead to a hard switch in computation. The selected experts share the output according to their relative weights.',
      explain: 'Why renormalise?',
      deeper: (
        <p>
          After selecting k indices, we divide each kept probability by their
          sum. This equals applying softmax to the selected logits. Different
          routers use other conventions. Here k = 1 always gives the winner
          weight one.
        </p>
      ),
    },
    {
      id: 'balance',
      label: 'Balancing load',
      title: (
        <>
          What if everyone <em>picks A?</em>
        </>
      ),
      intro:
        'Twelve tokens arrive together. Each prefers A, with a different runner-up. On separate devices the last expert to finish can hold everyone else up. Try discouraging A without changing its original score.',
      tryThis:
        'Find a penalty that fills all four experts evenly. Switch to Equal. Can the same trick still work?',
      Lab: Balance,
      caption:
        'Top one per token. We subtract the penalty after softmax for selection only. Three slots is an illustrative processing limit.',
      takeaway:
        'A bias can spread traffic, but identical preference margins can make every token switch at once. A balanced count says nothing about answer quality.',
      explain: 'How does a production router learn balance?',
      deeper: (
        <p>
          Here tokens have logits [a, 1, 0, 0] with the runner-up cycling among
          B, C and D. a starts at 1.2 and rises by 0.12 per token in Varied.
          DeepSeek-V3 updates selection biases from observed load, while using
          unbiased affinities for mixing. Other approaches add a training loss.
          See <a href="/systems/distributed#experts">expert parallelism</a> for
          the communication cost.
        </p>
      ),
    },
    {
      id: 'capacity',
      label: 'Shared experts',
      title: (
        <>
          How big is <em>the active model?</em>
        </>
      ),
      intro:
        'Some computations may be useful on every token. A shared expert always runs, alongside a few routed experts. Count what has to be stored separately from what one token uses.',
      tryThis:
        'Double the routed pool with selection fixed. Now add one shared expert. Which change affects both bars?',
      Lab: Budget,
      caption:
        'A hypothetical layer. M means million parameters, MB means decimal megabytes. Common weights are fixed and router overhead is excluded.',
      takeaway:
        'A larger pool can increase total capacity at a fixed active expert count. A batch can still touch every expert, and many small calls can be costly.',
      explain: 'Is active parameter count a speed estimate?',
      deeper: (
        <p>
          Dense matrix work roughly scales with the active projection weights
          per token. Routing, attention, uneven device load, bandwidth and
          dispatch also cost time. Real experts may differ in size. Shared
          branches can be wider than routed ones.
        </p>
      ),
    },
    {
      id: 'latent-experts',
      label: 'Latent experts',
      title: (
        <>
          How much must we <em>send?</em>
        </>
      ),
      intro:
        'If experts live on other devices, a token can take several trips across the network. Project it into a narrower space once, run the selected experts there, combine their replies and project back.',
      tryThis:
        'Keep the latent width at 2,048. Start with two experts, then raise the count. When does the extra projection pay for itself in arithmetic?',
      Lab: Latent,
      caption:
        'A teaching budget with model width 4,096 and gated expert hidden width 1,024. Each expert is remote. Shared local work and router costs are excluded.',
      takeaway:
        'Narrowing the routed path reduces bytes per trip. The two extra projections can cost more than they save when only a few experts run.',
      explain: 'What does the accounting include?',
      deeper: (
        <p>
          Each selected expert receives and returns a vector of width w at two
          bytes per number, for 4kw bytes. The three expert matrices cost 3kwh
          multiply-accumulates. The latent path also pays 2dw to project down
          and up once per token. Actual dispatch can combine traffic to experts
          on one device. This counts logical payload and arithmetic, without
          predicting latency.
        </p>
      ),
    },
  ],
  <p>
    Switch Transformer uses sparse routing. DeepSeekMoE isolates shared experts,
    and DeepSeek-V3 also uses selection biases. Its sigmoid affinities, grouping
    and additional balancing terms differ from the small softmax router here.
    Kimi K3’s Stable LatentMoE uses a narrower routed path while shared experts
    stay full width. Our example omits its activation and training safeguards.
  </p>,
  [
    ['Switch Transformer', '2101.03961'],
    ['Kimi K3 · Stable LatentMoE §2.3', '2607.24653'],
    ['DeepSeekMoE', '2401.06066'],
    ['DeepSeek-V3 · load balancing', '2412.19437'],
  ],
);
