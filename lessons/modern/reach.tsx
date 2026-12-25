/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import { Equation } from '../../components/equation';
import { Lab, Range, Choice, Result, lesson } from './ui';
import { mask, seq, reach, sum, sparse, earliestRoute } from './model';
import './order.css';

function Window() {
  const [kind, choose] = useState('Window'),
    [w, set] = useState(3),
    [row, read] = useState(9);
  const full = kind === 'Full',
    sink = kind === 'Keep first';
  const rows = mask(10, full ? 10 : w, sink ? 1 : 0),
    selected = seq(10).filter((j) => rows[row][j]);
  const counts = rows.map((r) => r.filter(Boolean).length);
  return (
    <Lab>
      <Choice
        label="Allowed keys"
        options={['Full', 'Window', 'Keep first']}
        value={kind}
        onChange={choose}
      />
      <div className="ml-pair">
        {!full && (
          <Range
            label="Window including self"
            min={1}
            max={10}
            value={w}
            onChange={set}
          />
        )}
        <Range label="Query row" min={0} max={9} value={row} onChange={read} />
      </div>
      <div className="ord-visibility">
        <div className="ord-mask" aria-hidden="true">
          <b />
          {seq(10).map((j) => (
            <b key={j}>{j}</b>
          ))}
          {rows.map((r, i) => (
            <div key={i} data-choice={i === row}>
              <b>{i}</b>
              {r.map((v, j) => (
                <span key={j} data-on={v} data-future={j > i}>
                  {v && i === row ? '•' : j > i ? '' : ' '}
                </span>
              ))}
            </div>
          ))}
        </div>
        <div className="ord-legend">
          <b>Query ↓ · key →</b>
          <span>
            <i />
            Allowed
          </span>
          <span>
            <i>•</i>Selected read
          </span>
          <span>
            <i />
            Outside window
          </span>
          <span>
            <i />
            Future
          </span>
        </div>
      </div>
      <Result>
        Query {row} reads {selected.length === 1 ? 'key' : 'keys'}{' '}
        {selected.join(', ')}.{' '}
        {sink && row >= w
          ? 'Position 0 stays available even outside the window. '
          : ''}
        Across all ten rows, <strong>{sum(counts)} of 55</strong> pairs remain.
      </Result>
      <details>
        <summary>Count the allowed cells</summary>Row 0 has one possible key.
        Row 1 has two. This continues up to ten, giving 1 + 2 + … + 10 = 55.
        After this mask, the row totals are {counts.join(' + ')} = {sum(counts)}
        . A retained key already in the window counts only once.
      </details>
    </Lab>
  );
}

