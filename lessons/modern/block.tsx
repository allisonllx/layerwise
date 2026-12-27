/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import { Equation } from '../../components/equation';
import {
  Lab,
  Range,
  Choice,
  Strip,
  Result,
  Bars,
  lesson,
  vec,
  fmt,
} from './ui';
import { swiglu, seq, silu } from './model';
import { normalise, functions, activate, decoder } from './flow';
import './flow.css';

import type { Question } from '../../components/prediction';

export const transfer: Question = [
  'Imagine a branch where both gate multipliers are zero and there are no biases. What leaves the whole block?',
  ['A zero vector', 'The vector that entered that branch'],
  1,
  'Multiplying by zero removes both features. The branch adds zero, so the residual stream still carries its input, including any clue from attention.',
];
function Branches() {
  const [word, set] = useState('canoe');
  const [share, mix] = useState(0.75);
  const clue = word === 'canoe' ? 1 : -1;
  const r = decoder(share, clue);
  return (
    <Lab>
      <Choice
        label="We took the … to the bank."
        options={['canoe', 'cash']}
        value={word}
        onChange={set}
      />
      <Range
        label={'Attention share for “' + word + '”'}
        min={0}
        max={1}
        step={0.05}
        value={share}
        onChange={mix}
      />
      <div className="flow-layers">
        <span>
          “bank” starts at <b>{vec(r.input)}</b>
        </span>
        <div>
          <b>Attention</b> · read other tokens
          <br />
          {share} × {vec([0, clue])} + {fmt(1 - share)} × [0, 0]
        </div>
        <span>
          {vec(r.input)} + {vec(r.context)} = <b>{vec(r.mid)}</b>
        </span>
        <div>
          <b>Feed-forward</b> · read just “bank”
          <br />
          Rescale a copy · divide by √((1² + ({fmt(r.mid[1])})²) ÷ 2) ≈{' '}
          {fmt(normalise(r.mid, false).divisor)} → {vec(r.copy)}
          <br />
          Only the positive part of coordinate two goes into the update
        </div>
        <span>
          {vec(r.mid)} + {vec(r.update)} = <b>{vec(r.out)}</b>
        </span>
      </div>
      <Result>
        “{word}” contributed {fmt(r.context[1])} to the second coordinate. The
        local branch adds <strong>{fmt(r.update[1])}</strong> more.{' '}
        {share === 0
          ? 'The clue gets no say.'
          : clue < 0
            ? 'The negative clue survives on the skip path.'
            : 'Both branches reinforce this clue.'}
      </Result>
    </Lab>
  );
}
function Norm() {
  const [shift, set] = useState(3),
    [scale, gain] = useState(1);
  const base = [-2, -1, 1, 2];
  const x = base.map((v) => v * scale + shift);
  const rms = normalise(x, false),
    layer = normalise(x, true);
  return (
    <Lab>
      <div className="ml-pair">
        <Range label="Scale" value={scale} min={0} max={4} onChange={gain} />
        <Range label="Offset" value={shift} min={-5} max={5} onChange={set} />
      </div>
      <Strip
        label={scale + ' × ' + vec(base) + ' then add ' + shift + ' to each'}
        values={x}
      />
      <table className="flow-table" aria-label="Normalisation steps">
        <thead>
          <tr>
            <th>Operation</th>
            <th>RMSNorm</th>
            <th>LayerNorm</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>Subtract mean?</th>
            <td>No</td>
            <td>Yes · mean {fmt(layer.mean)}</td>
          </tr>
          <tr>
            <th>Now square these</th>
            <td>{vec(x)}</td>
            <td>{vec(layer.values)}</td>
          </tr>
          <tr>
            <th>Mean square</th>
            {[rms, layer].map((r, i) => (
              <td key={i}>{r.squares} ÷ 4</td>
            ))}
          </tr>
          <tr className="flow-output">
            <th>Divide by root</th>
            <td>{fmt(rms.divisor)}</td>
            <td>{fmt(layer.divisor)}</td>
          </tr>
        </tbody>
      </table>
      <div className="ml-pair">
        {[rms, layer].map((r, i) => (
          <div key={i}>
            <strong>{i ? 'LayerNorm' : 'RMSNorm'}</strong>
            <Bars
              names={r.values.map((v, j) => '№' + (j + 1) + ' · ' + v)}
              symmetric
              values={r.out}
              limit={2}
            />
          </div>
        ))}
      </div>
      <Result>
        To avoid dividing by zero we add 0.000001 before each square root. First
        coordinate after RMSNorm{' '}
        <strong>
          {x[0]} ÷ {fmt(rms.divisor)} ≈ {fmt(rms.out[0])}
        </strong>
        .{' '}
        {scale === 0
          ? 'Subtracting the shared value leaves only zeros for LayerNorm.'
          : shift === 0
            ? 'The mean is zero. The two methods agree.'
            : 'Change the offset. Only LayerNorm subtracts it back out.'}
      </Result>
    </Lab>
  );
}
function Curve() {
  const [kind, pick] = useState<(typeof functions)[number]>('GELU'),
    [t, set] = useState(-1),
    [v, edit] = useState(1);
  const gated = kind === 'GEGLU' || kind === 'SwiGLU';
  const gate = kind === 'SwiGLU' ? 'SiLU' : kind === 'GEGLU' ? 'GELU' : kind;
  const input = (i: number) => i / 40 - 3;
  const px = (t: number) => 180 + 46 * t,
    py = (y: number) => (gated ? 106 - 14 * y : 148 - 42 * y);
  const ticks = gated ? [-6, -3, 0, 3, 6] : [-1, 0, 1, 2, 3];
  const y = activate(kind, t, v);
  const points = seq(241)
    .map((i) => px(input(i)) + ',' + py(activate(kind, input(i), v)))
    .join(' ');
  return (
    <Lab>
      <Choice
        label="Transform one channel"
        options={functions}
        value={kind}
        onChange={pick}
      />
      <svg
        viewBox="0 0 350 218"
        className="flow-chart"
        aria-label={
          kind +
          ' output versus input t from −3 to 3. At ' +
          t +
          ' the result is ' +
          fmt(y) +
          '.'
        }
      >
        {ticks.map((t) => (
          <g key={t}>
            <path
              d={'M42 ' + py(t) + 'h276'}
              stroke={t === 0 ? 'var(--muted)' : 'var(--line)'}
            />
            <text x={30} y={py(t) + 5} textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        <path d="M180 22V190" stroke="var(--muted)" />
        {[-3, -2, -1, 0, 1, 2, 3].map((t) => (
          <text key={t} x={px(t)} y={211} textAnchor="middle">
            {t}
          </text>
        ))}
        <polyline
          points={points}
          fill="none"
          stroke="var(--teal)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d={'M' + px(t) + ' 190V' + py(y) + 'H42'}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.75"
          strokeDasharray="4 3"
        />
        <circle cx={px(t)} cy={py(y)} fill="var(--accent)" r="6" />
      </svg>
      <div className="ml-pair">
        <Range
          label="Input t"
          min={-3}
          max={3}
          step={0.1}
          value={t}
          onChange={set}
        />
        {gated && (
          <Range
            label="Second feature v"
            min={-2}
            max={2}
            step={0.25}
            value={v}
            onChange={edit}
          />
        )}
      </div>
      <Result>
        Output · {gate}({t}){gated ? ' × ' + v : ''} ≈ <strong>{fmt(y)}</strong>
        <br />
        {kind === 'ReLU' ? (
          'Keep positive inputs. Send the rest to zero.'
        ) : kind === 'GELU' ? (
          'GELU softens the cutoff. Some negative inputs still get through.'
        ) : (
          <>
            Use {gate}({t}) ≈{' '}
            {fmt(kind === 'GEGLU' ? activate('GELU', t, 1) : silu(t))} as a
            multiplier on a separate feature.
          </>
        )}
      </Result>
    </Lab>
  );
}
function Gate() {
  const [x, set] = useState(-1),
    [y, edit] = useState(2),
    [h, width] = useState(3);
  const up = [
    [1, 1],
    [1, -1],
  ];
  const r = swiglu(
    [x, y],
    [
      [1, 0],
      [0, 1],
    ],
    up,
    up,
  );
  return (
    <Lab>
      <div className="ml-pair">
        <Range
          label="Input x"
          min={-3}
          max={3}
          value={x}
          step={0.5}
          onChange={set}
        />
        <Range
          label="Input y"
          min={-3}
          max={3}
          value={y}
          step={0.5}
          onChange={edit}
        />
      </div>
      <table
        className="flow-table"
        aria-label="Steps in a two-channel SwiGLU branch"
      >
        <thead>
          <tr>
            <th>Stage</th>
            <th>Channel 1</th>
            <th>Channel 2</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>Feature</th>
            <td>x + y = {x + y}</td>
            <td>x − y = {x - y}</td>
          </tr>
          <tr>
            <th>Gate</th>
            <td>
              SiLU({x}) ≈ {fmt(r.gates[0])}
            </td>
            <td>
              SiLU({y}) ≈ {fmt(r.gates[1])}
            </td>
          </tr>
          <tr className="flow-output">
            <th>Multiply</th>
            {r.product.map((v, i) => (
              <td key={i}>{fmt(v)}</td>
            ))}
          </tr>
        </tbody>
      </table>
      <Result>
        Add the two products for the first output and subtract the second from
        the first for the other. The branch contributes{' '}
        <strong>{vec(r.out)}</strong> to the residual stream.
      </Result>
      <details className="sys-investigate">
        <summary>How much does the extra gate cost?</summary>
        <Range
          label="Gated hidden width"
          min={1}
          max={6}
          value={h}
          onChange={width}
        />
        <Bars
          names={['Plain · 6', 'Gated · ' + h]}
          values={[24, 6 * h]}
          limit={36}
        />
        <p className="sys-caption">
          Both networks read and return two numbers. A plain branch has two
          matrices of 2 × 6 weights each, so it stores 24 weights. The gated
          branch uses three matrices with 2 × {h} weights each, for {6 * h} in
          all.
        </p>
      </details>
    </Lab>
  );
}
export default lesson(
  [
    {
      id: 'branches',
      label: 'Residual stream',
      title: (
        <>
          What reaches the <em>next block?</em>
        </>
      ),
      intro:
        '“We took the canoe to the bank.” Give “bank” two numbers, [1, 0]. The first marks the word and the second has room for a clue. Attention adds +1 for “canoe” or −1 for “cash”, scaled by its share. A second network works on “bank” alone. Each branch adds its update to this running vector, the residual stream.',
      tryThis:
        'Swap canoe for cash. The second branch ignores negative clues. Why does a negative value still reach the next block?',
      Lab: Branches,
      caption:
        'Follow the sums down the middle. Each line on the left carries the incoming vector around a branch. We give “canoe” a +1 clue, “cash” a −1 and all other words zero.',
      takeaway:
        'The skip path lets a branch leave earlier information intact. After many additions the numbers can grow. The next branch needs a predictable scale.',
      explain: 'Which parts of the decoder are we isolating?',
      deeper: (
        <>
          <p>
            We start after <a href="/transformer#attention">attention scores</a>{' '}
            have become weights. The two coordinates and clue vectors are
            invented. Real networks learn projections that produce many
            channels.
          </p>
          <p>
            In a pre-norm decoder each branch reads a normalised copy. Here N is
            the rescaling in the next figure, A is attention and F is the
            token’s feed-forward network.
          </p>
          <Equation>{String.raw`u=x+A(N(x))`}</Equation>
          <Equation>{String.raw`y=u+F(N(u))`}</Equation>
          <p>
            For our example A’s values and weights are supplied directly. F
            copies the rescaled second coordinate if positive and writes zero
            elsewhere. We divide by the root mean square, which you can compute
            in the next figure. A post-norm block would normalise the sum after
            each addition instead.
          </p>
        </>
      ),
    },
    {
      id: 'norm',
      label: 'RMSNorm',
      title: (
        <>
          What if every feature <em>doubled?</em>
        </>
      ),
      intro:
        'Why rescale a copy? Multiply the inputs to a matrix by two and its output doubles. A gate can then behave differently even when the vector points the same way. Try dividing by a typical size, the root mean square (RMS). LayerNorm also moves the centre to zero first.',
      tryThis:
        'Set Offset to 0 and double Scale. Then raise Offset to 3. Compare the first bar of each chart.',
      Lab: Norm,
      caption:
        'We switched to four features to make the patterns visible. Each row shows the feature before and after division. Bars point left for negative values and right for positive ones.',
      takeaway:
        'RMSNorm preserves direction here. LayerNorm removes a common offset, so a vector of identical numbers becomes zero. The running stream itself bypasses this operation.',
      explain: 'What is the divisor?',
      deeper: (
        <>
          <p>
            Take the four numbers z shown before squaring. RMSNorm uses the
            inputs directly. LayerNorm subtracts their mean first. Sum their
            squares, divide by four, then take a square root.
          </p>
          <Equation>{String.raw`d=\sqrt{\frac{1}{4}\sum_{i=1}^4 z_i^2+\varepsilon},\quad y_i=\frac{z_i}{d}`}</Equation>
          <p>
            The small constant{' '}
            <Equation inline>{String.raw`\varepsilon=10^{-6}`}</Equation>{' '}
            prevents division by zero. It also makes scale invariance
            approximate. We set learned gains to one and any biases to zero.
          </p>
        </>
      ),
    },
    {
      id: 'activation',
      label: 'Activations and gates',
      title: (
        <>
          When should a feature <em>get through?</em>
        </>
      ),
      intro:
        'The local branch for “bank” used ReLU, which discards negative inputs. GELU makes that cutoff gradual. In a gated branch the transformed input plays another role. It multiplies a second feature, so one signal controls what happens to another.',
      tryThis:
        'Leave the input at −1 and compare ReLU with GELU. Switch to GEGLU and double the second feature. Now try SwiGLU at the same point.',
      Lab: Curve,
      caption:
        'Read left to right for the first input and up for the output. The dot follows the input. The gated plots allow a wider output range because a second feature can flip or amplify the curve.',
      takeaway:
        'A gate can amplify a feature or even reverse its sign. Its multiplier can be negative or exceed one.',
      explain: 'What defines each curve?',
      deeper: (
        <>
          <p>
            For input t, GELU uses the fraction Φ(t) of a standard normal
            distribution to the left of t. SiLU uses the logistic function
            instead.
          </p>
          <Equation>{String.raw`\operatorname{GELU}(t)= t\Phi(t)`}</Equation>
          <Equation>{String.raw`\operatorname{SiLU}(t)=\frac{t}{1+e^{-t}}`}</Equation>
          <p>
            GEGLU multiplies GELU(t) by v. SwiGLU here multiplies SiLU(t) by v.
            Next, two projections of the same input supply t and v.
          </p>
        </>
      ),
    },
    {
      id: 'gate',
      label: 'SwiGLU',
      title: (
        <>
          Where does the <em>gate come from?</em>
        </>
      ),
      intro:
        'Zoom out to the whole feed-forward branch. Call its two rescaled inputs x and y. One matrix forms a sum and a difference. Another passes x and y straight to SiLU. Pair each feature with its multiplier, then mix the products back into two outputs.',
      tryThis:
        'Set x to zero. Can you have a nonzero sum and still send zero through channel one? Now set x equal to y and inspect channel two.',
      Lab: Gate,
      caption:
        'Toy matrices with no biases. Each column follows one feature. The final projection mixes both columns. All calculations use unrounded values.',
      takeaway:
        'Every token uses the same feed-forward weights, but its features control the gate. What if each token could choose an entire network?',
      explain: 'What would this look like with matrices?',
      deeper: (
        <>
          <p>
            Call the input vector h. The gate matrix G is the identity. Both the
            feature matrix U and the final matrix D take a sum and a difference.
            The symbol ⊙ pairs corresponding channels.
          </p>
          <Equation>{String.raw`U=D=\begin{bmatrix}1&1\\1&-1\end{bmatrix}`}</Equation>
          <Equation>{String.raw`F(h)=D\big(\operatorname{SiLU}(Gh)\odot Uh\big)`}</Equation>
          <p>
            At model width d and hidden width m the three projections store 3dm
            weights. For the budget of a plain two-matrix branch, a gated one
            can use about two thirds of its hidden width.
          </p>
        </>
      ),
    },
  ],
  <p>
    LLaMA combines pre-normalisation, RMSNorm, SwiGLU and rotary embeddings.
    Gating individual hidden features is distinct from choosing which expert
    networks execute.
  </p>,
  [
    ['LLaMA · architecture', '2302.13971'],
    ['RMSNorm', '1910.07467'],
    ['Gaussian Error Linear Units', '1606.08415'],
    ['GLU variants', '2002.05202'],
    ['Pre-norm and post-norm', '2002.04745'],
  ],
);
