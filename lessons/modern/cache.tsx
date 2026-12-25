/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import { Lab, Range, Choice, Result, Bars, lesson, fmt, vec } from './ui';
import {
  kv,
  seq,
  latentScores,
  encodeKV,
  keyProjection,
  valueProjection,
  downProjection,
} from './model';
import { Equation } from '../../components/equation';
import './order.css';
function Groups() {
  const [mode, choose] = useState('MHA'),
    [n, set] = useState(4),
    [d, size] = useState('128'),
    [groups, pick] = useState('2');
  const g = mode === 'MHA' ? 8 : mode === 'MQA' ? 1 : Number(groups),
    r = kv(8, g, 1024 * n, Number(d), 32, 128, 64);
  const x = (i: number, count: number) =>
    24 + 44 * ((8 / count) * (i + 0.5) - 0.5);
  return (
    <Lab>
      <Choice
        label="Sharing pattern"
        options={['MHA', 'MQA', 'GQA']}
        value={mode}
        onChange={choose}
      />
      {mode === 'GQA' && (
        <Choice
          label="KV heads"
          options={['2', '4']}
          value={groups}
          onChange={pick}
        />
      )}
      <div>
        <p className="sys-caption">
          Top · eight queries. Follow each line down to the keys and values it
          reads.
        </p>
        <svg
          className="ml-wires"
          viewBox="0 0 356 135"
          aria-label={
            'Each of ' +
            g +
            ' key and value heads serves ' +
            8 / g +
            ' query heads'
          }
        >
          {r.mapping.map((j, i) => (
            <g key={i}>
              <path
                d={'M' + x(i, 8) + ' 29L' + x(j, g) + ' 105'}
                stroke={j % 2 ? 'var(--accent)' : 'var(--teal)'}
                strokeWidth="2"
              />
              <rect
                x={x(i, 8) - 18}
                y="2"
                width="36"
                height="28"
                fill="var(--wash)"
                rx="6"
              />
              <text x={x(i, 8)} y="21" textAnchor="middle">
                Q{i}
              </text>
            </g>
          ))}
          {seq(g).map((j) => (
            <g key={j}>
              <rect
                x={x(j, g) - 21}
                y="100"
                width="42"
                height="30"
                rx="6"
                fill={j % 2 ? 'var(--pale)' : 'var(--mint)'}
              />
              <text x={x(j, g)} y="120" textAnchor="middle">
                KV{j}
              </text>
            </g>
          ))}
        </svg>
        <div>
          {8 / g} {g === 8 ? 'query per KV head' : 'queries per KV head'} · {g}{' '}
          × {d} key coordinates and as many value coordinates per token in one
          layer.
        </div>
      </div>
      <div className="ml-pair">
        <Choice
          label="Head width"
          options={['64', '128']}
          value={d}
          onChange={size}
        />
        <Range
          label="Tokens × 1,024"
          min={1}
          max={16}
          value={n}
          onChange={set}
        />
      </div>
      <div>
        <p className="sys-caption">
          One sequence · 32 layers · 2 bytes per number
        </p>
        <Bars
          names={
            mode === 'MHA' ? ['MHA · MiB'] : ['MHA · MiB', mode + ' · MiB']
          }
          values={
            mode === 'MHA'
              ? [r.mha / 2 ** 20]
              : [r.mha / 2 ** 20, r.grouped / 2 ** 20]
          }
        />
      </div>

      <Result>
        {mode} stores <strong>{fmt((100 * g) / 8)}%</strong> of the original
        bytes. Each query still compares with {1024 * n} keys at the last
        position.
      </Result>
      <details>
        <summary>Check the storage calculation</summary>
        One sequence. K and V each have shape [1, {g}, {n * 1024}, {d}] in
        batch, head, token, width order.
        <Equation>{String.raw`\frac{2\times ${g}\times ${n * 1024}\times ${d}\times32\times2}{2^{20}}`}</Equation>
        The first 2 counts K and V, 32 counts layers and the last 2 counts bytes
        per number. Divide by 2²⁰ bytes per MiB to get {r.grouped / 2 ** 20}{' '}
        MiB.
      </details>
    </Lab>
  );
}
const matrix = (rows: number[][]) =>
  String.raw`\begin{bmatrix}${rows.map((row) => row.join('&')).join('\\\\')}\end{bmatrix}`;
