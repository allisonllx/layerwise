import { Equation } from '../../components/equation';
import './flow.css';
import { useState, Fragment } from 'react';
import {
  Lab,
  Range,
  Choice,
  Bars,
  Playback,
  Result,
  lesson,
  vec,
  fmt,
} from './ui';
import { depth, add, balance, streams, sum, norm, times } from './model';

import type { Story } from '../systems/types';
import type { Question } from '../../components/prediction';

export const story: Story = {
  title: (
    <>
      Was the clue <em>ever there?</em>
    </>
  ),
  setup:
    'A layer is looking for evidence of a river in the word “bank”. One number tracks this clue. It starts at zero. By the time the layer reads it, it’s zero again. What can we conclude?',
  options: [
    'No earlier layer found a clue',
    'An earlier clue could have been cancelled',
  ],
  responses: [
    'Look at the first history. A layer added a clue and a later layer cancelled it. The final number alone can’t rule that out.',
    'Yes. Both histories finish at zero. Could the next layer choose which earlier update to read before we add them together?',
  ],
  Visual: ({ choice }) => (
    <div className="flow-stories">
      {[1, 0].map((s, i) => (
        <div key={i}>
          <small>History {i + 1} · clue coordinate</small>
          <b>0 → {choice === null ? '?' : s} → 0</b>
          {choice !== null && (
            <strong>
              {s ? 'Add 1, then subtract 1' : 'Both updates zero'}
            </strong>
          )}
        </div>
      ))}
    </div>
  ),
};
export const transfer: Question = [
  'Suppose each new stream takes half of A and half of B. Could you recover the original gap from the two outputs?',
  ['Yes, the mean survives', 'No, they’re identical'],
  1,
  'Starting with 1 and 5 gives 3 and 3. So does starting with 2 and 4. Even a mixer whose rows and columns all sum to one can erase a distinction.',
];