function Paths() {
  const [w, set] = useState(4),
    [layers, depth] = useState(3),
    [kind, choose] = useState('Local');
  const widths = seq(layers).map((i) =>
    kind === 'Full' || (kind === 'Hybrid' && i % 3 === 2) ? 12 : w,
  );
  const r = reach(12, widths),
    counts = widths.map((v) => reach(12, [v]).edges);
  const path = earliestRoute(12, widths);
  return (
    <Lab>
      <Choice
        label="Stack"
        options={['Local', 'Hybrid', 'Full']}
        value={kind}
        onChange={choose}
      />
      <div className="ml-pair">
        {kind !== 'Full' && (
          <Range label="Local width" value={w} min={1} max={6} onChange={set} />
        )}
        <Range label="Layers" min={1} max={6} value={layers} onChange={depth} />
      </div>
      <div>
        <p>
          <strong>Which inputs can reach token 11?</strong>
        </p>
        <div className="ord-paths">
          {r.history.map((row, i) => (
            <div key={i}>
              <div>
                <b>{i ? 'Layer ' + i : 'Start'}</b>
                {i ? (widths[i - 1] === 12 ? 'Full' : 'Local') : 'Input'}
              </div>
              {row.map((ok, j) => (
                <span key={j} data-on={ok}>
                  {ok ? j : '·'}
                </span>
              ))}
            </div>
          ))}
        </div>
        <p className="sys-caption">
          Each column is one original input. A number marks a possible path to
          token 11 by that layer. A dot means no path yet.
        </p>
      </div>
      <div className="ord-hops">
        <b>A route from input {path[0]} to output 11</b>
        <div>
          {path.map((j, i) => (
            <span key={i}>
              {i ? '→ ' : ''}
              <b>{j}</b>
            </span>
          ))}
        </div>
        <p className="sys-caption">
          Each arrow crosses one layer.{' '}
          {path[1] === path[0] ? (
            'The first step keeps the signal at the same position.'
          ) : (
            <>
              In layer 1, token {path[1]} can read input {path[0]}.
            </>
          )}
        </p>
      </div>
      <Result>
        After {layers} {layers === 1 ? 'layer' : 'layers'},{' '}
        <strong>{r.history[layers].filter(Boolean).length} of 12</strong> inputs
        could influence token 11.
        <br />
        Allowed pairs for the whole prompt, layer by layer ·{' '}
        {counts.join(' + ')}
        {layers > 1 ? ' = ' + r.edges : ''}.
      </Result>
      <details>
        <summary>Why do these two counts differ?</summary>Reach counts distinct
        inputs to one output. Work counts every allowed query–key pair in every
        layer.{' '}
        {widths.includes(w) && (
          <>
            For each local layer the twelve rows cost{' '}
            {seq(12)
              .map((j) => Math.min(j + 1, w))
              .join(' + ')}{' '}
            = {reach(12, [w]).edges} pairs.{' '}
          </>
        )}
        {widths.includes(12) && 'A full layer costs 1 + 2 + … + 12 = 78 pairs.'}
      </details>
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
  const winner = Math.floor(r.best / 2),
    visited = r.ids.includes(winner);
  return (
    <Lab>
      <div>
        <b>One query, six older keys</b>
        <p className="sys-caption">
          The query [1, 0] reads each vector’s first coordinate. Pair adjacent
          keys and average their coordinates. The same query scores each pair’s
          average.
        </p>
      </div>
      <div className="ml-pair">
        <Range
          label="A · first key score"
          min={0}
          max={6}
          value={strength}
          onChange={set}
        />
        <Range
          label="A · second key score"
          min={-6}
          max={3}
          value={anti}
          onChange={change}
        />
      </div>
      <Range
        label="Blocks retrieved"
        min={1}
        max={3}
        value={k}
        onChange={count}
      />
      <table className="ord-data ord-blocks">
        <thead>
          <tr>
            <th>Block</th>
            <th>First</th>
            <th>Second</th>
            <th>Mean</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {r.pools.map((v, i) => (
            <tr key={i} data-visit={r.ids.includes(i)}>
              <th>{'ABC'[i]}</th>
              {[2 * i, 2 * i + 1].map((j) => (
                <td key={j}>
                  {j === r.best ? <b>{r.scores[j]} ★</b> : r.scores[j]}
                </td>
              ))}
              <td>{v}</td>
              <td>{r.ids.includes(i) ? 'Read' : 'Skip'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Block A · ({strength} + {anti < 0 ? '(' + anti + ')' : anti}) ÷ 2 ={' '}
        {r.pools[0]}
      </p>
      <Result>
        ★ Best key · {r.scores[r.best]} in block {'ABC'[winner]}.{' '}
        <strong>{visited ? 'It survives.' : 'The mean hid it.'}</strong> The
        search scores 3 summaries and reads {2 * k} of 6 individual keys.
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
          What if we only read <em>nearby words?</em>
        </>
      ),
      intro:
        'Imagine ten tokens. Token 0 marks the start and token 1 gives a name we need at the end. A sliding window lets us discard older keys and values as we go. How long can we still read that name directly?',
      tryThis:
        'Leave the width at three. Move from query 3 to 4. Which key drops out? At row 9, try Keep first. Did you recover the name?',
      Lab: Window,
      caption:
        'Each row shows the keys available to one query. The window includes the query’s own position. “Keep first” also saves key and value 0.',
      takeaway:
        'Some heads give the first token a large share of attention even when it carries little meaning. Keeping this “attention sink” can help streaming models. It cannot bring back the discarded key for the name.',
      explain: 'When does a mask save time or memory?',
      deeper: (
        <>
          <p>
            With <i>T</i> tokens and window width <i>w</i>, row <i>i</i> has at
            most <i>w</i> keys. A kernel that skips masked cells does at most{' '}
            <i>Tw</i> pair comparisons in one head.
          </p>
          <Equation>{String.raw`\sum_{i=0}^{T-1}\min(i+1,w)\le Tw`}</Equation>
          <p>
            During generation, a local layer can recycle old cache slots.
            Keeping one extra key and value adds at most one slot per head.
            StreamingLLM retains several initial tokens in its experiments. This
            diagram isolates the visibility rule.
          </p>
        </>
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
        'Even when the name falls outside the window, another token might have already read it. In the next layer that token can pass it on. Follow the final position in a twelve-token prompt as we stack layers.',
      tryThis:
        'Use width four and three layers. Count how far each hop can move. Then switch to Hybrid, where every third layer reads all available keys.',
      Lab: Paths,
      caption:
        'The grid tracks which inputs can influence a single output. The arrows below it trace one possible route, starting at the input and moving forward one layer per arrow.',
      takeaway:
        'A width-four window includes the current token, leaving three steps for each hop. A full layer can reach the start immediately. Both describe possible routes. Neither guarantees that a particular detail survives.',
      explain: 'How do layer order and cache size matter?',
      deeper: (
        <>
          <p>
            After <i>L</i> local layers of width <i>w</i>, the last token can
            have paths from this many inputs in a length <i>T</i> prompt
          </p>
          <Equation>{String.raw`\min\!\left(T,\,1+L(w-1)\right)`}</Equation>
          <p>
            A full causal layer anywhere in this stack opens a path from every
            earlier token. Later local layers can keep the result through
            self-connections. That full layer still needs the whole prefix
            during generation. Gemma 3 uses five local layers per global layer
            in its larger models. We use two so the jump fits on screen.
          </p>
        </>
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
        'What if we still have the old keys but want to avoid reading every one? Keep a summary of each block. Look at those cheap summaries first, then open only the blocks that seem promising.',
      tryThis:
        'Find the star. Why does its block get skipped? Raise the second score in A from −4 to 0. Reset that score to −4. How many blocks must you open now?',
      Lab: Sparse,
      caption:
        'Highlighted rows are opened. The star marks the highest individual score. Skipped scores appear for inspection only. Ties favour earlier entries.',
      takeaway:
        'Averaging can bury a good match. Opening more blocks reduces the risk but costs more reads. Here we still store all the old keys. Could a model replace that whole list with one evolving state?',
      explain: 'Does this search actually save work?',
      deeper: (
        <>
          <p>
            For query <i>q</i> and two keys, scoring a precomputed mean is
            equivalent to averaging the two individual scores.
          </p>
          <Equation>{String.raw`q^\top\frac{k_1+k_2}{2}=\frac{q^\top k_1+q^\top k_2}{2}`}</Equation>
          <p>
            With one block selected we make five dot products instead of six.
            With two blocks we make seven. This excludes indexing and selection
            overhead. Speed depends on the implementation.{' '}
            <a href="/systems/flash#traffic">FlashAttention</a> reduces data
            movement while keeping the dense calculation.
          </p>
        </>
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