const column = (v: number[]) => matrix(v.map((x) => [x]));
function Latent() {
  const [a, set] = useState(2),
    [b, move] = useState(0);
  const h = [a, b, 1],
    { c, key, value } = encodeKV(h);
  return (
    <Lab>
      <div>
        <b>Old token · three hidden coordinates</b>
        <p className="sys-caption">
          The first two can vary. The third stays at 1.
        </p>
      </div>
      <div className="ml-pair">
        <Range
          label="First coordinate"
          min={-2}
          max={2}
          value={a}
          onChange={set}
        />
        <Range
          label="Second coordinate"
          min={-2}
          max={2}
          value={b}
          onChange={move}
        />
      </div>
      <div className="ord-flow">
        <div>Compress · add the first two, copy the third</div>
        <Equation>{String.raw`${matrix(downProjection)}${column(h)}=${column(c)}`}</Equation>
        <b>↓ Cache just {vec(c)} for content ↓</b>
        <div className="ord-fork">
          {[
            ['Key', keyProjection, key],
            ['Value', valueProjection, value],
          ].map(([name, M, v]) => (
            <div key={String(name)}>
              <b>{String(name)}</b>
              <Equation>{String.raw`${matrix(M as number[][])}${column(c)}=${column(v as number[])}`}</Equation>
            </div>
          ))}
        </div>
      </div>
      <Result>
        The first key coordinate is {c[0]} + 2 × {c[1]} ={' '}
        <strong>{key[0]}</strong>. Any inputs whose first two coordinates sum to{' '}
        {c[0]} give this same key and value here.
      </Result>
    </Lab>
  );
}
function Absorption() {
  const [x, edit] = useState(2),
    [y, change] = useState(-1);
  const c = [x, 1],
    q = [1, y, 2],
    r = latentScores(q, keyProjection, c);
  const transposed = c.map((_, i) => keyProjection.map((row) => row[i]));
  return (
    <Lab>
      <div className="ml-pair">
        <div>
          <Range label="Latent x" value={x} onChange={edit} min={-3} max={3} />
          <b>Cached c = {vec(c)}</b>
        </div>
        <div>
          <Range label="Query y" value={y} onChange={change} min={-3} max={3} />
          <b>New q = {vec(q)}</b>
        </div>
      </div>
      <div className="ord-routes">
        <div>
          <b>Expand each old key</b>
          <Equation>{String.raw`${matrix(keyProjection)}${column(c)}=${column(r.key)}`}</Equation>
          {vec(q)} · {vec(r.key)} = <b>{r.expanded}</b>
        </div>
        <div>
          <b>Transform the query once</b>
          <Equation>{String.raw`${matrix(transposed)}${column(q)}=${column(r.absorbed)}`}</Equation>
          {vec(r.absorbed)} · {vec(c)} = <b>{r.compressed}</b>
        </div>
      </div>
      <Result>
        Same content score · <strong>{r.compressed}</strong>. The transformed
        query {vec(r.absorbed)} works for every cached vector in this head.
      </Result>
      <details>
        <summary>Multiply matching coordinates</summary>
        <p>
          {q.map((v, j) => `(${v} × ${r.key[j]})`).join(' + ')} = {r.expanded}
        </p>
        <p>
          {r.absorbed.map((v, j) => `(${v} × ${c[j]})`).join(' + ')} ={' '}
          {r.compressed}
        </p>
      </details>
    </Lab>
  );
}
function Packing() {
  const [rank, set] = useState(128),
    [n, tokens] = useState(4);
  const cache = kv(8, 2, 1024 * n, 128, 32, rank, 64);
  return (
    <Lab>
      <div>
        <b>Stored for each old token · one layer</b>
        <table className="ord-data">
          <thead>
            <tr>
              <th>Method</th>
              <th>Contents</th>
              <th>Numbers</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>MHA</th>
              <td>8 × (128 K + 128 V)</td>
              <td>2,048</td>
            </tr>
            <tr>
              <th>GQA</th>
              <td>2 × (128 K + 128 V)</td>
              <td>512</td>
            </tr>
            <tr>
              <th>MLA</th>
              <td>{rank} latent + 64 rotary</td>
              <td>{rank + 64}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <Range
        label="MLA latent width"
        value={rank}
        min={64}
        max={640}
        step={64}
        onChange={set}
      />
      <Range
        label="Tokens × 1,024"
        value={n}
        min={1}
        max={16}
        onChange={tokens}
      />
      <div>
        <p className="sys-caption">
          One sequence · 32 layers · 2 bytes per number
        </p>
        <Bars
          names={['MHA · MiB', 'GQA · MiB', 'MLA · MiB']}
          values={[cache.mha, cache.grouped, cache.mla].map((v) => v / 2 ** 20)}
        />
      </div>
      <Result>
        {rank + 64} × {1024 * n} × 32 × 2 bytes ={' '}
        <strong>{cache.mla / 2 ** 20} MiB</strong>. MLA now takes{' '}
        {cache.mla === cache.grouped
          ? 'as much space as'
          : cache.mla < cache.grouped
            ? 'less space than'
            : 'more space than'}{' '}
        two-head GQA.
      </Result>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'groups',
      label: 'Sharing heads',
      title: (
        <>
          Eight questions. <em>How many keys?</em>
        </>
      ),
      intro:
        'Each time a model writes another token, every attention head sends a query to match old keys and mix their values. Saving keys and values avoids recomputing them. But this KV cache grows with every token, every layer and every conversation.',
      tryThis:
        'Start with one set per head (MHA). Try one set for everyone (MQA), then share in groups (GQA). Which wires merge? Double the prompt length.',
      Lab: Groups,
      caption:
        'Multi-head attention, multi-query attention and grouped-query attention are different model designs. The lines show sharing within one layer. Each colour change separates adjacent groups.',
      takeaway:
        'Sharing reduces the growing cache but forces several heads to use identical keys and values. Can we share something smaller while still letting each head build its own?',
      explain: 'What else changes when heads share?',
      deeper: (
        <>
          <p>
            Let <i>H</i> count queries per token and <i>G</i> count sets of keys
            and values. For one sequence of <i>T</i> tokens, <i>L</i> layers and
            width <i>d</i>, the two tensors together contain
          </p>
          <Equation>{String.raw`2\,L\,T\,G\,d\quad\text{numbers}`}</Equation>
          <p>
            All <i>H</i> heads still compute their own attention weights. During
            prefill each head has a logical <i>T</i> by <i>T</i> score matrix.
            Single-token decoding needs just one new row per head. Kernel reuse
            determines how much data actually moves.
          </p>
        </>
      ),
    },
    {
      id: 'latent',
      label: 'Latent attention',
      title: (
        <>
          Can a key and a value <em>share a recipe?</em>
        </>
      ),
      intro:
        'Multi-Head Latent Attention (MLA) turns a token’s hidden state into a short list called a latent vector. Each head learns its own matrices to expand that shared list into a content key and a value. Follow one old token through one head.',
      tryThis:
        'Multiply each matrix row by the column beside it and add the products. Then change the first two coordinates from 2 and 0 to 1 and 1. What information did we lose?',
      Lab: Latent,
      caption:
        'Illustrative matrices stand in for learned projections. In this content-only example three numbers become two. The six expanded numbers show what a head could reconstruct.',
      takeaway:
        'Compression can erase distinctions. Even if training finds a useful representation, rebuilding every key and value each time a token arrives could be expensive.',
      explain: 'Where does the query come from?',
      deeper: (
        <>
          <p>
            The hidden state of the new token goes through its own query
            projection. The latent vector here belongs to an earlier token. In
            DeepSeek-V2 the new query can also pass through a low-rank
            projection, but it does not need to stay in the KV cache.
          </p>
          <p>
            The toy projection illustrates a bottleneck. A trained MLA model
            learns what to keep jointly with its attention heads. It cannot in
            general recreate an arbitrary full-size model’s keys.
          </p>
        </>
      ),
    },
    {
      id: 'absorption',
      label: 'Matrix absorption',
      title: (
        <>
          Do the work <em>once per query</em>
        </>
      ),
      intro:
        'To compare a new query with a thousand old tokens, we could expand a thousand keys. Instead turn the key matrix sideways, swapping rows and columns. Apply that transpose to the query once, then compare directly with each cached latent.',
      tryThis:
        'The old latent’s first coordinate is x. Change it and watch the expanded key. Then change y, the second coordinate of the new query. Which calculation can be reused across old tokens?',
      Lab: Absorption,
      caption:
        'Both routes use the same key projection and the same dot product rule. We isolate the content score before adding position or scaling.',
      takeaway:
        'The two routes agree exactly. This equivalence relies on the same projection working at every slot. What happens if each old key also needs its own rotation?',
      explain: 'Can we skip expanding the values too?',
      deeper: (
        <>
          <p>
            Write the key matrix as <i>U</i>. Transposing moves the projection
            to the other side of the dot product. Inference code can combine it
            with the query projection. This is matrix absorption.
          </p>
          <Equation>{String.raw`q^\top(Uc)=(U^\top q)^\top c`}</Equation>
          <p>
            For the value matrix <i>V</i>, a head can mix latents using
            attention weights <i>a</i> before projecting the result. Its value
            matrix can also be combined with its output projection.
          </p>
          <Equation>{String.raw`\sum_j a_j(Vc_j)=V\!\left(\sum_j a_j c_j\right)`}</Equation>
        </>
      ),
    },
    {
      id: 'packing',
      label: 'The MLA cache',
      title: (
        <>
          Where do we keep <em>position?</em>
        </>
      ),
      intro:
        'If we rotate every expanded key by its own position, each slot needs a different transformation. One transformed query can no longer do the whole job. DeepSeek keeps the content calculation separate and adds a second match against a shared rotary key.',
      tryThis:
        'Return to eight heads and 4,096 tokens. Increase the latent width. At what width does the extra rotary key erase the saving over GQA?',
      Lab: Packing,
      caption:
        'Illustrative widths for compressed decoding. The 64 rotary coordinates are cached once per token per layer. The count excludes weights, temporary tensors and allocator overhead.',
      takeaway:
        'The break-even width is 512 − 64 = 448 here. A compact cache can still be expensive to read if every query scans every token. Next we’ll restrict which tokens can interact.',
      explain: 'How do the two matches combine?',
      deeper: (
        <>
          <p>
            For an old token <i>j</i>, combine its latent content score with a
            dot product between the rotated query and key, marked R.
          </p>
          <Equation>{String.raw`s_j=(U^\top q)^\top c_j+(q^R)^\top k^R_j`}</Equation>
          <p>
            Before softmax, divide this sum by the square root of the combined
            content and rotary head widths. Each head has its own rotary query.
            A shared rotary key suffices for all heads. A wide latent can make
            the content dot product more costly even when it saves memory.
          </p>
        </>
      ),
    },
  ],

  <p>
    MQA and GQA are deployed design choices. Larger Llama 2 variants use GQA.
    DeepSeek-V2 and V3 use MLA. Compare the storage estimates with the{' '}
    <a href="/systems/inference#memory">inference cache experiment</a> and the{' '}
    <a href="/systems/sandbox#hardware">server sandbox</a>, which models GQA.
  </p>,
  [
    ['Multi-query attention', '1911.02150'],
    ['Grouped-query attention', '2305.13245'],
    ['Llama 2', '2307.09288'],
    ['DeepSeek-V2 · MLA', '2405.04434'],
    ['DeepSeek-V3', '2412.19437'],
  ],
);
