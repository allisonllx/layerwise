/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import type { Story } from '../systems/types';
import type { Question } from '../../components/prediction';
import { Equation } from '../../components/equation';
import { Lab, Range, Choice, Strip, Result, lesson, fmt, vec } from './ui';
import { rotate, dot, sinusoid, add, biasedRow, seq, freq, sum } from './model';
import {
  biasComparison,
  bucketShares,
  cat,
  contentScores,
  inputAt,
  key,
  learned,
  query,
  wholeHead,
  type PositionMode,
} from './position-model';
import { Pairs, Steps } from './position-controls';
import './order.css';

export const story: Story = {
  title: (
    <>
      Who’s chasing <em>whom?</em>
    </>
  ),
  setup:
    'A printer cut two headlines into loose words. Both piles contain “cat”, “chases” and “dog”. Which detail would let you put each headline back together?',
  options: ['How often each word occurs', 'Which slot each word came from'],
  responses: [
    'Each word occurs once in each headline. Counting leaves both stories possible. Look at the word “cat” in the two rows.',
    'Exactly. “Cat” starts the chase in slot 0 and ends up on the run in slot 2. How could we give a model that same clue?',
  ],
  Visual: ({ choice }) => (
    <div className="lw-freq-story">
      {['A', 'B'].map((line, i) => (
        <div key={line}>
          <b>{line}</b>
          {(choice === 1
            ? i
              ? ['dog', 'chases', 'cat']
              : ['cat', 'chases', 'dog']
            : ['cat', 'chases', 'dog']
          ).map((word, j) => (
            <span key={word} data-cat={word === 'cat'}>
              <small>
                {choice === 1 ? 'slot ' + j : choice === 0 ? '1 copy' : '?'}
              </small>
              {word}
            </span>
          ))}
        </div>
      ))}
      <small>
        {choice === 1
          ? 'Read left to right. The same words swap roles.'
          : 'Two piles, sorted alphabetically.'}
      </small>
    </div>
  ),
};
export const transfer: Question = [
  'One pair turns 90° per slot, another turns 45°. The gap grows by four slots. Which pair is guaranteed to give the same dot product for fixed content?',
  ['Both', 'Only the 90° pair', 'Only the 45° pair'],
  1,
  'Four extra steps add 360° to the first pair and 180° to the second. The first repeats, while the second reverses its contribution.',
];

