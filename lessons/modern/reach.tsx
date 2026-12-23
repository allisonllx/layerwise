/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import { Lab, Range, Choice, Matrix, Result, Bars, Strip, lesson } from './ui';
import { mask, seq, reach, sum, sparse } from './model';
function Window() {
  const [kind, choose] = useState('Window'),
    [w, set] = useState(3),
    [row, read] = useState(9);
  const rows = mask(
    10,
    kind === 'Full' ? 10 : w,
    kind === 'Keep first' ? 1 : 0,
  );
  return (
    <Lab>
      <Choice
        label="Allowed keys"
        options={['Full', 'Window', 'Keep first']}
        value={kind}
        onChange={choose}
      />
      <Matrix rows={rows} selected={row} />
      {kind !== 'Full' && (
        <Range
          label="Window including self"
          min={1}
          max={10}
          value={w}
          onChange={set}
        />
      )}
      <Range label="Query row" min={0} max={9} value={row} onChange={read} />
      <Result>
        Row {row} can read positions{' '}
        {seq(10)
          .filter((j) => rows[row][j])
          .join(', ')}
        . Across the prompt,{' '}
        <strong>{sum(rows.map((r) => r.filter(Boolean).length))} of 55</strong>{' '}
        causal pairs remain.
      </Result>
    </Lab>
  );
}
function Paths() {
  const [w, set] = useState(3),
    [layers, depth] = useState(2),
    [kind, choose] = useState('Local');
  const widths = seq(layers).map((i) =>
    kind === 'Full' || (kind === 'Hybrid' && i % 3 === 2) ? 12 : w,
  );
  const r = reach(12, widths);
  return (
    <Lab>
      <Choice
        label="Stack"
        options={['Local', 'Hybrid', 'Full']}
        value={kind}
        onChange={choose}
      />
      {kind !== 'Full' && (
        <Range label="Local width" value={w} min={1} max={6} onChange={set} />
      )}
      <Range label="Layers" min={1} max={6} value={layers} onChange={depth} />
      <p className="sys-caption">
        Inputs with a path to the final token, starting at layer 0
      </p>
      <div className="ml-rows">
        {r.history.map((row, i) => (
          <Strip
            key={i}
            values={seq(12).map((j) => (row[j] ? j : '·'))}
            active={row}
          />
        ))}
      </div>
      <Result>
        At layer {layers},{' '}
        <strong>{r.history[layers].filter(Boolean).length} of 12</strong> inputs
        can contribute. Computing all rows costs {r.edges} allowed pairs across
        the stack.
      </Result>
    </Lab>
  );
}
function Sparse() {
  const [strength, set] = useState(4),
    [anti, change] = useState(-4),
    [k, count] = useState(1);
  const keys = [
      [strength, 1],
      [anti, 1],
      [2, 0],
      [1, 1],
      [0, 2],
      [1, 1],
    ],
    r = sparse(keys, [1, 0], k);
  return (
    <Lab>
      <div className="ml-pair">
        <Range
          label="First key x"
          min={0}
          max={6}
          value={strength}
          onChange={set}
        />
        <Range
          label="Neighbour x"
          min={-6}
          max={3}
          value={anti}
          onChange={change}
        />
      </div>
      <Strip
        label="Individual scores · pairs form blocks A, B and C"
        values={r.scores}
        active={seq(6).map((i) => r.ids.includes(Math.floor(i / 2)))}
      />
      <Bars
        names={['A · mean', 'B · mean', 'C · mean']}
        values={r.pools}
        active={r.ids}
      />
      <Range
        label="Blocks retrieved"
        min={1}
        max={3}
        value={k}
        onChange={count}
      />
      <Result>
        Highest score (first in a tie) · {r.scores[r.best]} in block{' '}
        {'ABC'[Math.floor(r.best / 2)]}.{' '}
        <strong>
          {r.ids.includes(Math.floor(r.best / 2))
            ? 'It survives.'
            : 'Its neighbour hid it.'}
        </strong>{' '}
        Full scoring now visits {2 * k} of 6 keys, plus three summary
        comparisons.
      </Result>
    </Lab>
  );
}
export default lesson(
  [
    {
      id: 'window',
      label: 'Sliding windows',
      title: (
        <>
          Who can still <em>see word one?</em>
        </>
      ),
      intro:
        'A sentence often depends on nearby words. A sliding window keeps only recent keys and values. That saves space, until a crucial instruction falls outside the window.',
      tryThis:
        'Move the highlighted row up, then back down. Keep the first key alongside a window of three.',
      Lab: Window,
      caption:
        'Queries run down, keys run across. Coloured cells are allowed. Dots mark the selected row. Positions start at zero.',
      takeaway:
        'A fixed window of width w needs at most w local slots here and O(Tw) allowed pairs. Keeping one extra key adds at most one pair per row.',
      explain: 'Why preserve the first token?',
      deeper: (
        <p>
          StreamingLLM found that initial tokens can attract attention even when
          their content seems unimportant. Retaining such attention sinks can
          help streaming. Preserving an initial key does not recover arbitrary
          evicted facts. Sparse masks save work only when the implementation
          skips masked pairs.
        </p>
      ),
    },
    {
      id: 'paths',
      label: 'Hybrid layers',
      title: (
        <>
          Can a message <em>travel in hops?</em>
        </>
      ),
      intro:
        'A key at the edge of a window already contains information from an earlier layer. That gives a distant word another way in. A full layer offers a shortcut.',
      tryThis:
        'Set width to one. Choose Hybrid, then add the third layer. Which earlier positions suddenly have a path?',
      Lab: Paths,
      caption:
        'Hybrid uses one full layer after every two local layers. Rows show possible influence, without assigning attention weights.',
      takeaway:
        'With local width w, each layer reaches up to w−1 positions farther back. A single full layer restores global paths but needs the whole prefix.',
      explain: 'What memory remains?',
      deeper: (
        <p>
          In this stack a full layer retains T entries per KV head while a local
          one can use a rolling window. Summing those budgets matters. Even one
          full layer leaves a term that grows with T. A path does not guarantee
          that a model will preserve a detail.
        </p>
      ),
    },
    {
      id: 'sparse',
      label: 'Sparse retrieval',
      title: (
        <>
          Can a summary <em>hide a match?</em>
        </>
      ),
      intro:
        'Can we recover a distant word without a full layer? A query first scores a summary of each old block, then reads individual keys from the top blocks. Here the query reads the first coordinate. Each summary is the mean of two keys.',
      tryThis:
        'Raise the best key’s neighbour from −4 to 0. When does the selected block include the strongest individual match?',
      Lab: Sparse,
      caption:
        'A teaching index over six older keys. Crossed-out scores are visible for auditing only. Ties favour earlier blocks.',
      takeaway:
        'A large score can disappear in an average. Retrieving more blocks trades extra reads for fewer misses.',
      explain: 'Does sparse retrieval shrink the cache?',
      deeper: (
        <p>
          This example keeps all raw keys plus summaries. It saves selected
          reads, while adding index storage and scoring. Production indexes may
          compress the retrieved entries themselves.{' '}
          <a href="/systems/flash#traffic">FlashAttention</a> takes a different
          approach and preserves the dense attention calculation through tiling.
        </p>
      ),
    },
  ],
  <p>
    Mistral 7B introduced sliding windows in its decoder. Gemma 3 alternates
    local and global attention. DeepSeek-V4 combines a local window with
    compressed context. Its sparse layers use a learned indexer over compressed
    entries. Our mean selector illustrates a possible failure, without
    reproducing that indexer.
  </p>,
  [
    ['Mistral 7B', '2310.06825'],
    ['StreamingLLM', '2309.17453'],
    ['Gemma 3', '2503.19786'],
    [
      'DeepSeek-V4 architecture and masks',
      'https://huggingface.co/docs/transformers/model_doc/deepseek_v4',
    ],
    [
      'DeepSeek-V4 Flash',
      'https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash',
    ],
  ],
);
