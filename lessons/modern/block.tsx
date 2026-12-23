import { useState } from 'react';
import { Lab, Range, Strip, Result, Bars, lesson, vec } from './ui';
import { norm, swiglu, seq } from './model';
function Norm() {
  const [shift, set] = useState(3),
    [scale, gain] = useState(1);
  const x = [-2, -1, 1, 2].map((v) => scale * v + shift);
  return (
    <Lab>
      <Strip label="Residual input" values={x} />
      <div className="ml-pair">
        <Range label="Offset" value={shift} min={-5} max={5} onChange={set} />
        <Range label="Scale" value={scale} min={0} max={4} onChange={gain} />
      </div>
      <Bars
        names={seq(4).map((i) => 'RMS · ' + i)}
        symmetric
        values={norm(x)}
        limit={2}
      />
      <Bars
        names={seq(4).map((i) => 'Layer · ' + i)}
        symmetric
        values={norm(x, true)}
        limit={2}
      />
      <Result>
        RMSNorm {vec(norm(x))}
        <br />
        LayerNorm {vec(norm(x, true))}
      </Result>
    </Lab>
  );
}
function Gate() {
  const [x, set] = useState(-1),
    [y, edit] = useState(2),
    [h, width] = useState(3);
  const r = swiglu(
    [x, y],
    [
      [1, 0],
      [0, 1],
    ],
    [
      [1, 1],
      [1, -1],
    ],
    [
      [1, 1],
      [1, -1],
    ],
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
      <Bars
        names={['SiLU(x)', 'SiLU(y)', 'x + y', 'x − y']}
        symmetric
        limit={6}
        values={[...r.gates, ...r.branch]}
      />
      <Result>
        Multiply matching channels → {vec(r.product)}
        <br />
        Take their sum and difference → <strong>{vec(r.out)}</strong>
      </Result>
      <Range
        label="Separate example · gated width"
        min={1}
        max={6}
        value={h}
        onChange={width}
      />
      <Bars names={['Plain · 6', 'Gated · ' + h]} values={[24, 6 * h]} />
      <p className="sys-caption">
        Matrix weights for input and output width 2. Plain uses two matrices,
        gated uses three.
      </p>
    </Lab>
  );
}
export default lesson(
  [
    {
      id: 'norm',
      label: 'RMSNorm',
      title: (
        <>
          What reaches the <em>next branch?</em>
        </>
      ),
      intro:
        'Step back from attention to the whole block. One branch mixes information across tokens and another transforms each token separately. Both add updates to a running sum, the residual stream. To keep inputs on a predictable scale, each branch gets a normalised copy.',
      tryThis:
        'Move the offset with scale fixed. Then set scale to zero. Which method removes a common offset?',
      Lab: Norm,
      caption:
        'Input = scale × [−2, −1, 1, 2] + offset. Unit gains, zero bias and ε = 0.000001. Both charts use the same scale.',
      takeaway:
        'LayerNorm subtracts the mean. With unit gains here, RMSNorm keeps a nonzero vector pointing the same way. It divides by the root mean square with a small stabiliser.',
      explain: 'Why does the placement matter?',
      deeper: (
        <p>
          Pre-norm computes x + F(norm(x)). Post-norm computes norm(x + F(x)).
          These differ even for the same F. RMSNorm uses xᵢ / √(mean(x²) + ε),
          then multiplies by learned gains. It skips centring, though actual
          kernel speed depends on implementation.
        </p>
      ),
    },
    {
      id: 'gate',
      label: 'SwiGLU',
      title: (
        <>
          Which features <em>get through?</em>
        </>
      ),
      intro:
        'Now send two channels, x and y, into the feed-forward branch. This SwiGLU example forms two features, x + y and x − y. The SiLU function supplies a multiplier for each, using x and y respectively. The final matrix mixes the products back into the stream.',
      tryThis:
        'Move x from negative to positive. Is its multiplier always between zero and one? Find the gated width with the same weight count as the plain branch.',
      Lab: Gate,
      caption:
        'A two-channel worked example followed by a separate parameter budget. All matrices omit biases.',
      takeaway:
        'The gate can reverse sign or amplify a feature. Matching the plain weight budget requires about two thirds of its intermediate width.',
      explain: 'What is the exact operation?',
      deeper: (
        <p>
          SiLU(t) = t/(1 + exp(−t)). SwiGLU computes Wdown(SiLU(Wgate x) ⊙ Wup
          x). Here Wgate is the identity and both other matrices take a sum and
          difference. With model width d and hidden width h, the three
          projections have 3dh weights. A plain two-projection branch uses 2dh.
          In the next lesson the router chooses among entire branches.
        </p>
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
    ['GLU variants', '2002.05202'],
    ['Pre-norm and post-norm', '2002.04745'],
  ],
);