function Absolute() {
  const [p, set] = useState(2),
    [mode, choose] = useState<PositionMode>('Learned');
  const result = inputAt(p, mode),
    code = mode === 'Learned' ? learned[p] : sinusoid(p);
  return (
    <Lab>
      <div>
        <b>“cat” · 8 dimensions</b>
        <div className="lw-freq-list">{vec(cat)}</div>
      </div>
      <div className="ord-slots">
        <Strip
          label="Token slots · counting from 0"
          values={seq(8).map((j) => (j === p ? 'cat' : j))}
          active={seq(8).map((j) => j === p)}
        />
      </div>
      <Steps label="Position" min={0} max={7} value={p} onChange={set} />
      <Choice
        label="What do we add to “cat”?"
        options={['None', 'Learned', 'Sinusoidal'] as const}
        value={mode}
        onChange={choose}
      />
      {mode === 'Learned' && (
        <div>
          <p className="sys-caption">
            The highlight selects a row. Moving “cat” leaves all the stored
            numbers unchanged.
          </p>
          <table className="ord-data lw-freq-table">
            <tbody>
              {learned.map((row, i) => (
                <tr key={i} data-pair={p === i}>
                  <th scope="row">Slot {i}</th>
                  <td>{vec(row)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {mode === 'Sinusoidal' && (
        <div>
          Formula at slot {p} <div className="lw-freq-list">{vec(code)}</div>
        </div>
      )}
      <Result>
        {mode === 'None' ? (
          <>
            The input stays {vec(cat)} in every slot. There’s no clue to
            position in these eight numbers.
          </>
        ) : result ? (
          <>
            {mode === 'Learned' ? 'Row ' + p : 'Formula'} changes the first
            number to 1 + ({fmt(code[0])}) {mode === 'Learned' ? '=' : '≈'}{' '}
            {fmt(result[0])}. Add the other seven the same way.
            <div className="lw-freq-list">
              <strong>{vec(result)}</strong>
            </div>
          </>
        ) : (
          <>
            This table ends at slot 5. There’s no row {p} to add. Try Sinusoidal
            to compute a position vector instead.
          </>
        )}
      </Result>
    </Lab>
  );
}

function Waves() {
  const [p, set] = useState(7),
    [i, pick] = useState(0);
  const w = freq(i),
    code = sinusoid(p).slice(i * 2, i * 2 + 2),
    word = cat.slice(i * 2, i * 2 + 2);
  return (
    <Lab>
      <div>
        “cat” · {vec(cat)}
        <p className="sys-caption">
          Select two neighbouring coordinates to follow.
        </p>
      </div>
      <Pairs value={i} onChange={pick}>
        {(j) => vec(cat.slice(2 * j, 2 * j + 2))}
      </Pairs>
      <Steps label="Position" min={0} max={7} value={p} onChange={set} />
      <div className="lw-freq-hands">
        {seq(4).map((j) => (
          <div key={j} data-selected={i === j}>
            <svg
              viewBox="0 0 84 84"
              aria-label={'Pair ' + j + ' at ' + p * freq(j) + ' radians'}
            >
              <circle
                cx="42"
                cy="42"
                r="35"
                fill="none"
                stroke="var(--edge)"
                strokeWidth="1.5"
              />
              <path d="M42 7V77M7 42H77" stroke="var(--edge)" />
              {[p - 1, p].map(
                (t) =>
                  t >= 0 && (
                    <g
                      key={t}
                      transform={
                        'rotate(' + (-t * freq(j) * 180) / Math.PI + ' 42 42)'
                      }
                    >
                      <path
                        d="M42 42H77"
                        stroke={t === p ? 'currentColor' : 'var(--muted)'}
                        strokeWidth={t === p ? 2 : 1.5}
                        strokeDasharray={t === p ? undefined : '3 3'}
                      />
                      {t === p && (
                        <circle r="4" cx="77" cy="42" fill="currentColor" />
                      )}
                    </g>
                  ),
              )}
            </svg>
            <b>{freq(j)} rad</b>
          </div>
        ))}
      </div>
      <div className="sys-caption">
        Turn per slot.{' '}
        {p === 0
          ? 'All four start pointing right.'
          : 'A dashed hand marks the previous slot. A tiny turn can cover it almost exactly.'}
      </div>
      <div>
        <b>Pair {i}</b> turns {p} × {w} = {fmt(p * w)} radians. Read the tip’s
        height first (sine), then its horizontal position (cosine).
        <Equation>{String.raw`[\sin(${fmt(p * w)}),\cos(${fmt(p * w)})]\approx ${vec(code)}`}</Equation>
      </div>
      <Result>
        Add the pair to coordinates {i * 2 + 1} and {i * 2 + 2} of “cat”.
        <br />
        {vec(word)} + {vec(code)} ≈ <strong>{vec(add(word, code))}</strong>
      </Result>
    </Lab>
  );
}

const tokens = ['cat', 'chases', 'the', 'dog', 'it'];

function Bias() {
  const [b, set] = useState(0);
  const { start, scores, weights, mass } = biasedRow(contentScores, b);
  return (
    <Lab>
      <div>“cat chases the dog. It…” · “it” looks back from slot 4.</div>
      <Range
        label="Penalty per step"
        min={0}
        max={1}
        step={0.1}
        value={b}
        onChange={set}
      />
      <table className="ord-data ord-bias">
        <thead>
          <tr>
            <th>Key</th>
            <th>Gap</th>
            <th>Start − cost</th>
            <th>Score</th>
            <th>Share</th>
          </tr>
        </thead>
        <tbody>
          {tokens.map((word, i) => (
            <tr key={word}>
              <th>{word}</th>
              <td>{4 - i}</td>
              <td>
                {start[i]} − {fmt((4 - i) * b)}
              </td>
              <td>{fmt(scores[i])}</td>
              <td>
                <div
                  className="ord-score"
                  style={{ backgroundSize: 100 * weights[i] + '% 100%' }}
                >
                  {(100 * weights[i]).toFixed(1)}%
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="sys-caption">
        Slope m = {b} points per step. Subtract gap × m from each starting
        score, then turn all five scores into shares.
      </div>
      <Result>
        “cat” starts at 2. After the penalty, 2 − 4 × {b} = {fmt(scores[0])}.
        “dog” starts at 1, so 1 − {b} = {fmt(scores[3])}.{' '}
        {scores[0] > scores[3]
          ? 'The cat still leads.'
          : scores[3] === 0
            ? 'The dog ties with “it” for first place.'
            : 'The dog now leads.'}
      </Result>
      <div>
        <b>
          How did a score of {fmt(scores[0])} become{' '}
          {(weights[0] * 100).toFixed(1)}%?
        </b>
        <p>
          Softmax raises e (about 2.718) to each score. That gives “cat”{' '}
          {fmt(mass[0])} out of {fmt(sum(mass))} across all five words.
        </p>
        <Equation>{String.raw`\frac{e^{${fmt(scores[0])}}}{${fmt(sum(mass))}}\approx ${(weights[0] * 100).toFixed(1)}\%`}</Equation>
        <p className="sys-caption">
          Total ≈ {mass.map(fmt).join(' + ')}. We round after dividing.
        </p>
      </div>
    </Lab>
  );
}

function Dial({ q, k, title }: { q: number[]; k: number[]; title: string }) {
  return (
    <div>
      <b>{title}</b>
      <svg
        className="ml-orbit"
        viewBox="0 0 150 150"
        aria-label={title + '. Query ' + vec(q) + ' and key ' + vec(k)}
      >
        <circle cx="75" cy="75" r="60" fill="none" stroke="var(--edge)" />
        <path
          d="M4 75H146 M75 4V146"
          stroke="var(--edge)"
          strokeDasharray="3 4"
        />
        {[k, q].map(([u, v], i) => {
          const x = 75 + 45 * u,
            y = 75 - 45 * v;
          return (
            <g key={i} style={{ color: i ? 'var(--accent)' : 'var(--teal)' }}>
              <line
                x1="75"
                y1="75"
                x2={x}
                y2={y}
                stroke="currentColor"
                strokeWidth={i ? 2 : 4}
              />
              {i ? (
                <circle cx={x} cy={y} r="4" fill="currentColor" />
              ) : (
                <rect
                  x={x - 4}
                  y={y - 4}
                  width="8"
                  height="8"
                  fill="currentColor"
                />
              )}
            </g>
          );
        })}
      </svg>
      <div>
        Q [{fmt(q[0])},{' '}
        {title === 'Content' ? (
          <b className="lw-freq-y">{fmt(q[1])}</b>
        ) : (
          fmt(q[1])
        )}
        ]
      </div>
      <div>K {vec(k)}</div>
      <b>Dot ≈ {fmt(dot(q, k))}</b>
    </div>
  );
}
function Rotation() {
  const [p, set] = useState(0),
    [gap, move] = useState(4),
    [y, edit] = useState(0.5);
  const q = [1, y],
    k = key,
    angle = Math.PI / 6,
    a = rotate(q, (p + gap) * angle),
    b = rotate(k, p * angle);
  return (
    <Lab>
      <div className="ord-key">
        <b>● Q · “it” at {p + gap}</b>
        <b>■ K · “cat” at {p}</b>
      </div>
      <div className="ord-dials">
        <Dial q={q} k={k} title="Content" />
        <Dial q={a} k={b} title="After RoPE" />
      </div>
      <div>
        <b>Content dot product</b> · Multiply matching coordinates, then add.
        <p>
          {q[0]} × {k[0]} +{' '}
          <b className="lw-freq-y">{y < 0 ? '(' + y + ')' : y}</b> × {k[1]} ={' '}
          {fmt(dot(q, k))}
        </p>
      </div>
      <div className="sys-caption">
        Each slot adds 30° counterclockwise. Q turns {(p + gap) * 30}°, K turns{' '}
        {p * 30}°. Q turns {gap * 30}° more than K.
      </div>
      <p>
        Query y edits the highlighted second number in Content. Q’s first number
        stays 1 and K stays {vec(k)}.
      </p>
      <div className="ml-pair">
        <Range
          label="Query y"
          min={-1}
          max={1}
          value={y}
          step={0.25}
          onChange={edit}
        />
        <Steps label="Gap" value={gap} min={0} max={12} onChange={move} />
      </div>
      <Steps
        label="Slide both · key position"
        value={p}
        onChange={set}
        min={0}
        max={12}
      />
      <Result>
        After RoPE, the dot product is about <strong>{fmt(dot(a, b))}</strong>
        <br />
        Undo the shared {p * 30}°. Turn only Q by {gap} × 30° = {gap * 30}°
        against the original K →{' '}
        <strong>{fmt(dot(rotate(q, gap * angle), k))}</strong>.{' '}
        {gap === 12
          ? 'That’s a whole turn, so you get the original dot product again.'
          : gap === 0
            ? 'At zero gap the two arrows turn together.'
            : 'Both calculations depend on the gap, even as the two positions move.'}
      </Result>
      <details>
        <summary>Calculate the rotated dot product</summary>
        Multiply the two horizontal coordinates, then the two vertical ones. Add
        the products. Using rounded coordinates,
        <p>
          ({fmt(a[0])} × {fmt(b[0])}) + ({fmt(a[1])} × {fmt(b[1])}) ≈{' '}
          {fmt(dot(a, b))}.
        </p>
      </details>
    </Lab>
  );
}

function Biases() {
  const [kind, pick] = useState('Head A');
  const bucket = kind === 'Buckets',
    m = kind === 'Head A' ? 0.1 : 0.5;
  const { weights, scores } = bucket
    ? bucketShares()
    : biasedRow(contentScores, m);
  return (
    <Lab>
      <Choice
        label="Same starting scores · different distance rules"
        options={['Head A', 'Head B', 'Buckets']}
        value={kind}
        onChange={pick}
      />
      <div>
        {bucket
          ? 'Toy lookup · gap 0 adds 0, gap 1 adds 0.3, gaps 2–3 add −0.2, and gaps 4 or more add 0.1.'
          : 'ALiBi · subtract ' + m + ' points per step back from “it”.'}
      </div>
      <table className="ord-data ord-bias">
        <thead>
          <tr>
            <th>Word</th>
            <th>Gap</th>
            <th>{bucket ? 'Bucket' : 'Slope'}</th>
            <th>Bias</th>
            <th>Score</th>
            <th>Share</th>
          </tr>
        </thead>
        <tbody>
          {tokens.map((w, j) => {
            const gap = 4 - j,
              r = biasComparison(gap);
            return (
              <tr key={w} data-pair={bucket && (gap === 2 || gap === 3)}>
                <th>{w}</th>
                <td>{gap}</td>
                <td>{bucket ? r.bucket : m}</td>
                <td>{fmt(scores[j] - contentScores[j])}</td>
                <td>{fmt(scores[j])}</td>
                <td>
                  <div
                    className="ord-score"
                    style={{ backgroundSize: 100 * weights[j] + '% 100%' }}
                  >
                    {(weights[j] * 100).toFixed(1)}%
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <Result>
        {bucket ? (
          '“chases” and “the” both start at 0. Their gaps differ by one, but the same bucket gives both −0.2.'
        ) : (
          <>
            “cat” began one point ahead of “dog”. Its three extra steps cost{' '}
            {fmt(3 * m)} points more.{' '}
            <strong>
              {m === 0.1 ? 'The cat keeps the lead.' : 'The dog overtakes it.'}
            </strong>
          </>
        )}
      </Result>
    </Lab>
  );
}

function Head() {
  const [gap, move] = useState(4),
    [i, pick] = useState(0);
  const { rows, total, scaled } = wholeHead(gap),
    row = rows[i];
  return (
    <Lab>
      <div>
        Each of the four pairs starts with Q = {vec(query)} and K = {vec(key)}.
        Keep K at slot 0.
      </div>
      <Steps label="Gap" min={0} max={24} value={gap} onChange={move} />
      <Pairs value={i} onChange={pick} />
      <table className="ord-data">
        <thead>
          <tr>
            <th>Pair</th>
            <th>Rad / step</th>
            <th>Q turn (rad)</th>
            <th>Dot</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, j) => (
            <tr key={j} data-pair={i === j}>
              <th>{j}</th>
              <td>{r.rate}</td>
              <td>{fmt(r.angle)}</td>
              <td>{fmt(r.contribution)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div>
        <b>Pair {i}</b> · {gap} × {row.rate} = {fmt(row.angle)} radians. Q
        becomes {vec(row.q)}. Multiply its first number by 0.5 and its second by
        1, then add to get {fmt(row.contribution)}.
      </div>
      <Result>
        Sum of four dots ≈ {fmt(total)}. Divide by the square root of the head
        width, √8. The score from “it” to “cat” is{' '}
        <strong>{fmt(scaled)}</strong> before softmax.
      </Result>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'absolute',
      label: 'Absolute positions',
      title: (
        <>
          Where did <em>“cat”</em> land?
        </>
      ),
      intro: (
        <>
          {' '}
          <p className="lead">
            Treat each word as one token. Look up “cat” in the vocabulary and
            you get a row of eight numbers, its embedding. It’s the same row in
            both headlines.
          </p>
          <p className="lead">
            Now look up a second row by position. A model like nanoGPT learns
            both tables by adjusting their numbers to make the next token in
            training text more likely. When we use the trained model, both
            tables stay fixed.
          </p>
        </>
      ),
      tryThis:
        'Move “cat” from slot 2 to slot 0. Which row do we select now? Now try slot 7.',
      Lab: Absolute,
      caption:
        'These are invented values. A dimension is one coordinate in the list. Each position row needs eight coordinates so we can add it to “cat” one number at a time.',
      takeaway:
        'The learned table gives each slot its own adjustable row. That works well within a fixed limit. To get a vector for a new slot without adding a row, we need a rule.',
      explain: 'What do the eight numbers mean?',
      deeper: (
        <>
          <p>
            The model can use combinations of coordinates to represent patterns.
            There’s no predefined coordinate for “animal” or “does the chasing”.
            During training, an error in the next-token prediction can change
            the word and position rows that helped produce it.
          </p>
          <p>
            Choosing None removes this particular source of order information.
            Other mechanisms, like hiding future words, can still give clues
            about order.
          </p>
        </>
      ),
    },
    {
      id: 'waves',
      label: 'Sinusoidal positions',
      title: (
        <>
          Can a formula replace <em>the table?</em>
        </>
      ),
      intro:
        'Picture a clock hand that moves one step for every word. Its height alone is ambiguous. At three and nine o’clock the tip has the same height. Its horizontal position tells you which side it’s on. That’s why the original Transformer uses two numbers per hand.',
      tryThis:
        'Move back from slot 7 to 6. Compare pair 0 with pair 3. Which hand barely moves?',
      Lab: Waves,
      caption:
        'One full turn is 2π radians, about 6.28. Four hands fill the same eight dimensions with four sine and cosine pairs. The earlier learned table didn’t require pairs.',
      takeaway:
        'Fast hands distinguish neighbours. A slower hand can still be on its first turn after a fast one has gone all the way round. But adding a word at the start moves every hand. Could we work with the distance between words directly?',
      explain: 'Where do the four speeds come from?',
      deeper: (
        <>
          <p>
            The original Transformer picks a base of 10,000. For width 8 and
            pair number i from 0 to 3, the formula gives 1, 0.1, 0.01 and 0.001
            radians per step. Call that speed ω. The angle at slot p is p times
            ω.
          </p>
          <Equation>{String.raw`\omega_i=10000^{-2i/8},\quad \theta_i=p\,\omega_i`}</Equation>
          <p>
            These frequencies are fixed. Being able to compute later slots says
            nothing yet about how well the model will use them.
          </p>
        </>
      ),
    },
    {
      id: 'relative',
      label: 'Relative bias',
      title: (
        <>
          How far back is <em>“cat”?</em>
        </>
      ),
      intro: (
        <>
          <p className="lead">
            Keep the chase going. “Cat chases the dog. It…” To gather
            information, “it” sends a list of numbers called a query. Every word
            offers a key. A stronger match gives a higher attention score.
          </p>
          <p className="lead">
            Give “cat” a head start of one point over “dog”. Can distance
            reverse the lead? Subtract a penalty for each step back. That change
            to the score is a relative bias. The cost of one step is the slope
            m.
          </p>
        </>
      ),
      tryThis:
        'Compare slopes 0.3 and 0.4. Why does “dog” pass “cat” between them?',
      Lab: Bias,
      caption:
        'Made-up starting scores, one token per word. Softmax turns the adjusted scores into shares of the information each word supplies. They don’t tell us which animal “it” refers to.',
      takeaway:
        '“cat” is three steps farther away. It gives up its one-point lead when three penalties total one point. Would we want every part of a model to favour recent words that strongly?',
      explain: 'Where does the starting score come from?',
      deeper: (
        <>
          <p>
            At slot i the query q is compared with the key k at slot j. Multiply
            matching coordinates and add the products. That’s the dot product.
            Divide by the square root of the number of coordinates d to get the
            starting score, then subtract the slope times the gap.
          </p>
          <Equation>{String.raw`s_{ij}=\frac{q_i^\top k_j}{\sqrt d}-m(i-j)`}</Equation>
          <p>
            Here we only look at the current and earlier words, so i − j is
            never negative.
          </p>
        </>
      ),
    },
    {
      id: 'biases',
      label: 'Heads and buckets',
      title: (
        <>
          How close is <em>close enough?</em>
        </>
      ),
      intro:
        'A model can run several attention comparisons in parallel. Each is a head with its own queries and keys. ALiBi gives each head a fixed slope. A gentle slope leaves room for distant clues, while a steep one favours nearby words. T5 takes another approach. It groups gaps into ranges called buckets and learns a score adjustment for each range.',
      tryThis:
        'Compare heads A and B. Now switch to Buckets. Which two gaps get the same adjustment?',
      Lab: Biases,
      caption:
        'We hold the five content scores fixed to isolate distance. Real heads can differ in both content and slope. The bucket values here stand in for learned numbers.',
      takeaway:
        'A bucket can reward or penalise a whole range. But every word at that distance gets the same adjustment in that head. What if the effect of distance depended on the words themselves?',
      explain: 'How many buckets does T5 use?',
      deeper: (
        <p>
          The T5 paper uses 32 buckets. Short distances get fine distinctions,
          while long ranges grow roughly logarithmically. Very distant tokens
          share one bias for a given direction and head. Our four buckets
          illustrate a single direction.
        </p>
      ),
    },

    {
      id: 'rotation',
      label: 'Rotary embeddings',
      title: (
        <>
          What changes when <em>both turn?</em>
        </>
      ),
      intro: (
        <>
          <p className="lead">
            A head uses two learned matrices to turn the current word vectors
            into a query Q and a key K. Each row of a matrix makes one
            coordinate by multiplying matching numbers and adding.
          </p>
          <p className="lead">
            Imagine the query matrix halves both numbers of “it”, turning [2, 1]
            into [1, 0.5]. The key matrix halves only the first number of “cat”,
            turning [1, 1] into [0.5, 1]. Draw each result as an arrow, x across
            and y up.
          </p>
          <p className="lead">
            Rotary position embeddings (RoPE) turn each arrow by its slot number
            times a fixed angle. What does that do to their match?
          </p>
        </>
      ),
      tryThis:
        'Slide both words. Compare the dot product with what you get by changing just the gap. Then edit Query y.',
      Lab: Rotation,
      caption:
        'Content shows the original vectors. After RoPE shows the same vectors turned counterclockwise. These toy dot products are unscaled. A head with just these two coordinates would divide the rotated dot by √2 before softmax. The earlier table used separate example scores.',
      takeaway:
        'Sliding both adds the same turn, so their lengths and the angle between them stay fixed. But 12 steps × 30° = 360°. This particular pair can’t tell a gap of 12 from zero. Can several pairs help?',
      explain: 'Why does the shared turn cancel?',
      deeper: (
        <>
          <p>
            Call the rotation matrix for angle θ R. Its transpose turns the
            other way.
          </p>
          <Equation>{String.raw`R(\theta)=\begin{bmatrix}\cos\theta&-\sin\theta\\ \sin\theta&\cos\theta\end{bmatrix}`}</Equation>
          <p>
            If Q turns by a and K by b, rotate them both back by b. This leaves
            only the extra turn on Q.
          </p>
          <Equation>{String.raw`(R(a)q)^\top R(b)k=(R(a-b)q)^\top k`}</Equation>
          <p>
            This identity assumes fixed content. Earlier layers can change the
            original vectors when the surrounding text changes.
          </p>
        </>
      ),
    },
    {
      id: 'frequencies',
      label: 'A full head',
      title: (
        <>
          What if one pair <em>repeats?</em>
        </>
      ),
      intro:
        'Give the query and key eight coordinates each. Split them into four pairs and borrow the four speeds from the clock hands. Even pair 0 has a new speed. It now turns 1 radian (about 57°) per step, so 12 steps no longer make one full turn. Each pair rotates its own query and key coordinates.',
      tryThis:
        'Compare gaps 0 and 12. Does the whole score repeat? Follow the fastest and slowest pairs.',
      Lab: Head,
      caption:
        'These are four pairs within one head. We repeat the same two content coordinates to isolate the effect of speed. A real projection can give each pair different numbers.',
      takeaway:
        'Swap “cat” and “dog” in the headline and their distances to “it” change. RoPE can change the score even with the same content. Add a word before both and the gaps stay fixed. What happens when the chase runs longer than any story the model saw in training?',
      explain: 'Why add the four dot products?',
      deeper: (
        <p>
          A dot product adds one product per coordinate. Grouping eight of them
          into four pairs gives the same sum. The head then scales the sum by
          1/√8 and compares it with scores for the other keys using softmax.
          Different speeds reduce some ambiguities, but the score alone cannot
          recover every gap or tell us who’s chasing whom.
        </p>
      ),
    },
  ],
  <p>
    The original <a href="/transformer#attention">Transformer</a> used
    sinusoidal positions. nanoGPT uses a learned table, while LLaMA uses rotary
    embeddings. Each changes what the model can use to reason about word order.
  </p>,
  [
    [
      'nanoGPT · token and position lookup',
      'https://github.com/karpathy/nanoGPT/blob/master/model.py#L153-L170',
    ],
    ['Attention Is All You Need · §3.5', '1706.03762'],
    ['Relative position representations', '1803.02155'],
    ['ALiBi', '2108.12409'],
    ['T5 · §2.1', '1910.10683'],
    [
      'T5X · mapping distances to buckets',
      'https://github.com/google-research/t5x/blob/main/t5x/examples/t5/layers.py#L508-L568',
    ],
    ['RoFormer', '2104.09864'],
    ['LLaMA', '2302.13971'],
  ],
);
