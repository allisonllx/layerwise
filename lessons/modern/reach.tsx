/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import { Equation } from '../../components/equation';
import { Lab, Range, Choice, Result, lesson } from './ui';
import { mask, seq, reach, sum, sparse, top } from './model';
import { clueRoute } from './cache-model';
import type { Story } from '../systems/types';
import type { Question } from '../../components/prediction';
import './order.css';
import './cache-reach.css';

const sentence = [
  'Start',
  'Mira',
  'waits',
  'at',
  'the',
  'station.',
  'Who',
  'is',
  'waiting',
  'here?',
];

export const story: Story = {
  title: (
    <>
      Who’s waiting <em>at the station?</em>
    </>
  ),
  setup:
    '“Mira waits at the station. Who is waiting here?” Imagine a reader who can look back at just four words, including the current one. The last three are already in view. Which extra slot lets the reader check the name?',
  options: ['Keep the start marker', 'Keep the first name'],
  responses: [
    'The start marker and the name occupy different slots. Even if the model often pays close attention to the start, preserving it doesn’t preserve Mira’s own entry.',
    'You know which word will matter because you’ve seen the question. A model processing the text in order may have to discard a word before the question arrives. What could it keep by default?',
  ],
  Visual: ({ choice }) => (
    <div className="kv-scene">
      <div className="rch-slots">
        {sentence.map((word, j) => (
          <div
            key={j}
            data-query={j === 9}
            data-on={j >= 7 || j === choice}
            data-off={choice !== null && j < 7 && j !== choice}
          >
            <small>{j}</small>
            {word}
          </div>
        ))}
      </div>
      <p>
        {choice === null
          ? 'One spare slot · “is waiting here?” in view'
          : choice === 1
            ? 'Mira + is waiting here?'
            : 'Start + is waiting here?'}
      </p>
    </div>
  ),
};

