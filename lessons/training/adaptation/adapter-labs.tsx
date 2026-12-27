import { useState } from 'react';
import {
  Lab,
  Choice,
  Range,
  Result,
  Playback,
  fmt,
  vec,
} from '../../modern/ui';
import { Equation } from '../../../components/equation';
import {
  budget,
  layerCount,
  width,
  retrieve,
  pooled,
  learningRate,
} from './retriever';
import './adapter-labs.css';

const count = (x: number) => x.toLocaleString('en-US');
const modules = ['Q and V', 'Q, K and V', 'Q, K, V and O'] as const;

export function Budget() {
  const [r, rank] = useState('8');
  const [target, choose] = useState<(typeof modules)[number]>(modules[1]);
  const [scale, set] = useState('Fixed at 16');
  const n = modules.indexOf(target) + 2;
  const { base, per, matrices, trainable } = budget(+r, n);
  const alpha = scale === 'Fixed at 16' ? 16 : 2 * Number(r);
  return (
    <Lab>
      <Choice
        label="Rank r · numbers in the bottleneck"
        options={['4', '8', '16', '32', '64']}
        value={r}
        onChange={rank}
      />
      <div className="ad-width">
        <div>
          Frozen matrix W · {width} × {width}
        </div>
        <div className="ad-neck">
          <span>{width}</span>
          <div>
            <b>→ {r} →</b>
            <svg viewBox="0 0 180 16" aria-hidden="true">
              {Array.from({ length: +r }, (_, i) => (
                <rect
                  key={i}
                  fill="var(--teal)"
                  width="1.9"
                  height="12"
                  x={90 - Number(r) * 1.4 + i * 2.8}
                  y={2}
                />
              ))}
            </svg>
          </div>
          <span>{width}</span>
        </div>
        <div className="ad-dims">
          <b>
            A · {r} × {width}
          </b>
          <b>
            B · {width} × {r}
          </b>
        </div>
        <p>
          One adapter · {r} × ({width} + {width}) = <b>{count(per)}</b>
        </p>
      </div>
      <Choice
        label="Attention projections in each of 12 layers"
        options={modules}
        value={target}
        onChange={choose}
      />
      <Choice
        label="Scale numerator α"
        options={['Fixed at 16', 'Twice the rank']}
        value={scale}
        onChange={set}
      />
      <Result>
        {layerCount} × {n} = {matrices} adapters ·{' '}
        <strong>{count(trainable)} trainable weights</strong>
        <br />
        {((100 * trainable) / base).toFixed(2)}% of the {count(base)} frozen
        weights in those projections.
        <br />
        Gain α/r = {alpha} ÷ {r} = {fmt(alpha / Number(r))}
      </Result>
    </Lab>
  );
}

function QueryRay({ q }: { q: number[] }) {
  const x = 34 + 143 * q[0],
    y = 168 - 143 * q[1];
  return (
    <svg
      className="ad-ray"
      viewBox="0 0 288 200"
      aria-label={
        'Query at ' +
        vec(q) +
        '. Parking is up, boarding is right. The diagonal is a tie.'
      }
    >
      <path
        d="M34 25A143 143 0 0 1 177 168"
        fill="none"
        stroke="var(--line)"
        strokeWidth={2}
      />
      <path
        d="M34 25V168H177"
        fill="none"
        stroke="var(--teal)"
        strokeWidth={1.9}
      />
      <path d="M34 168L144 58" stroke="var(--muted)" strokeDasharray="4 4" />
      <text x="150" y="61">
        Tie
      </text>
      <path
        d={'M34 ' + y + 'H' + x + 'V168'}
        stroke="var(--accent)"
        fill="none"
        strokeDasharray="2 3"
      />
      <path
        d={'M34 168L' + x + ' ' + y}
        stroke="var(--accent)"
        strokeWidth={2.5}
      />
      <circle cx={x} cy={y} r="4.8" fill="var(--accent)" />
      <circle cx="34" cy="25" r="4" fill="var(--teal)" />
      <circle cx="177" cy="168" r="4" fill="var(--teal)" />
      <text x="34" y="14">
        Parking [0, 1]
      </text>
      <text x="130" y="190">
        Boarding [1, 0]
      </text>
      <text x="22" y="182">
        0
      </text>
      <text x="198" y="98" fill="var(--accent)">
        Query
      </text>
      <text x="198" y="116">
        {fmt(q[0])} right
      </text>
      <text x="198" y="134">
        {fmt(q[1])} up
      </text>
    </svg>
  );
}

