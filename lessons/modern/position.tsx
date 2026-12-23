/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import {
  Lab,
  Range,
  Choice,
  Strip,
  Result,
  Bars,
  lesson,
  fmt,
  vec,
} from './ui';
import { rotate, dot, sinusoid, add, relative, seq } from './model';
function Absolute() {
  const [p, set] = useState(2),
    [kind, choose] = useState('Learned');
  const learned = [
    [0.5, 0.1],
    [-0.4, 0.2],
    [0.7, -0.4],
    [0.8, 0.9],
    [-0.4, -0.6],
    [0.1, 0.1],
  ];
  const x = [1, -0.5],
    code = kind === 'Learned' ? learned[p] : sinusoid(p).slice(0, 2);
  return (
    <Lab>
      <Strip
        label="Same word, different slot"
        values={seq(8).map((i) => (i === p ? 'cat' : '·'))}
        active={seq(8).map((i) => i === p)}
      />
      <Range label="Position" min={0} max={7} value={p} onChange={set} />
      <Choice
        label="Position vector"
        options={['Learned', 'Sinusoidal', 'None']}
        value={kind}
        onChange={choose}
      />
      {kind === 'None' ? (
        <Result>The input stays {vec(x)} in every slot.</Result>
      ) : code ? (
        <>
          <Bars
            names={['Word x', 'Word y', 'Position x', 'Position y']}
            values={[...x, ...code]}
            limit={1}
          />
          <Result>
            {vec(x)} + {vec(code)} = <strong>{vec(add(x, code))}</strong>
          </Result>
        </>
      ) : (
        <Result>
          This six-row table ends at position 5. There’s no vector to look up
          here.
        </Result>
      )}
    </Lab>
  );
}
function Bias() {
  const [b, set] = useState(0),
    scores = [2, 0, 0, 1, 0],
    words = ['cat', 'sat', 'by', 'dog', 'it'],
    w = relative(scores, b);
  return (
    <Lab>
      <Strip values={words} />
      <Range
        label="Penalty per step"
        min={0}
        max={1}
        step={0.1}
        value={b}
        onChange={set}
      />
      <Bars names={words} values={w} limit={1} percent />
      <Result>
        “cat” starts at 2 and pays 4 × {b}. “dog” starts at 1 and pays {b}.
        Their scores become{' '}
        <strong>
          {fmt(2 - 4 * b)} and {fmt(1 - b)}
        </strong>{' '}
        before softmax.
      </Result>
    </Lab>
  );
}
function Rotation() {
  const [p, set] = useState(1),
    [gap, move] = useState(2),
    [x, edit] = useState(0.5);
  const q = [1, x],
    k = [0.5, 1],
    angle = Math.PI / 6,
    a = rotate(q, (p + gap) * angle),
    b = rotate(k, p * angle);
  return (
    <Lab>
      <svg
        className="ml-orbit"
        viewBox="0 0 310 216"
        aria-label="Rotated query Q and key K share the same origin"
      >
        <circle cx="155" cy="108" r="94" fill="none" stroke="var(--edge)" />
        <path
          d="M50 108H260 M155 4V212"
          stroke="var(--edge)"
          strokeDasharray="3 4"
        />
        {[b, a].map(([u, v], i) => (
          <g key={i} style={{ color: i ? 'var(--accent)' : 'var(--teal)' }}>
            <line
              x1="155"
              y1="108"
              x2={155 + 62 * u}
              y2={108 - 62 * v}
              stroke="currentColor"
              strokeWidth={i ? 3 : 5}
            />
            <circle
              cx={155 + 62 * u}
              cy={108 - 62 * v}
              r="5"
              fill="currentColor"
            />
            <text x={i ? 263 : 6} y="24" style={{ fill: 'currentColor' }}>
              {i ? 'Q · ' + (p + gap) : 'K · ' + p}
            </text>
          </g>
        ))}
      </svg>
      <Range
        label="Slide both · key position"
        value={p}
        onChange={set}
        min={0}
        max={12}
      />
      <div className="ml-pair">
        <Range label="Gap" value={gap} min={0} max={12} onChange={move} />
        <Range
          label="Query y"
          min={-1}
          max={1}
          value={x}
          step={0.25}
          onChange={edit}
        />
      </div>
      <Result>
        Q′ {vec(a)} · K′ {vec(b)} = <strong>{fmt(dot(a, b))}</strong>
        <br />
        Rotate only Q by {gap * 30}° instead. Its dot product with K is{' '}
        <strong>{fmt(dot(rotate(q, gap * angle), k))}</strong>.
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
          Which “cat” came <em>first?</em>
        </>
      ),
      intro:
        'Move the word “cat” to a different slot. Its embedding, the pair of numbers representing the word here, stays the same. How could a model tell that it moved? Try adding a second vector that depends on the slot.',
      tryThis:
        'Move past slot 5 with the learned table. Switch to a sinusoid and watch the two coordinates.',
      Lab: Absolute,
      caption:
        'A made-up table stands in for learned embeddings. The sinusoid shows the first pair of coordinates.',
      takeaway:
        'A formula gives you a vector at any index. That alone tells you nothing about how well the model will use it.',
      explain: 'Why use several frequencies?',
      deeper: (
        <p>
          Pair i uses sin(pωᵢ) and cos(pωᵢ), where ωᵢ = 10000^(−2i/d). A fast
          pair can wrap many times while a slow one hardly moves. A learned
          table instead gets a separate row of trainable parameters for each
          slot. Causal masking also supplies ordering information, even if these
          vectors are absent.
        </p>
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
        'When “it” looks back, the distance to a noun may matter more than its page number. Instead of changing each word vector, change the score between two words.',
      tryThis:
        'Start with no penalty. How large a penalty makes the nearer dog outweigh the cat?',
      Lab: Bias,
      caption:
        'One invented row of attention. The bars show the share of the value mixture, unrelated to any actual pronoun prediction.',
      takeaway:
        'The same distance penalty applies if the whole phrase moves ten slots. At a penalty above ⅓, the nearer noun wins here.',
      explain: 'Where does the bias go?',
      deeper: (
        <p>
          For each allowed pair add b(i−j) to the scaled query–key score before
          softmax. Here b(r) = −mr, a single ALiBi-style slope. T5 learns biases
          for distance buckets. Shaw-style relative representations can also
          interact with query vectors.
        </p>
      ),
    },
    {
      id: 'rotation',
      label: 'Rotary embeddings',
      title: (
        <>
          Can the dot product <em>measure distance?</em>
        </>
      ),
      intro:
        'Can we make distance part of the score without a separate penalty? Rotary position embeddings (RoPE) turn pairs of query and key coordinates like hands on a clock. A common turn changes both vectors but preserves the angle between them.',
      tryThis:
        'Slide both positions, then change just the gap. Try a gap of 12. Why does the score repeat?',
      Lab: Rotation,
      caption:
        'One pair, 30° per token. Q starts at [1, y] and K at [0.5, 1]. Raw dot products use unrounded coordinates.',
      takeaway:
        'The score depends on the content and relative offset. One frequency repeats after a full turn, so models use many pairs.',
      explain: 'Why does the starting position cancel?',
      deeper: (
        <p>
          Rotations preserve lengths and R(a)ᵀR(b) = R(b−a). With query position
          m and key position n the score is qᵀR((n−m)ω)k. Equivalently rotate q
          by (m−n)ω. This identity holds for fixed input vectors. Their upstream
          context can still change.
        </p>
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
