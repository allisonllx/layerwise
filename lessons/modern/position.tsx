/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import { Equation } from '../../components/equation';
import { Lab, Range, Choice, Strip, Result, lesson, fmt, vec } from './ui';
import { rotate, dot, sinusoid, add, biasedRow, seq, freq, sum } from './model';
import './order.css';

const learned = [
  [0.5, 0.1],
  [-0.4, 0.2],
  [0.7, -0.4],
  [0.8, 0.9],
  [-0.4, -0.6],
  [0.1, 0.1],
];
const cat = [1, -0.5, 0, 0.5, -1, 1, 0.5, 0];
function Absolute() {
  const [p, set] = useState(2),
    [kind, choose] = useState('Learned'),
    [pair, pick] = useState(0);
  const sine = kind === 'Sinusoidal',
    i = sine ? pair : 0,
    w = freq(i),
    word = cat.slice(2 * i, 2 * i + 2),
    code = sine ? sinusoid(p).slice(2 * i, 2 * i + 2) : learned[p];
  return (
    <Lab>
      <div className="ord-slots">
        <Strip
          label="Eight slots · token position starts at 0"
          values={seq(8).map((j) => (j === p ? 'cat' : j))}
          active={seq(8).map((j) => j === p)}
        />
      </div>
      <Range label="Position" min={0} max={7} value={p} onChange={set} />
      <Choice
        label="Position vector"
        options={['None', 'Learned', 'Sinusoidal']}
        value={kind}
        onChange={choose}
      />
      <div>
        <div className="sys-caption">
          “cat” embedding · eight numbers grouped into four pairs
        </div>
        <div className="ord-pairs">
          {seq(4).map((j) => (
            <div key={j} data-current-pair={i === j}>
              <small>Pair {j}</small>
              <b>{vec(cat.slice(j * 2, j * 2 + 2))}</b>
            </div>
          ))}
        </div>
      </div>
      {kind === 'Learned' && (
        <details>
          <summary>Where did the position numbers come from?</summary>
          We made up these six rows to stand in for the first pair of a learned
          table. During training the model can adjust each row separately.
          <div className="ord-learned">
            {learned.map((v, j) => (
              <div key={j} data-current-pair={p === j}>
                Slot {j}
                <br />
                <b>{vec(v)}</b>
              </div>
            ))}
          </div>
        </details>
      )}
      {sine && (
        <>
          <Range
            label="Pair index"
            min={0}
            max={3}
            value={pair}
            onChange={pick}
          />
          <div>
            Each step adds {w} {w === 1 ? 'radian' : 'radians'} to this pair’s
            angle. At slot {p} the angle is {p} × {w} = {fmt(p * w)}.
            <Equation>{String.raw`[\sin(${fmt(p * w)}),\ \cos(${fmt(p * w)})]\approx ${vec(code)}`}</Equation>
          </div>
        </>
      )}
      {kind === 'None' ? (
        <Result>
          The first pair stays {vec(word)} in every slot. No position
          information enters through this lookup.
        </Result>
      ) : code ? (
        <Result>
          Pair {i} · word + {sine ? 'sine and cosine' : 'table row ' + p}
          <br />
          {vec(word)} + {vec(code)} = <strong>{vec(add(word, code))}</strong>
        </Result>
      ) : (
        <Result>
          This six-row table ends at position 5. There’s no vector to look up
          here.
        </Result>
      )}
    </Lab>
  );
}