function sources(x: number, signal = 1) {
  return [
    [1, 0],
    [0, signal],
    [x, 0],
    [-1, 0],
    [0, -signal],
    [1, 1],
  ];
}
function Accumulate() {
  const [n, set] = useState(1);
  const withClue = sources(3);
  const without = sources(3, 0);
  const left = withClue.slice(0, n + 1).reduce(add);
  const right = without.slice(0, n + 1).reduce(add);
  return (
    <Lab>
      <strong>Two histories for the same token</strong>
      <Playback frame={n} max={5} onChange={set} />
      <table
        className="flow-table"
        aria-label="Running sums, with or without a cancelling pair"
      >
        <thead>
          <tr>
            <th>Stage</th>
            <th>Early clue</th>
            <th>Sum</th>
            <th>No early clue</th>
            <th>Sum</th>
          </tr>
        </thead>
        <tbody>
          {withClue.map((a, i) => (
            <tr key={i} data-mark={i === n}>
              <th>{i ? 'Δ' + i : 'Start'}</th>
              {[withClue, without].map((history, j) => (
                <Fragment key={j}>
                  <td>{vec(history[i])}</td>
                  <td>
                    <b>
                      {i <= n ? vec(history.slice(0, i + 1).reduce(add)) : '–'}
                    </b>
                  </td>
                </Fragment>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <Result>
        The next branch receives <strong>{vec(left)}</strong> or{' '}
        <strong>{vec(right)}</strong>.{' '}
        {n === 0
          ? 'Both histories start at the token embedding.'
          : n < 4
            ? 'Only the first sum still contains the original clue in coordinate two.'
            : 'The fourth update cancelled the clue. The next branch sees the same sum in both cases.'}
      </Result>
      <p className="sys-caption">
        Start at the embedding E. Each Δ is the output of one attention or
        feed-forward branch. The highlighted row shows the current step.
      </p>
    </Lab>
  );
}
function Residual({ blocks = false }: { blocks?: boolean }) {
  const [selectedUpdate, selectUpdate] = useState(2);
  const [size, set] = useState(2),
    [q, turn] = useState(2),
    [scale, grow] = useState(3);
  const rows = sources(scale),
    width = blocks ? size : 1;
  const r = depth(rows, [q, 1], width);
  const inspected = Math.ceil(selectedUpdate / width);
  const key = norm(r.groups[inspected]);
  const source = (i: number) => {
    if (!i) return 'E';
    const first = (i - 1) * width + 1,
      last = Math.min(5, i * width);
    return first === last ? 'Δ' + first : 'Δ' + first + '–' + last;
  };
  return (
    <Lab>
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
        <>
          <Range
            label="Updates per block"
            min={1}
            max={4}
            value={size}
            onChange={set}
          />
          <div className="flow-grid">
            {rows.map((row, i) => (
              <span
                key={i}
                style={{ flex: '1 0 40px' }}
                data-used={i > 0 && Math.ceil(i / size) % 2 === 1}
                data-live={i > 0 && Math.ceil(i / size) % 2 === 0}
              >
                {i ? 'Δ' + i : 'E'}
                <br />
                {vec(row)}
              </span>
            ))}
          </div>
        </>
      )}
      <p className="sys-caption">
        The query [{q}, 1] sets how much to favour each coordinate. We rescale
        each source to a typical size (RMSNorm) before scoring. A bigger score
        earns a larger share. Select a source to see why.
      </p>
      <table
        className="flow-table"
        aria-label="Depth attention over earlier outputs"
      >
        <thead>
          <tr>
            <th>Source</th>
            <th>Value</th>
            <th>Score</th>
            <th>Share</th>
            <th style={{ width: '28%' }}>Share × value</th>
          </tr>
        </thead>
        <tbody>
          {r.groups.map((row, i) => (
            <tr key={i} data-mark={i === inspected}>
              <th>
                <button
                  className="flow-source"
                  aria-pressed={i === inspected}
                  onClick={() =>
                    selectUpdate(i === 0 ? 0 : (i - 1) * width + 1)
                  }
                >
                  {source(i)}
                </button>
              </th>
              <td>{vec(row)}</td>
              <td>{fmt(r.scores[i])}</td>
              <td className="flow-share">
                <i style={{ width: r.weights[i] * 100 + '%' }} />
                {(100 * r.weights[i]).toFixed(1)}%
              </td>
              <td>{vec(times(row, r.weights[i]))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flow-inspected" aria-live="polite">
        <b>{source(inspected)} · follow one row</b>
        <p>
          Rescale {vec(r.groups[inspected])} to {vec(key)} for scoring. Multiply
          matching coordinates and add.
        </p>
        <p>
          {fmt(key[0])} × {q} + {fmt(key[1])} × 1 ≈{' '}
          <b>{fmt(r.scores[inspected])}</b>
        </p>
        <p>
          Softmax gives this row {fmt(Math.exp(r.scores[inspected]))} out of{' '}
          {fmt(sum(r.scores.map((x) => Math.exp(x))))} after exponentiating all
          scores. Use {(100 * r.weights[inspected]).toFixed(1)}% of the{' '}
          <em>original</em> {vec(r.groups[inspected])} →{' '}
          {vec(times(r.groups[inspected], r.weights[inspected]))}.
        </p>
      </div>
      <Result>
        Add the last column → <strong>{vec(r.out)}</strong> for the next layer.{' '}
        {blocks ? (
          <>
            Reading all six separately gives {vec(depth(rows, [q, 1]).out)}.
            This grouping uses {r.groups.length} sources.
          </>
        ) : (
          <>Ordinary addition sends {vec(rows.reduce(add))}.</>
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
      <p>
        Start with A = 1 and B = 2. The slider changes just the first entry in
        the original mixer. Constrained rescales rows and columns, so all four
        entries can change together.
      </p>
      <Range
        label="Contribution of A to A · raw"
        value={gain}
        min={0.25}
        max={2}
        step={0.25}
        onChange={set}
      />
      <p>
        New A = {fmt(m[0][0])} × A + {fmt(m[0][1])} × B<br />
        New B = {fmt(m[1][0])} × A + {fmt(m[1][1])} × B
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
        bars compare the start with the result after {steps}{' '}
        {steps === 1 ? 'mix' : 'mixes'}.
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
      id: 'sum',
      label: 'Residual addition',
      title: (
        <>
          Where did the <em>clue go?</em>
        </>
      ),
      intro:
        'Follow “bank” through five updates, written Δ1 to Δ5. Start at [1, 0]. The first number tracks another feature and the second tracks the river clue. Add each pair of numbers to the running total, coordinate by coordinate. Only the first history adds a clue at Δ1. Both receive the same new information at Δ5.',
      tryThis:
        'After the first update, the two totals differ. Step forward. Which update makes them indistinguishable again?',
      Lab: Accumulate,
      caption:
        'Both paths use invented two-number vectors. Add the coordinates separately, so [1, 0] plus [0, 1] gives [1, 1]. Each branch receives the preceding sum.',
      takeaway:
        'A running sum is cheap to pass along. Once two histories have the same sum, the next layer needs some other source of information to distinguish them.',
      explain: 'Do real networks lose every cancelled signal?',
      deeper: (
        <p>
          The sum alone cannot identify its terms. Earlier layers could have
          copied the clue elsewhere before cancellation. Here we keep all other
          updates fixed to isolate what the connection itself carries.
        </p>
      ),
    },
    {
      id: 'residual',
      label: 'Attention Residuals',
      title: (
        <>
          Who gets heard <em>at depth?</em>
        </>
      ),
      intro:
        'Keep the first history, but let the next layer read the individual updates. Attention Residuals (AttnRes) gives this layer a learned query. It can now favour the positive clue over the update that erased it. The query looks back through layers at one token.',
      tryThis:
        'Compare the shares of Δ1 and Δ4. Turn the query’s first coordinate negative. Which source takes the lead? Then double update 2 and compare its score with its contribution.',
      Lab: Residual,
      caption:
        'E is the embedding. Δ1 to Δ5 are successive branch outputs. The query slider changes how the next layer reads them. The other slider edits just one output.',
      takeaway:
        'The query scores directions using normalised keys. The values retain their original scale. A source can matter through either its weight or its magnitude.',
      explain: 'Which dimension gets attention?',
      deeper: (
        <p>
          For one token, use one query q for this receiving layer. For each
          source h, RMSNorm rescales it for scoring. This keeps a very large
          vector from winning simply by size.
          <Equation>{String.raw`s_i=q^\top\operatorname{RMSNorm}(h_i)`}</Equation>
          <Equation>{String.raw`y=\sum_i\frac{e^{s_i}}{\sum_j e^{s_j}} h_i`}</Equation>
          Softmax competes over depth. The values remain at full scale. Here the
          rescaling uses unit gains and the same small stabiliser as in the
          decoder lesson. In a trained model each layer could learn different
          queries and updates.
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
        'Reading every earlier update at every layer creates a growing list of sources. Block AttnRes adds nearby updates first. A layer can score completed blocks and the current partial sum with the same rule.',
      tryThis:
        'Set the block size to one. Then group three updates. Lower update 2 to 1. Its first coordinate now cancels update 3’s. Can the query recover either separately?',
      Lab: () => <Residual blocks />,
      caption:
        'E stays separate. Alternating shades mark consecutive groups. Δ1–3 means the sum of updates 1 through 3. The final group may be incomplete.',
      takeaway:
        'Grouping reduces the number of vectors to read, but a query can no longer separate contributions inside one sum.',
      explain: 'How does the cost grow?',
      deeper: (
        <p>
          At depth L the full read uses L prior sources plus the embedding in
          this counting convention. Using B updates per block gives{' '}
          <Equation inline>{String.raw`\lceil L/B\rceil`}</Equation> groups plus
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
        'Could we keep several paths open without saving a list of updates? Hyper-Connections mix parallel residual streams before each layer reads and updates them. Isolate the mixer here. Each row tells one output how much of A and B to use. Each column tracks where one input goes.',
      tryThis:
        'Repeat six times. Switch to Constrained without changing the raw entry. Watch what happens to the mean and to the gap between streams.',
      Lab: Streams,
      caption:
        'Two scalar streams. The same positive mixer repeats at every step with branch updates switched off. All calculations use unrounded entries.',
      takeaway:
        'The constrained mixer makes every row and column sum to one. That preserves the mean, though differences can shrink. The guarantee applies to the mixer alone.',
      explain: 'What does manifold-constrained mean?',
      deeper: (
        <p>
          mHC restricts the residual mixing matrix to nonnegative entries with
          every row and column summing to one. Rows make convex combinations and
          column sums preserve the total. Sinkhorn normalisation alternates row
          and column scaling. For positive rows [a,b], [c,d], the exact
          two-stream limit has the same diagonal entry t on both rows. The other
          entry is one minus t.
          <Equation>{String.raw`t=\frac{\sqrt{ad}}{\sqrt{ad}+\sqrt{bc}}`}</Equation>
          In a real layer a separate learned combination feeds the branch, whose
          output can be written back to several streams. Those operations can
          change the mean. Production code may stop after a finite number of
          balancing steps.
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
