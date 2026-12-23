/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import { Lab, Range, Playback, Result, Bars, lesson, fmt, vec } from './ui';
import { linear, delta, dot } from './model';
function Linear() {
  const [frame, step] = useState(2),
    [q, ask] = useState(1);
  const keys = [
      [1, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ].slice(0, frame + 1),
    values = [2, 8, 6, 3].slice(0, frame + 1);
  const query = [q, 1 - q],
    r = linear(keys, values, query);
  return (
    <Lab>
      <strong>
        Incoming key {vec(keys[frame])} → value {values[frame]}
      </strong>
      <Playback frame={frame} max={3} onChange={step} />
      <Bars
        names={['Sum A', 'Sum B', 'Mass A', 'Mass B']}
        values={[...r.state, ...r.normalizer]}
        limit={12}
      />
      <Range
        label="Query share for A"
        value={q}
        min={0}
        max={1}
        step={0.1}
        onChange={ask}
      />
      <Result>
        Query {vec(query)} returns {fmt(dot(query, r.state))} ÷{' '}
        {fmt(dot(query, r.normalizer))} ={' '}
        <strong>{r.output === null ? 'no matching key' : fmt(r.output)}</strong>
        . {frame === 2 && q === 1 && 'A holds the average of 2 and 6.'}
      </Result>
    </Lab>
  );
}
function Update({ fine = false }: { fine?: boolean }) {
  const [rate, set] = useState(1),
    [a, fade] = useState(0.5),
    [b, retain] = useState(1),
    [angle, turn] = useState(0);
  const radians = (angle * Math.PI) / 180,
    key = [Math.cos(radians), Math.sin(radians)];
  const r = delta([2, 8], key, 6, rate, [a, fine ? b : a]);
  return (
    <Lab>
      <p>Old state [2, 8] · write 6 at key {vec(key)}</p>
      <Bars
        names={['Faded A', 'Faded B', 'New A', 'New B']}
        values={[...r.faded, ...r.next]}
        limit={10}
      />
      <div className="ml-pair">
        <Range
          label={fine ? 'Retain A' : 'Retain both'}
          value={a}
          min={0}
          max={1}
          step={0.1}
          onChange={fade}
        />
        {fine && (
          <Range
            label="Retain B"
            value={b}
            min={0}
            max={1}
            step={0.1}
            onChange={retain}
          />
        )}
        <Range
          label="Write rate β"
          value={rate}
          min={0}
          max={1}
          step={0.1}
          onChange={set}
        />
        <Range
          label="Key angle"
          value={angle}
          min={0}
          max={90}
          step={15}
          unit="°"
          onChange={turn}
        />
      </div>
      <Result>
        Read {fmt(r.prediction)} after decay. Add {fmt(r.correction)} times the
        key. Reading the same key now gives <strong>{fmt(r.after)}</strong>.
      </Result>
    </Lab>
  );
}
export default lesson(
  [
    {
      id: 'linear',
      label: 'Linear attention',
      title: (
        <>
          What if we kept <em>only sums?</em>
        </>
      ),
      intro:
        'Imagine a stream of readings from sensors A and B. If you want the average for A, you can keep a running total and a count. In this linear attention example, the key [1, 0] adds a reading to A and [0, 1] adds one to B. Each sensor’s count is labelled mass.',
      tryThis:
        'Reset to the first reading and set A’s share to 0 to ask for B. Step to the third and set it to 1 to ask for A. Can you recover its latest value?',
      Lab: Linear,
      caption:
        'Two nonnegative key features, one scalar value. The last key writes to both channels. A zero denominator means there is no matching key.',
      takeaway:
        'The state size stays fixed. The average cannot tell you which reading came last, so changing a fact needs a different write rule.',
      explain: 'How do we avoid the attention matrix?',
      deeper: (
        <p>
          Accumulate S = Σ kᵢvᵢᵀ and z = Σ kᵢ using nonnegative features. Output
          Sᵀq/(zᵀq) equals the normalised sum with kernel qᵀkᵢ. Associativity
          lets us sum first. This kernel differs from softmax. At fixed widths
          the scan is linear in length and stores dₖ × dᵥ plus dₖ numbers per
          head.
        </p>
      ),
    },
    {
      id: 'delta',
      label: 'Gated DeltaNet',
      title: (
        <>
          How do you <em>correct a fact?</em>
        </>
      ),
      intro:
        'Rewind to A = 2 and B = 8. A now reports 6. Try correcting the stored value instead of averaging. Fade the memory, read its dot product with the key (no division this time), then write a fraction of the prediction error along that key.',
      tryThis:
        'Set retention to 1 and sweep the write rate from 0 to 1. Tilt the key to 45°. What happens to B?',
      Lab: Update,
      caption:
        'One head with one value channel. This is an unnormalised associative read after the update. Keys have unit length.',
      takeaway:
        'At full write strength a unit key reads back the new value exactly. Other keys can change too if they overlap with the write direction.',
      explain: 'Why correct the faded prediction?',
      deeper: (
        <p>
          Let F = αS. Update S′ = F + βk(v − Fᵀk)ᵀ. For a unit key, reading k
          gives the old faded prediction plus β times its error. Other queries
          see an update proportional to qᵀk. Decay can also erase unrelated
          information.
        </p>
      ),
    },
    {
      id: 'kda',
      label: 'Kimi Delta Attention',
      title: (
        <>
          Can one memory <em>fade faster?</em>
        </>
      ),
      intro:
        'One retention factor fades every coordinate of a head together. Kimi Delta Attention (KDA) lets each key coordinate decay at its own rate. The correction step still uses a single write rate here.',
      tryThis:
        'Set β to zero. Erase A while keeping B. Now set β to one at 45° and check whether B stays intact.',
      Lab: () => <Update fine />,
      caption:
        'The controls stand in for learned, input-dependent gates. Values of zero and one include limiting cases.',
      takeaway:
        'A separate gate per coordinate makes forgetting more selective. It cannot prevent interference from an overlapping key.',
      explain: 'How does this relate to Mamba?',
      deeper: (
        <p>
          KDA replaces F with diag(α)S, where each row gets its own factor. Like{' '}
          <a href="/mamba#state">Mamba</a>, this carries a bounded state. The
          rank-one prediction correction gives the update a different structure.
          Real implementations also use projections, convolutions, output gates
          and chunked kernels.
        </p>
      ),
    },
  ],
  <p>
    Qwen3-Next combines Gated DeltaNet and gated attention. Moonshot released
    Kimi Linear with three KDA layers per global attention layer. Those full
    layers still have growing caches. The scalar exercises isolate the
    recurrence and omit the rest of each model.
  </p>,
  [
    ['Linear Transformers', '2006.16236'],
    ['Gated Delta Networks', '2412.06464'],
    ['Kimi Linear · equation 1', '2510.26692'],
    [
      'Kimi Linear weights',
      'https://huggingface.co/moonshotai/Kimi-Linear-48B-A3B-Instruct',
    ],
    [
      'Qwen3-Next architecture',
      'https://huggingface.co/docs/transformers/v5.0.0/model_doc/qwen3_next',
    ],
    [
      'Qwen3-Next release',
      'https://huggingface.co/Qwen/Qwen3-Next-80B-A3B-Instruct',
    ],
  ],
);