export const transfer: Question = [
  'A clue sits in slot 2. The question ends at slot 8. With width 3 including self, how many local layers are needed for any path from clue to question?',
  ['Two', 'Three', 'Six'],
  1,
  'The gap is six slots. Each layer can bridge two, so 2 → 4 → 6 → 8 works. This path allows the clue to travel. It doesn’t guarantee the answer.',
];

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
      {!full && (
        <Range
          label="Window including self"
          min={1}
          max={10}
          value={w}
          onChange={set}
        />
      )}
      <div>
        <p className="sys-caption">
          {full ? (
            'Full keeps every slot up to this word.'
          ) : (
            <>
              Window keeps up to {w} recent {w === 1 ? 'slot' : 'slots'}. Keep
              first adds one slot only when Start falls outside.{' '}
              {sink && row >= w && (
                <>
                  {w} recent + Start = {w + 1}
                  {w === 3 ? ' slots, as in the opening.' : ' slots.'}
                </>
              )}
            </>
          )}
        </p>
        <b>Choose a word to inspect its query</b>
        <fieldset className="rch-slots" aria-label="Query word">
          {sentence.map((word, j) => (
            <button
              type="button"
              key={j}
              aria-pressed={j === row}
              data-on={rows[row][j]}
              data-name={j === 1}
              data-off={j <= row && !rows[row][j]}
              data-future={j > row}
              onClick={() => read(j)}
            >
              <small>{j}</small>
              {word}
            </button>
          ))}
        </fieldset>
        <p className="sys-caption">
          The selected word reads itself and the other tinted words. Crossed-out
          words are out of reach. The outline marks Mira. Dotted slots lie
          ahead.
        </p>
      </div>
      <Result>
        “{sentence[row]}” reads {selected.length === 1 ? 'key' : 'keys'}{' '}
        {selected.join(', ')}.{' '}
        {row === 0 ? (
          'The name hasn’t appeared yet.'
        ) : rows[row][1] ? (
          'Mira’s key and value are available directly.'
        ) : (
          <>
            Mira fell out at slot {1 + w}.{' '}
            {sink ? 'The extra slot restores Start alone.' : ''}
          </>
        )}
        <br />
        Across all ten rows, <strong>{sum(counts)} of 55</strong> possible pairs
        remain.
      </Result>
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
          <b>Rows ask ↓ · columns answer →</b>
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
  const path = clueRoute(widths);
  const first = r.history.map((row) => row.indexOf(true));
  const direct = 12 - widths[layers - 1];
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
          <strong>Which original inputs can reach “here?” at slot 11?</strong>
        </p>
        <div className="ord-paths">
          {r.history.map((row, i) => (
            <div key={i}>
              <div>
                <b>{i ? 'Layer ' + i : 'Start'}</b>
                {i ? (widths[i - 1] === 12 ? 'Full' : 'Local') : 'Input'}
              </div>
              {row.map((ok, j) => (
                <span
                  key={j}
                  data-on={ok}
                  data-last={j === 11}
                  data-first={j === first[i] && j !== 11}
                >
                  {ok ? j : '·'}
                </span>
              ))}
            </div>
          ))}
        </div>
        <p className="sys-caption">
          Read down to add layers. In each row trace backwards from 11 to the
          original inputs. Numbers can reach it, dots can’t. The outlined number
          is the earliest reachable input.
        </p>
      </div>
      <div>
        <b>Earliest input, one layer at a time</b>
        {widths.map((v, i) => (
          <p key={i}>
            Layer {i + 1} ·{' '}
            {v === 12 ? (
              'all previous slots → 0'
            ) : first[i] === 0 ? (
              'already at 0'
            ) : (
              <>
                {first[i]} − ({v} − 1){' '}
                {first[i] < v - 1
                  ? 'would pass the start, so stop at 0'
                  : '= ' + first[i + 1]}
              </>
            )}
          </p>
        ))}
      </div>
      <div className="ord-hops">
        <b>
          {path[0] === 1
            ? 'Follow Mira forwards'
            : 'Mira is out of reach · follow the earliest input'}{' '}
          · {path[0]} to 11
        </b>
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
        The final layer reads{' '}
        {direct === 11 ? 'only slot 11' : <>slots {direct}–11</>} directly from
        the preceding row of hidden states.{' '}
        {first[layers] < direct ? (
          <>
            Inputs {first[layers]}–{direct - 1} need an intermediate step.{' '}
          </>
        ) : (
          ''
        )}
        After {layers} {layers === 1 ? 'layer' : 'layers'},{' '}
        <strong>{r.history[layers].filter(Boolean).length} of 12</strong> inputs
        could influence token 11.{' '}
        {first[layers] <= 1
          ? 'Mira at 1 has a path.'
          : 'Mira at 1 still has no path.'}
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
    [count, setCount] = useState('1');
  const k = Number(count);
  const words = ['Mira', 'waits', 'at', 'the', 'train', 'station'];
  const keys = [
      [strength, 1],
      [anti, 1],
      [2, 0],
      [1, 1],
      [0, 2],
      [1, 1],
    ],
    r = sparse(keys, [1, 0], k);
  const rank = top(r.pools, 3).indexOf(0) + 1;
  const winner = Math.floor(r.best / 2),
    visited = r.ids.includes(winner);
  return (
    <Lab>
      <div>
        <b>Six words → three blocks</b>
        <p className="sys-caption">
          Each word has a made-up key with two coordinates. Draw a boundary
          every two words. Each group is a block.
        </p>
        <div className="rch-grid">
          {r.pools.map((_, i) => (
            <div key={i} data-visit={r.ids.includes(i)}>
              <b>Block {'ABC'[i]}</b>
              {[2 * i, 2 * i + 1].map((j) => (
                <span key={j} data-star={j === r.best}>
                  {words[j]}
                  {j === r.best ? ' ★' : ''}
                  <br />[{keys[j].join(', ')}]
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <p>
        Use the query [1, 0]. Mira scores 1 × ({strength}) + 0 × 1 = {strength}.
        “waits” scores {anti}. Only the first coordinate counts. Edit just that
        coordinate for either key in A.
      </p>
      <div className="ml-pair">
        <Range
          label="Mira · first coordinate"
          min={0}
          max={6}
          value={strength}
          onChange={set}
        />
        <Range
          label="waits · first coordinate"
          min={-6}
          max={3}
          value={anti}
          onChange={change}
        />
      </div>
      <div>
        <b>1 · Score three summaries</b>
        <p>
          Average each pair of keys before the query arrives. A’s summary is [(
          {strength} + ({anti})) ÷ 2, 1] = [{r.pools[0]}, 1]. Its score is{' '}
          {r.pools[0]}. A ranks <b>{rank} of 3</b> because we sort from highest
          score to lowest, with earlier blocks first on ties.
        </p>
        <table className="ord-data ord-blocks">
          <thead>
            <tr>
              <th>Block</th>
              <th>Summary key</th>
              <th>Score</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {r.pools.map((v, i) => (
              <tr key={i} data-visit={r.ids.includes(i)}>
                <th>{'ABC'[i]}</th>
                <td>
                  [{v}, {(keys[2 * i][1] + keys[2 * i + 1][1]) / 2}]
                </td>
                <td>{v}</td>
                <td>{r.ids.includes(i) ? 'Read' : 'Skip'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Choice
        label="Open the highest-scoring blocks"
        options={['1', '2', '3']}
        value={count}
        onChange={setCount}
      />
      <div>
        <b>2 · Score individual keys in those blocks</b>
        <p>
          {r.ids
            .flatMap((i) => [2 * i, 2 * i + 1])
            .map((j) => words[j] + ' ' + r.scores[j])
            .join(' · ')}
        </p>
        <p className="sys-caption">
          Only these scores enter the usual scaling, softmax and value mixture.
        </p>
      </div>
      <Result>
        ★ {words[r.best]} scores {r.scores[r.best]} in {'ABC'[winner]}.{' '}
        <strong>
          {visited ? 'Its block opens.' : 'Its block stays closed.'}
        </strong>{' '}
        {visited
          ? ''
          : r.ids.some((i) => r.pools[i] === r.pools[winner])
            ? 'An earlier block wins the tie. '
            : 'The other key pulled the mean down. '}
        {r.ids.includes(0) ? (
          'Mira is available. '
        ) : (
          <>
            Mira is skipped. A ranks {rank} of 3.{' '}
            {rank === k + 1
              ? 'One more block would include her.'
              : 'One more block would open C. We need all three for Mira.'}
          </>
        )}
        <br />3 summary scores + {2 * k} individual scores = {3 + 2 * k} dot
        products. Reading all six directly costs 6.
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
        'Mira waits at the station. Who is waiting here? Give each word one slot, plus a start marker at 0. To prepare an answer, “here?” at 9 sends a query. It can compare with earlier keys and read their values, but a sliding window keeps only the most recent slots.',
      tryThis:
        'At width three, select “at” (3), then “the” (4). Which word drops out? Return to “here?” and compare Keep first with Full. Can either read Mira directly?',
      Lab: Window,
      caption:
        'Each row shows the keys available to one query. The window includes the query’s own position. “Keep first” also saves key and value 0.',
      takeaway:
        'Some heads give the start marker a large weight. Remove it and softmax redistributes that weight among the remaining words. Keeping this “attention sink” can stabilise the mixture, even if the name is gone. Could another word have passed the name along?',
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
        'Add two words. “Mira waits at the train station. Who is still waiting here?” With Start at 0, Mira stays at 1 and “here?” moves to 11. At width four it reads 8 through 11. But 8 itself can read back to 5 in the layer below.',
      tryThis:
        'Width four includes self, leaving three steps per hop. Does a third layer reach Mira? Try Hybrid, where every third layer reads the full prefix.',
      Lab: Paths,
      caption:
        'The grid shows the receptive field, all inputs that could influence one output. A row describes the result if we stop at that depth. Computation runs forwards from inputs to outputs.',
      takeaway:
        'A path gives the model a chance to pass Mira’s name along. The information could still fade at every hop. What if we saved all the old entries but picked just a few to read directly?',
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
        '“Who is still waiting here?” To find Mira, group the first six words of the sentence in pairs. We’ll compare the question with one summary per pair, then read individual words only in the most promising pairs. This is one way to make attention sparse.',
      tryThis:
        'Why does “waits” hide Mira? Change its first coordinate from −4 to 0. Put it back at −4. Can opening just one extra block rescue her?',
      Lab: Sparse,
      caption:
        'Outlined blocks open. The star shows the best individual match in an exhaustive check, hidden from the selector. Ties favour earlier entries. Dot products exclude selection overhead and the cost of creating summaries.',
      takeaway:
        'Mira can vanish from a window, travel indirectly across layers, or stay in memory but lose the search. Even opening every block only gives the model access to the name. Could we replace the growing collection with a single evolving state?',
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