export function Retriever() {
  const [step, seek] = useState(0);
  const [temp, set] = useState(0.5);
  const {
    q,
    p,
    norm,
    h,
    a,
    b,
    raw,
    logits,
    dQuery,
    dRaw,
    da,
    db,
    loss,
    nextA,
    nextB,
  } = retrieve(step, temp);
  return (
    <Lab>
      <div>
        <b>“Can I bring my bike aboard?”</b>
        <p className="sys-caption">
          Start at {vec(pooled)}. After each correction, resize the arrow to
          length 1. Its rightward and upward coordinates give the two match
          scores.
        </p>
      </div>
      <QueryRay q={q} />
      <Range
        label="Temperature · divide each score by"
        min={0.25}
        max={2}
        step={0.25}
        value={temp}
        onChange={set}
      />
      <table className="ad-scores">
        <thead>
          <tr>
            <th>Document</th>
            <th>Cosine</th>
            <th>Logit</th>
            <th>Chance</th>
          </tr>
        </thead>
        <tbody>
          {['Boarding ✓', 'Parking'].map((doc, i) => (
            <tr key={doc}>
              <th scope="row">{doc}</th>
              <td>{fmt(q[i])}</td>
              <td>{fmt(logits[i])}</td>
              <td data-first={q[i] > q[1 - i]}>
                {((i ? 1 - p : p) * 100).toFixed(1)}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Playback frame={step} max={5} onChange={seek} delay={2200} />
      <Result>
        After {step} {step === 1 ? 'update' : 'updates'} ·{' '}
        <strong>{q[0] > q[1] ? 'Boarding' : 'Parking'} ranks first</strong>
        <br />
        Loss on Boarding ≈ −ln({fmt(p)}) ≈ {fmt(loss)}
      </Result>
      <details className="ad-trace">
        <summary>Trace the next adapter update</summary>
        <div>
          <p>
            <b>Forward.</b> A is {vec(a)}. Its dot product with {vec(pooled)}{' '}
            gives h ≈ {fmt(h)}. The frozen projection copies the input. Add the
            correction from B, currently {vec(b)} times h.
          </p>
          <Equation>{String.raw`u=x+Bh\approx ` + vec(raw)}</Equation>
          <p>
            Divide by length {fmt(norm)} to get q ≈ {vec(q)}. Its two
            coordinates are its dot products with the two unit document vectors.
            Divide by {temp} and apply softmax to give Boarding probability{' '}
            {fmt(p)}.
          </p>
          <p>
            <b>Backward.</b> Subtract the target [1, 0] from those two
            probabilities and divide by {temp}. This gives a gradient on q of{' '}
            {vec(dQuery)}. Normalisation removes the component pointing along q
            and divides by the original length.
          </p>
          <Equation>{String.raw`g=\frac{\nabla_q L-q(q^\top \nabla_q L)}{\lVert u\rVert}`}</Equation>
          <p>
            The gradient g on the raw vector u is {vec(dRaw)}. The same rank-one
            chain rule now gives both factor gradients.
          </p>
          <Equation>{String.raw`\nabla_B L=h\,g\approx ` + vec(db)}</Equation>
          <Equation>{String.raw`\nabla_A L=(B^\top g)x^\top`}</Equation>
          <p>
            The gradient on A is {vec(da)}. Subtract {learningRate} times each
            gradient from its own factor.
          </p>
          <p>
            <b>Next A</b> ≈ {vec(nextA)}
            <br />
            <b>Next B</b> ≈ {vec(nextB)}
          </p>
        </div>
      </details>
    </Lab>
  );
}
