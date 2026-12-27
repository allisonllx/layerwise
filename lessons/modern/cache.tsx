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
import type { Story } from '../systems/types';
import type { Question } from '../../components/prediction';
import {
  queryMatrix,
  directKey,
  directValue,
  current,
  readMira,
} from './cache-model';
import './order.css';
import './cache-reach.css';

export const story: Story = {
  title: (
    <>
      How often should we <em>read Mira?</em>
    </>
  ),
  setup:
    'A model starts with “Mira waits” and writes four more words, one at a time. Each step needs the same two lists of numbers for Mira. You have room to keep one word’s lists. How would you spend it?',
  options: ['Rebuild Mira at each step', 'Keep Mira’s two lists'],
  responses: [
    'That leaves the space free. But the four steps repeat the same calculation. In this model Mira can see only herself and the words before her, so adding words later can’t change her lists.',
    'One calculation serves all four steps. In this model new words can read Mira, but Mira can’t read them. Her lists stay the same. What will it cost to do this for every word?',
  ],
  Visual: ({ choice }) => (
    <div className="kv-scene">
      <b>Mira waits …</b>
      <div className="kv-steps">
        {['at', 'the', 'train', 'station'].map((word, i) => (
          <div key={word}>
            <span>{word}</span>
            <span data-reuse={choice === 1 && i > 0}>
              {choice === null
                ? '?'
                : choice === 1 && i > 0
                  ? 'Reuse'
                  : 'Build'}
            </span>
          </div>
        ))}
      </div>
      <p>
        {choice === null
          ? 'Each word needs Mira’s numbers.'
          : choice === 1
            ? '1 calculation · 3 reads from memory'
            : '4 calculations · no saved lists'}
      </p>
    </div>
  ),
};

export const transfer: Question = [
  'A different model stores 4 pairs of keys and values, each vector 64 numbers wide. A latent needs 480 numbers plus a 64-number rotary key. Which cache is smaller?',
  ['Grouped keys and values', 'Latent and rotary key', 'Same size'],
  0,
  'The grouped cache uses 4 × 2 × 64 = 512 numbers. The latent alone looks smaller, but its separate position key brings the total to 544 per token per layer.',
];

