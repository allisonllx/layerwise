import { useState } from 'react';
import { Lab, Range, Choice, Bars, Result, lesson, vec, fmt } from './ui';
import { depth, add, balance, streams, sum } from './model';
function Paths({ count }: { count: number }) {
  return (
    <div className="ml-sources" aria-label="Sources grouped for the depth read">
      {Array.from({ length: 6 }, (_, i) => {
        const group = i === 0 ? 0 : Math.ceil(i / count);
        return (
          <span
            key={i}
            style={{
              background: group % 2 ? 'var(--mint)' : 'var(--pale)',
              borderRadius: '5px',
            }}
          >
            {i === 0 ? 'E' : 'Δ' + i}
            <small>{i === 0 ? 'Input' : 'Block ' + group}</small>
          </span>
        );
      })}
    </div>
  );
}
function Residual({ blocks = false }: { blocks?: boolean }) {
  const [size, set] = useState(2),
    [q, turn] = useState(2),
    [scale, grow] = useState(3);
  const rows = [
    [1, 0],
    [0, 1],
    [scale, 0],
    [-1, 0],
    [0, -1],
    [1, 1],
  ];
  const r = depth(rows, [q, 1], blocks ? size : 1);
  return (
    <Lab>
      <p className="sys-caption">
        Embedding {vec(rows[0])} · five updates{' '}
        {rows.slice(1).map(vec).join(' ')}
      </p>
      <div className="ml-pair">
        <Range
          label="Depth query x"
          value={q}
          min={-3}
          max={3}
          step={0.25}
          onChange={turn}
        />
        <Range
          label="Update 2 · x"
          value={scale}
          min={1}
          max={6}
          onChange={grow}
        />
      </div>
      {blocks && (
        <Range
          label="Updates per block"
          min={1}
          max={4}
          value={size}
          onChange={set}
        />
      )}
      {blocks && <Paths count={size} />}
      <Bars
        names={r.groups.map((row, i) => (i === 0 ? 'E ' : i + ' ') + vec(row))}
        values={r.weights}
        limit={1}
        percent
      />
      <Result>
        Ordinary sum {vec(rows.reduce(add))}
        <br />
        {blocks ? 'Block' : 'Full'} AttnRes <strong>{vec(r.out)}</strong> from{' '}
        {r.groups.length} sources.
        {blocks && size > 1 && (
          <> Full uses the same query to get {vec(depth(rows, [q, 1]).out)}.</>
        )}
      </Result>
    </Lab>
  );
}
function Streams() {
  const [gain, set] = useState(1.5),
    [steps, repeat] = useState(3),
    [kind, choose] = useState('Free');
  const free = [
      [gain, 0.5],
      [0.25, 1],
    ],
    m = kind === 'Free' ? free : balance(free);
  const y = streams([1, 2], m, steps);
  return (
    <Lab>
      <Choice
        label="Residual mixer"
        options={['Free', 'Constrained']}
        value={kind}
        onChange={choose}
      />
      <Range
        label="First raw entry"
        value={gain}
        min={0.25}
        max={2}
        step={0.25}
        onChange={set}
      />
      <p>
        Rows {vec(m[0])} and {vec(m[1])}
        <br />
        Row sums {vec(m.map(sum))} · column sums {vec(add(m[0], m[1]))}
      </p>
      <Range
        label="Repeated mixes"
        min={1}
        max={6}
        value={steps}
        onChange={repeat}
      />
      <svg
        className="ml-wires"
        viewBox="0 0 350 144"
        aria-label="Two input streams mixed into two output streams. Thicker paths carry larger coefficients."
      >
        {m.map((row, i) =>
          row.map((v, j) => (
            <path
              key={i + '-' + j}
              d={
                'M66 ' +
                (30 + j * 84) +
                ' C150 ' +
                (30 + j * 84) +
                ' 200 ' +
                (30 + i * 84) +
                ' 284 ' +
                (30 + i * 84)
              }
              fill="none"
              opacity={0.72}
              stroke={j ? 'var(--accent)' : 'var(--teal)'}
              strokeWidth={v * 9}
            />
          )),
        )}
        {[1, 2].map((v, i) => (
          <g key={i} transform={'translate(0 ' + (30 + 84 * i) + ')'}>
            <rect
              x="4"
              y="-21"
              width="64"
              height="42"
              fill={i ? 'var(--pale)' : 'var(--mint)'}
              rx="8"
            />
            <text x="36" textAnchor="middle" y="5">
              {i ? 'B' : 'A'} · {v}
            </text>
            <rect
              x="282"
              y="-21"
              width="64"
              height="42"
              fill="var(--wash)"
              rx="8"
            />
            <text x="314" textAnchor="middle" y="5">
              {fmt(streams([1, 2], m, 1)[i])}
            </text>
          </g>
        ))}
      </svg>
      <p className="sys-caption">
        One mix, left to right. Thicker lines carry larger coefficients. The
        bars below repeat that mix {steps} times.
      </p>
      <Bars
        names={['Start A', 'Start B', 'After A', 'After B']}
        values={[1, 2, ...y]}
      />
      <Result>
        The mean starts at 1.5 and ends at <strong>{fmt(sum(y) / 2)}</strong>.{' '}
        {kind === 'Free'
          ? 'Check both sets of sums.'
          : 'Each output is a convex combination and total mass is conserved.'}
      </Result>
    </Lab>
  );
}
export default lesson(
  [
    {
      id: 'residual',
      label: 'Attention Residuals',
      title: (
        <>
          Who gets heard <em>at depth?</em>
        </>
      ),
      intro:
        'Whether a block uses one network or several experts, its update usually joins a running sum. Suppose a late layer wants to revisit a faint early signal. Attention Residuals (AttnRes) lets it score earlier outputs at the same token position.',
      tryThis:
        'Increase update 2 from 3 to 6. Why does the result change while its weight barely moves? Set the query to −3 and try again.',
      Lab: Residual,
      caption:
        'E is the input embedding. Each bar is the softmax weight of one source. The updates stay fixed so we can isolate the read.',
      takeaway:
        'The query scores directions using normalised keys. The values retain their original scale. A source can matter through either its weight or its magnitude.',
      explain: 'Which dimension gets attention?',
      deeper: (
        <p>
          For one token the learned query [x, 1] scores each earlier output hᵢ
          with qᵀ RMSNorm(hᵢ). Softmax runs over depth. The weighted sum uses
          raw hᵢ. Ordinary residual addition gives coefficient one to every
          fixed update. A network trained with different connections would also
          learn different updates.
        </p>
      ),
    },
    {
      id: 'blocks',
      label: 'Block AttnRes',
      title: (
        <>
          Can we keep <em>fewer sources?</em>
        </>
      ),
      intro:
        'Reading every earlier update at every layer creates a growing list of sources. Block AttnRes adds nearby updates first. A layer can then attend to completed blocks and the current partial sum.',
      tryThis:
        'Set the block size to one. Then group three updates. Lower update 2 until it cancels update 3. Can the query recover either separately?',
      Lab: () => <Residual blocks />,
      caption:
        'The embedding stays separate. Consecutive updates form blocks. The last group includes whatever has accumulated so far.',
      takeaway:
        'Grouping reduces the number of vectors to read, but a query can no longer separate contributions inside one sum.',
      explain: 'How does the cost grow?',
      deeper: (
        <p>
          At depth L the full read uses L prior sources plus the embedding in
          this counting convention. Grouping B updates gives ⌈L/B⌉ groups plus
          the embedding. Summed over depth, full scoring grows quadratically. A
          fixed block size reduces its coefficient. Training and inference also
          need to move and retain those representations.
        </p>
      ),
    },
    {
      id: 'streams',
      label: 'Hyper-Connections',
      title: (
        <>
          What if there are <em>several paths?</em>
        </>
      ),
      intro:
        'Could we keep several paths open without saving a list of updates? Hyper-Connections mix parallel residual streams before each layer reads and updates them. Isolate the mixer here. The constrained version makes each row and each column of weights sum to one.',
      tryThis:
        'Repeat six times. Switch to Constrained without changing the raw entry. Watch what happens to the mean and to the gap between streams.',
      Lab: Streams,
      caption:
        'Two scalar streams. The same positive mixer repeats at every step with branch updates switched off. All calculations use unrounded entries.',
      takeaway:
        'A doubly stochastic mixer preserves the mean across streams. It can still wash out differences. The guarantee covers the residual mixer alone.',
      explain: 'What does manifold-constrained mean?',
      deeper: (
        <p>
          mHC restricts the residual mixing matrix to nonnegative entries with
          every row and column summing to one. Rows make convex combinations and
          column sums preserve the total. Sinkhorn normalisation alternates row
          and column scaling. For positive rows [a,b], [c,d], the exact
          two-stream limit has diagonal √(ad)/(√(ad)+√(bc)) and off-diagonal one
          minus that. Real mixers can vary with the token and layer.
        </p>
      ),
    },
  ],
  <p>
    Moonshot’s Kimi K3 uses Block AttnRes. The full version here is the research
    comparison from the Attention Residuals paper. Hyper-Connections proposed
    multiple streams. DeepSeek-V4 uses the manifold-constrained variant (mHC).
    Our mixer omits the learned branch gates.
  </p>,
  [
    ['Attention Residuals · block implementation', '2603.15031'],
    ['Kimi K3 · §2.2', '2607.24653'],
    ['Hyper-Connections', '2409.19606'],
    ['Manifold-Constrained Hyper-Connections', '2512.24880'],
    [
      'DeepSeek-V4 implementation',
      'https://huggingface.co/docs/transformers/model_doc/deepseek_v4',
    ],
  ],
);
