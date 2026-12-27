/* eslint-disable nextjs/no-html-link-for-pages */
import { Equation } from '../../components/equation';
import './flow.css';
import { useState } from 'react';
import { Lab, Range, Choice, Result, Bars, lesson, fmt } from './ui';
import { capacity, route, dot, expertCost, sum, seq } from './model';
import type { Story } from '../systems/types';
import type { Question } from '../../components/prediction';

export const story: Story = {
  title: (
    <>
      Can we afford <em>four networks?</em>
    </>
  ),
  setup:
    'We can store four equally expensive networks, called experts. Our budget pays for two calls per word. A router scores how useful each expert might be. All four scores are positive. Who should run?',
  options: ['Call everyone and weight the answers', 'Call just the top two'],
  responses: [
    'A small share still requires a whole answer. Even the last expert has to run, so our four calls cost twice the budget.',
    'Two calls fit. But we’ve thrown away C and D’s opinions. What happens if just a tiny change puts a different expert in the top two?',
  ],
  Visual: ({ choice }) => (
    <div className="flow-stories">
      {[4, 3, 2, 1].map((score, i) => (
        <div key={i}>
          <b>Expert {'ABCD'[i]}</b>
          <span>Score {score}</span>
          {choice !== null && (
            <strong>{choice === 0 || i < 2 ? 'Run' : 'Idle'}</strong>
          )}
        </div>
      ))}
    </div>
  ),
};
export const transfer: Question = [
  'A layer stores ten routed experts and one shared expert. Each token picks two routed experts. Two tokens pick disjoint pairs. How many distinct experts does this batch touch?',
  ['Three', 'Five', 'Six'],
  1,
  'There are four different routed experts plus the same shared expert twice. The batch uses five distinct sets of weights in six calls. This is why a larger batch can change the memory traffic.',
];
const names = ['Expert A', 'Expert B', 'Expert C', 'Expert D'];
function Route() {
  const [a, set] = useState(1),
    [k, pick] = useState(2);
  const logits = [a, 1, 0.5, -1],
    exp = logits.map((x) => Math.exp(x)),
    r = route(logits, k),
    kept = sum(r.selected.map((i) => r.probs[i])),
    v = [-2, 3, 1, 4];
  return (
    <Lab>
      <div className="ml-pair">
        <Range
          label="Expert A · raw score"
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
      </div>
      <table className="flow-table" aria-label="Softmax routing for one token">
        <thead>
          <tr>
            <th>Expert</th>
            <th>Logit</th>
            <th>
              <Equation inline>{'e^{\\text{logit}}'}</Equation>
            </th>
            <th>Share</th>
            <th>Run?</th>
          </tr>
        </thead>
        <tbody>
          {logits.map((v, i) => (
            <tr key={i}>
              <th>{'ABCD'[i]}</th>
              <td data-mark={i === 0}>{v}</td>
              <td>{fmt(exp[i])}</td>
              <td className="flow-share">
                <i style={{ width: r.probs[i] * 100 + '%' }} />
                {(100 * r.probs[i]).toFixed(1)}%
              </td>
              <td>{r.selected.includes(i) ? 'Yes' : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sys-caption">
        Softmax transforms each logit into a positive number with the
        exponential. Divide by the column total {fmt(sum(exp))} to get a share.
        For A that’s {fmt(exp[0])} ÷ {fmt(sum(exp))} ≈{' '}
        {(100 * r.probs[0]).toFixed(1)}%.
      </p>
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
        The chosen experts have {(100 * kept).toFixed(1)}% of the original
        weight. Divide each kept share by that total to make them sum to one.
        <br />
        {r.selected
          .map((i) => fmt(r.weights[i]) + ' × (' + v[i] + ')')
          .join(' + ')}{' '}
        ≈ <strong>{fmt(dot(r.weights, v))}</strong>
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
  const gaps = rows.map((row) => {
    const p = route(row, 1).probs;
    return p[0] - Math.max(...p.slice(1));
  });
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
      <div>
        <p className="sys-caption">
          Winner per token · penalty must exceed A’s lead to switch. Ties stay
          with A.
        </p>
        <div className="flow-grid flow-pool">
          {winners.map((w, i) => (
            <span key={i} data-live={w === 0}>
              {'ABCD'[w]}
            </span>
          ))}
        </div>
        <p className="sys-caption">
          A’s lead over the runner-up starts at {fmt(gaps[0])} for token 1 and
          ends at {fmt(gaps[11])} for token 12. The penalty subtracts {bias}{' '}
          from A’s share for selection only.
        </p>
      </div>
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
      <div>
        <p className="sys-caption">
          One square per expert · {k} selected (R), {shared} shared (S), {n - k}{' '}
          idle (–)
        </p>
        <div className="flow-grid flow-pool">
          {seq(shared).map((i) => (
            <span key={'S' + i} data-used>
              S
            </span>
          ))}
          {seq(n).map((i) => (
            <span key={i} data-live={i < k}>
              {i < k ? 'R' : '–'}
            </span>
          ))}
        </div>
      </div>
      <Bars
        names={['Stored · M', 'Active · M']}
        values={[r.stored, r.active]}
      />
      <Result>
        Store 20M common weights + ({n} routed + {shared} shared) × 10M ={' '}
        {r.stored}M. <br />
        Use 20M + ({k} selected + {shared} shared) × 10M ={' '}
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
      <div className="flow-layers">
        <span>One vector · 4,096 numbers</span>
        <b>↓ Project once to {width.toLocaleString('en-US')}</b>
        <span>
          {k} remote {k === 1 ? 'expert' : 'experts'} · each receives{' '}
          {width.toLocaleString('en-US')} numbers and returns as many
        </span>
        <b>↓ Mix, then project once to 4,096</b>
      </div>
      <p className="sys-caption">
        Dispatch and return · {k} × 2 trips × {width.toLocaleString('en-US')}{' '}
        numbers × 2 bytes ÷ 1,024 bytes per KiB
      </p>
      <Bars
        names={['Full', 'Latent']}
        values={[r.plainBytes / 1024, r.latentBytes / 1024]}
      />
      <p className="sys-caption">
        Matrix work · millions of multiply-and-add pairs. Each expert uses three
        matrices with 1,024 hidden features. At reduced width, count {k} × 3 ×{' '}
        {width} × 1,024 pairs for the experts and 2 × 4,096 × {width} for the
        conversions.
      </p>
      <Bars
        names={['Full', 'Latent']}
        values={[r.plainMacs / 1e6, r.latentMacs / 1e6]}
      />
      <Result>
        Send {(100 * r.latentBytes) / r.plainBytes}% of the original payload.
        Projection work is <strong>{fmt(r.latentMacs / r.plainMacs)}×</strong>{' '}
        the original, including {fmt((2 * 4096 * width) / 1e6)} million
        multiply-and-add pairs to enter and leave the latent space.{' '}
        {r.latentMacs < r.plainMacs
          ? 'Sharing these conversions across enough narrow experts pays off in this count.'
          : r.latentMacs === r.plainMacs
            ? 'The savings exactly cover those conversions.'
            : 'Work saved inside the experts falls short of that cost.'}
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
        'A feed-forward network transforms every token. Could we store four such networks, called experts, but pay to run just two? A small router reads the token vector and predicts one score per expert. These raw scores, or logits, can be negative. Try a closer race here. A and B start tied, and only A’s score can change.',
      tryThis:
        'Set Experts per token to 1. Move A just below B’s score of 1. Then allow two experts and compare the output.',
      Lab: Route,
      caption:
        'The links show who runs. The percentages on the right are weights after selection. We fixed A, B, C and D’s responses at −2, 3, 1 and 4. Ties favour earlier letters.',
      takeaway:
        'Soft scores can lead to a hard switch in computation. The selected experts share the output according to their relative weights.',
      explain: 'Why renormalise?',
      deeper: (
        <p>
          A common router learns one vector per expert. Its dot product with the
          token representation gives the expert’s logit s. Softmax turns those
          logits into shares p. Keep the k highest in a set K.
          <Equation>{String.raw`p_i=\frac{e^{s_i}}{\sum_j e^{s_j}}`}</Equation>
          Inside K we use the following weights. Outside K the weight is zero.
          <Equation>{String.raw`w_i=\frac{p_i}{\sum_{j\in K}p_j}`}</Equation>
          This equals running softmax on just the selected logits. At k = 1 the
          sole winner has weight one. Other routers can keep the original share
          instead.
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
        'Send twelve tokens to one expert each. All prefer A. Their second choices cycle through B, C and D. If four devices run one expert each, three devices sit idle while A works. Can we redirect the tokens with the smallest preference for A?',
      tryThis:
        'Find a penalty that fills all four experts evenly. Switch to Equal. Can the same trick still work?',
      Lab: Balance,
      caption:
        'The penalty is measured in shares. A penalty of 0.1 subtracts ten percentage points. Equal gives A the same lead on all tokens. Each expert can handle three tokens per wave here.',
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
        'If every token needs a common skill, why make it compete for a slot? A shared expert runs on every token alongside those the router picked. Here each expert has ten million weights. The rest of this example layer uses twenty million more on every token.',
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
        'Remote experts need a copy of the token. Could we send fewer numbers? Each latent coordinate is a learned combination of input features. For example, [3, 1] might become one difference, 2. Experts read and return these shorter vectors. A final matrix maps their combined answer back to the original width.',
      tryThis:
        'At width 2,048 change the count from two to three. Why do bytes fall in both cases while the arithmetic only improves at three?',
      Lab: Latent,
      caption:
        'A teaching budget with model width 4,096 and gated expert hidden width 1,024. Each expert is remote. Shared local work and router costs are excluded.',
      takeaway:
        'Narrowing the routed path reduces bytes per trip. The two extra projections can cost more than they save when only a few experts run.',
      explain: 'What does the accounting include?',
      deeper: (
        <p>
          Let d = 4,096 be the original width, w the transmitted width, h =
          1,024 the middle width of each gated expert and k the number selected.
          Count one multiply and add together as one MAC. A dense expert has
          three projections, each with wh weights. Add two conversions of size
          dw for the latent path.
          <Equation>{String.raw`\mathrm{MACs}_{\rm full}=3kdh`}</Equation>
          <Equation>{String.raw`\mathrm{MACs}_{\rm latent}=3kwh+2dw`}</Equation>
          At w = 2,048 the conversions cost about 16.8 million MACs. Each expert
          saves about 6.3 million. Two savings fall short and three cover the
          cost. Actual devices may group messages. Equal width after expansion
          does not recover all the original information.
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