const percent = (v: number) => (100 * v).toFixed(1) + '%';
function Shares({ scaled, weights }: { scaled: number[]; weights: number[] }) {
  const [a, b] = scaled.map(fmt);
  const total = fmt(scaled.map(Math.exp).reduce((x, y) => x + y));
  return (
    <p className="sys-caption">
      Softmax gives each word its share of the total. Here exp({a}) + exp({b}) ≈{' '}
      {total}.<br />
      Mira · exp({a}) ÷ {total} ≈ <b>{percent(weights[0])}</b>
      <br />
      waits · exp({b}) ÷ {total} ≈ <b>{percent(weights[1])}</b>
    </p>
  );
}
function Read() {
  const [a, edit] = useState(2);
  const [object, choose] = useState('Key');
  const { h, q, tokens, scores, scaled, weights, output } = readMira(a, -1);
  const query = object === 'Query';
  const input = query ? current : h;
  const M = query ? queryMatrix : object === 'Key' ? directKey : directValue;
  const result = query ? q : object === 'Key' ? tokens[0].key : tokens[0].value;
  return (
    <Lab>
      <div>
        <b>Mira waits</b>
        <p>
          Mira’s hidden state is {vec(h)}. Keep “waits” fixed at {vec(current)}.
          These three-number examples stand in for the layer’s inputs.
        </p>
      </div>
      <Range
        label="Mira’s first coordinate"
        min={-2}
        max={2}
        value={a}
        onChange={edit}
      />
      <div>
        <Choice
          label="Inspect a projection"
          options={['Key', 'Value', 'Query']}
          value={object}
          onChange={choose}
        />
        <p className="sys-caption">
          3 × 3 weights × {query ? 'waits' : 'Mira'} → {object.toLowerCase()} ·
          multiply along each row and add
        </p>
        <Equation>{matrix(M) + column(input) + '=' + column(result)}</Equation>
        <p>
          The first row gives the first {object.toLowerCase()} coordinate.{' '}
          {M[0]
            .map(
              (v, i) =>
                v +
                ' × ' +
                (input[i] < 0 ? '(−' + Math.abs(input[i]) + ')' : input[i]),
            )
            .join(' + ')}{' '}
          = <b>{result[0]}</b>.
        </p>
      </div>
      <div>
        <b>“waits” asks with q = {vec(q)}</b>
        <p>
          Multiply matching coordinates and add. For Mira that gives 1 × (
          {tokens[0].key[0]}) + (−1) × (−1) + 2 × ({tokens[0].key[2]}) ={' '}
          <b>{scores[0]}</b>.
        </p>
        <table className="ord-data">
          <thead>
            <tr>
              <th>Token</th>
              <th>Key</th>
              <th>Score</th>
              <th>÷ √3</th>
              <th>Weight</th>
            </tr>
          </thead>
          <tbody>
            {tokens.map(({ key }, i) => (
              <tr key={i}>
                <th>{i ? 'waits' : 'Mira'}</th>
                <td>{vec(key)}</td>
                <td>{scores[i]}</td>
                <td>{fmt(scaled[i])}</td>
                <td>{percent(weights[i])}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="sys-caption">
          Each key has three coordinates, so divide by √3 to keep scores in
          check. Use exp(x), the number e raised to x, to turn each scaled score
          into a positive number.
        </p>
        <Shares scaled={scaled} weights={weights} />
      </div>
      <Result>
        Mix the values in those proportions.
        <br />
        {percent(weights[0])} of {vec(tokens[0].value)} + {percent(weights[1])}{' '}
        of {vec(tokens[1].value)} gives <strong>{vec(output)}</strong> after
        rounding.{' '}
        {scores[0] === scores[1]
          ? 'A tie splits the weight evenly.'
          : scores[0] > scores[1]
            ? 'Mira gets more weight.'
            : '“waits” puts more weight on itself.'}
      </Result>
    </Lab>
  );
}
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
      <p className="sys-caption">
        Each wire connects one query to its store of keys and values. Head width
        counts numbers per vector. Keep it fixed to isolate sharing.
      </p>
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
    [b, move] = useState(-1);
  const { h, q, tokens, scores, scaled, weights, output } = readMira(
    a,
    b,
    true,
  );
  const standard = readMira(a, b);
  const { c, key, value } = encodeKV(h);
  return (
    <Lab>
      <div>
        <b>Mira’s hidden state h = {vec(h)}</b>
        <p className="sys-caption">
          An illustrative 3 × 1 column from the layer below. Change the first
          two coordinates. The last stays at 1.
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
        <b>Compress once · c = D h</b>
        <p>
          Each row of the 2 × 3 matrix D makes one number. Add the first two
          inputs, then copy the third.
        </p>
        <Equation>
          {matrix(downProjection) + column(h) + '=' + column(c)}
        </Equation>
        <b>Store c = {vec(c)} for all heads</b>
        <p>
          When “waits” arrives, this head can use two 3 × 2 matrices to expand
          Mira’s saved numbers.
        </p>
        <div className="ord-fork">
          <div>
            <b>Key · k = U c</b>
            <Equation>
              {matrix(keyProjection) + column(c) + '=' + column(key)}
            </Equation>
          </div>
          <div>
            <b>Value · v = V c</b>
            <Equation>
              {matrix(valueProjection) + column(c) + '=' + column(value)}
            </Equation>
          </div>
        </div>
        <p className="sys-caption">
          The top row of U gives {c[0]} + 2 × {c[1]} = {key[0]}.
        </p>
      </div>
      <div>
        <b>Compare one head · same query {vec(q)}</b>
        <table className="ord-data">
          <thead>
            <tr>
              <th>Mira</th>
              <th>Standard</th>
              <th>Latent</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>Cached</th>
              <td>k, v · 6</td>
              <td>c · 2</td>
            </tr>
            <tr>
              <th>Key</th>
              <td>{vec(standard.tokens[0].key)}</td>
              <td>{vec(key)}</td>
            </tr>
            <tr>
              <th>Value</th>
              <td>{vec(standard.tokens[0].value)}</td>
              <td>{vec(value)}</td>
            </tr>
            <tr>
              <th>Weight</th>
              <td>{percent(standard.weights[0])}</td>
              <td>{percent(weights[0])}</td>
            </tr>
          </tbody>
        </table>
        <p>
          “waits” uses the same matrices on {vec(current)} to get its own key{' '}
          {vec(tokens[1].key)} and value {vec(tokens[1].value)}. The query
          scores Mira at {scores[0]} and “waits” at {scores[1]}. Divide both by
          √3.
        </p>
        <Shares scaled={scaled} weights={weights} />
      </div>
      <Result>
        Mixing {vec(value)} with {vec(tokens[1].value)} using the unrounded
        weights gives <strong>{vec(output)}</strong>, shown to three decimal
        places. Any first two inputs that add to {c[0]} give that same result
        here.
      </Result>
    </Lab>
  );
}
function Absorption() {
  const [x, edit] = useState(1),
    [y, change] = useState(-1);
  const c = [x, 1],
    q = [1, y, 2],
    r = latentScores(q, keyProjection, c);
  const [edited, mark] = useState(0);
  const transposed = c.map((_, i) => keyProjection.map((row) => row[i]));
  return (
    <Lab>
      <div>
        <b>One old token, one new query</b>
        <p>
          x edits only the first entry of Mira’s stored pair. y edits only the
          second entry of the query from “waits”. Keep all other entries and the
          key matrix U fixed to isolate each effect.
        </p>
      </div>
      <div className="ml-pair">
        <div>
          <Range
            label="Latent x"
            value={x}
            onChange={(v) => {
              edit(v);
              mark(0);
            }}
            min={-3}
            max={3}
          />
          <b>
            Cached c = [
            <span className="kv-coordinate" data-focus={edited === 0}>
              {x}
            </span>
            , 1]
          </b>
        </div>
        <div>
          <Range
            label="Query y"
            value={y}
            onChange={(v) => {
              change(v);
              mark(1);
            }}
            min={-3}
            max={3}
          />
          <b>
            New q = [1,{' '}
            <span className="kv-coordinate" data-focus={edited === 1}>
              {y}
            </span>
            , 2]
          </b>
        </div>
      </div>
      <p>
        Both routes multiply a query coordinate, a matrix entry and a latent
        coordinate. Only the grouping changes.
      </p>
      <div className="ord-routes">
        <div>
          <b>First build k = U c</b>
          <Equation>
            {matrix(keyProjection) + column(c) + '=' + column(r.key)}
          </Equation>
          <p>Score q against k</p>
          <span data-focus={edited === 1}>{vec(q)}</span> ·{' '}
          <span data-focus={edited === 0}>{vec(r.key)}</span> ={' '}
          <b>{r.expanded}</b>
        </div>
        <div>
          <b>First build q′ = Uᵀ q</b>
          <Equation>
            {matrix(transposed) + column(q) + '=' + column(r.absorbed)}
          </Equation>
          <p>Score q′ against c</p>
          <span data-focus={edited === 1}>{vec(r.absorbed)}</span> ·{' '}
          <span data-focus={edited === 0}>{vec(c)}</span> ={' '}
          <b>{r.compressed}</b>
        </div>
      </div>
      <Result>
        Both scores equal <strong>{r.compressed}</strong>.{' '}
        {edited === 0
          ? 'Changing x changes the key. The transformed query stays fixed.'
          : 'Changing y changes the transformed query. Mira’s key stays fixed.'}{' '}
        With 1,000 saved pairs we can apply Uᵀ once to this query and skip 1,000
        key expansions. We still need 1,000 comparisons.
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
      id: 'read',
      label: 'One attention head',
      title: (
        <>
          What does “waits” <em>read from Mira?</em>
        </>
      ),
      intro:
        'Each word enters a layer with a list of numbers, its hidden state. It starts with a token embedding. Later layers have already mixed in context. An attention head uses three learned matrices to turn those states into a query (what to look for), keys (what to match) and values (what to pass on).',
      tryThis:
        'Inspect Mira’s key and value, then the query from “waits”. Which one stays fixed as you change Mira’s first number? Can you split the attention evenly?',
      Lab: Read,
      caption:
        'Two tokens, one head, no positional terms. These weights were chosen for easy arithmetic. The output is a vector for “waits”, before the rest of the layer processes it.',
      takeaway:
        'The next word will bring its own query. We can save Mira’s key and value for it. That saved collection is the KV cache. But what if eight heads each need their own collection?',
      explain: 'Which numbers does training change?',
      deeper: (
        <>
          <p>
            Training adjusts the embedding table and projection matrices to
            improve next-token predictions. The matrices stay fixed while
            generating text. The vectors they produce are activations, computed
            for this input. Each head applies its own matrices to every token,
            including “waits” itself.
          </p>
          <p>
            For Mira’s attention weight, call the two scaled scores a and b in
            reading order. Softmax gives Mira exp(a) ÷ (exp(a) + exp(b)). The
            weights add to one. They describe this mixture, without telling us
            how well the model understood the sentence.
          </p>
        </>
      ),
    },
    {
      id: 'groups',
      label: 'Sharing heads',
      title: (
        <>
          Eight questions. <em>How many keys?</em>
        </>
      ),
      intro:
        'Scale up from “Mira waits” to 4,096 tokens. With eight heads, we could save eight keys and eight values per token in every layer. Or several heads could share a set. Their queries could still put different weights on Mira.',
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
        'Instead of asking heads to share Mira’s entire key and value, let them share two numbers called a latent vector. In Multi-Head Latent Attention (MLA), training learns a common compression matrix D and separate expansion matrices U and V for each head. These stay fixed while Mira’s numbers depend on the input.',
      tryThis:
        'Change Mira’s first two coordinates from 2 and −1 to 1 and 0. Why does the original output return even though her hidden state changed?',
      Lab: Latent,
      caption:
        'We chose the standard matrices to equal U × D and V × D. That guarantees a match here. Real training has to discover what to preserve. We’ll account for position separately.',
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
        'Normally we multiply Mira’s latent c by a matrix U to build a key, then compare that key with q. What if we did the multiplication on the query side first? Swap the rows and columns of U to get its transpose Uᵀ. It turns the three-number query into a two-number query that can read c directly.',
      tryThis:
        'Which intermediate vector changes when you edit just the saved token? Now change the query. Watch the highlighted inputs to both dot products.',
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
        'Illustrative widths for compressed decoding. The 64 extra coordinates carry position. They are cached once per token per layer. The count excludes weights, temporary tensors and allocator overhead.',
      takeaway:
        'At width 512 − 64 = 448 we break even. We can save Mira’s numbers once in several ways, but even a compact cache costs work if every new word reads the whole story. What happens if we keep only the latest words?',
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
    ['Attention Is All You Need', '1706.03762'],
    ['Multi-query attention', '1911.02150'],
    ['Grouped-query attention', '2305.13245'],
    ['Llama 2', '2307.09288'],
    ['DeepSeek-V2 · MLA', '2405.04434'],
    ['DeepSeek-V3', '2412.19437'],
  ],
);