const tokens = ['cat', 'sat', 'by', 'dog', 'it'];
function Bias() {
  const [b, set] = useState(0);
  const { start, scores, weights, mass } = biasedRow([2, 0, 0, 1, 0], b);
  return (
    <Lab>
      <div>Query “it” · how much of each word’s value will it use?</div>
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
        Cost = gap × penalty. The starting scores are made up. A score of zero
        still gets a share.
      </div>
      <Result>
        “cat” loses 4 × {b} = {fmt(4 * b)}. “dog” loses {b}.{' '}
        {scores[0] > scores[3]
          ? 'The cat still leads.'
          : scores[3] === 0
            ? 'The dog ties with “it” for first place.'
            : 'The dog now leads.'}
      </Result>
      <details>
        <summary>Where does the cat’s percentage come from?</summary>
        Softmax raises e (about 2.718) to each score. Even negative scores now
        get a positive number. Divide the cat’s number by the total for all five
        words.
        <Equation>{String.raw`\frac{e^{${fmt(scores[0])}}}{${fmt(sum(mass))}}\approx ${(weights[0] * 100).toFixed(1)}\%`}</Equation>
        <p className="sys-caption">
          Total ≈ {mass.map(fmt).join(' + ')}. Calculations use unrounded
          values.
        </p>
      </details>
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
      <div>Q {vec(q)}</div>
      <div>K {vec(k)}</div>
    </div>
  );
}
function Rotation() {
  const [p, set] = useState(1),
    [gap, move] = useState(2),
    [y, edit] = useState(0.5);
  const q = [1, y],
    k = [0.5, 1],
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
      <div className="sys-caption">
        Each slot adds 30° counterclockwise. Q turns {(p + gap) * 30}°, K turns{' '}
        {p * 30}°. Q turns {gap * 30}° more than K.
      </div>
      <div className="ml-pair">
        <Range
          label="Query y"
          min={-1}
          max={1}
          value={y}
          step={0.25}
          onChange={edit}
        />
        <Range label="Gap" value={gap} min={0} max={12} onChange={move} />
      </div>
      <Range
        label="Slide both · key position"
        value={p}
        onChange={set}
        min={0}
        max={12}
      />
      <Result>
        Dot product after rotation ≈ <strong>{fmt(dot(a, b))}</strong>
        <br />
        Rotate just Q by {gap * 30}° and score against the original K →{' '}
        <strong>{fmt(dot(rotate(q, gap * angle), k))}</strong>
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

export default lesson(
  [
    {
      id: 'absolute',
      label: 'Absolute positions',
      title: (
        <>
          How can “cat” <em>change places?</em>
        </>
      ),
      intro:
        '“Cat chases dog” and “dog chases cat” tell different stories. But looking up “cat” in a model’s vocabulary gives the same list of numbers, or embedding, both times. Add a second list for its position, matching numbers one by one.',
      tryThis:
        'Move “cat” past slot 5. Switch to Sinusoidal. Compare pair 0 with pair 3 as you move back one slot.',
      Lab: Absolute,
      caption:
        'The word and table entries are invented stand-ins for learned weights. Each highlighted pair contains two consecutive coordinates. Pair 0 uses the first two, pair 1 the next two, and so on.',
      takeaway:
        'A learned position table needs an entry per slot. A formula can keep going. But if the whole sentence moves, its position vectors change even though the words are still the same distance apart.',
      explain: 'How fast does each pair turn?',
      deeper: (
        <>
          <p>
            Picture the tip of a clock hand. A full turn is 2π radians. For pair{' '}
            <i>i</i>, multiply the slot <i>p</i> by its speed ω to find the
            angle. Sine gives the hand’s vertical coordinate, cosine the
            horizontal one.
          </p>
          <Equation>{String.raw`\omega_i=10000^{-2i/8},\quad \theta_i=p\,\omega_i`}</Equation>
          <p>
            The denominator is our embedding width. The four speeds are 1, 0.1,
            0.01 and 0.001 radians per step. The fastest pair changes quickly
            between neighbours. The slowest can distinguish distant positions
            across many turns of the first. Even without these codes, a causal
            mask gives some clues about order.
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
      intro:
        'Imagine reading “Cat sat by Dog. It…” The token “it” asks a question with a vector called a query. Each word offers a key. Their match gives a starting score. If nearby words are often useful, we can subtract a little for each step back. This change to the score is a relative bias.',
      tryThis:
        'Why is the gap to “cat” four? Compare the two nouns at penalties of 0.3 and 0.4. Watch the share for “it” too.',
      Lab: Bias,
      caption:
        'Five tokens, ignoring punctuation. These percentages are attention weights in one head. They do not predict which noun the pronoun refers to.',
      takeaway:
        '“cat” starts one point ahead but sits three steps farther away. Above a penalty of one third, “dog” gets more weight. Moving the whole phrase keeps the gaps unchanged.',
      explain: 'How does the bias enter attention?',
      deeper: (
        <>
          <p>
            For query position <i>i</i> and key position <i>j</i>, the dot
            product multiplies matching coordinates and sums them. Divide by the
            square root of the key width <i>d</i> to get the starting score.
            Then subtract the distance cost at rate <i>m</i>.
          </p>
          <Equation>{String.raw`s_{ij}=\frac{q_i^\top k_j}{\sqrt d}-m(i-j)`}</Equation>
          <p>
            ALiBi fixes a different slope for each head. T5 learns a bias for
            each distance bucket. Neither requires a new word embedding at every
            position.
          </p>
        </>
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
      intro:
        'A penalty always favours shorter gaps, all else equal. Rotary position embeddings (RoPE) let the content decide how a gap affects the match. Start with a query and key, then rotate each by its own slot number times 30°.',
      tryThis:
        'Change Query y. Both views change because you edited the original query. Change Gap. Only the rotated view changes. Now slide both. Does their match change?',
      Lab: Rotation,
      caption:
        'A new toy pair for “it” and “cat”. Each vector lists horizontal then vertical coordinates. The dots and squares mark the tips. The display rounds coordinates after calculating the raw dot product.',
      takeaway:
        'A shared turn preserves lengths and the angle between the vectors. A gap of 12 gives a full extra turn here. A real head combines pairs turning at many speeds.',
      explain: 'Why does the shared turn cancel?',
      deeper: (
        <>
          <p>
            Call the rotation matrix for angle θ <i>R</i>. Its transpose turns
            the other way.
          </p>
          <Equation>{String.raw`R(\theta)=\begin{bmatrix}\cos\theta&-\sin\theta\\ \sin\theta&\cos\theta\end{bmatrix}`}</Equation>
          <p>
            If Q turns by <i>a</i> and K by <i>b</i>, rotate them both back by{' '}
            <i>b</i>. This leaves only the extra turn on Q.
          </p>
          <Equation>{String.raw`(R(a)q)^\top R(b)k=(R(a-b)q)^\top k`}</Equation>
          <p>
            This identity assumes fixed content. In a full model, earlier layers
            can also change the vectors when the surrounding text changes.
          </p>
        </>
      ),
    },
  ],
  <p>
    The original <a href="/transformer#attention">Transformer</a> paper used
    sinusoids. LLaMA uses RoPE on queries and keys. The 30° turn above is a
    teaching choice.
  </p>,
  [
    ['Attention Is All You Need · §3.5', '1706.03762'],
    ['Relative position representations', '1803.02155'],
    ['ALiBi', '2108.12409'],
    ['T5', '1910.10683'],
    ['RoFormer', '2104.09864'],
    ['LLaMA', '2302.13971'],
  ],
);
