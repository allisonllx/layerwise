/* eslint-disable nextjs/no-html-link-for-pages */
import { Equation } from '../../components/equation';
import './flow.css';
import { useState } from 'react';
import { Lab, Range, Playback, Result, lesson, fmt, vec } from './ui';
import { linear, delta, dot } from './model';
import type { Story } from '../systems/types';
import type { Question } from '../../components/prediction';

export const story: Story = {
  title: (
    <>
      Is the room <em>getting colder?</em>
    </>
  ),
  setup:
    'A sensor sends two temperatures. The display keeps their sum and how many arrived. Can it tell you the latest temperature?',
  options: ['Yes, divide the sum by the count', 'No, I’d need the order'],
  responses: [
    'Both rooms average 4°C. One is warming up and the other is cooling down. The average answers a different question.',
    'Exactly. Keeping 8 and 2 is enough for the average, but the order has gone. What should we store if the last reading matters?',
  ],
  Visual: ({ choice }) => (
    <div className="flow-stories">
      {[
        [2, 6],
        [6, 2],
      ].map(([a, b], i) => (
        <div key={i}>
          <small>Room {i + 1}</small>
          <b>
            {a}° → {b}°
          </b>
          <span>Sum {a + b} · count 2</span>
          {choice !== null && (
            <strong>
              {choice === 0 ? 'Mean ' + (a + b) / 2 : 'Last ' + b}°C
            </strong>
          )}
        </div>
      ))}
    </div>
  ),
};
export const transfer: Question = [
  'Two events use exactly the same key. You write the second value at full strength. Can a later read along this key recover the first value?',
  ['Yes, if we keep every coordinate', 'No, the correction replaced it'],
  1,
  'For a unit key the correction brings the prediction all the way to the latest value. Even perfect retention before that correction can’t give two answers at one address.',
];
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
      <div className="flow-sensors">
        <strong>Sensor readings</strong>
        <small>Key [A, B] · 1 means add</small>
      </div>
      <div className="flow-grid">
        {['A · 2', 'B · 8', 'A · 6', 'Both · 3'].map((v, i) => (
          <span
            key={i}
            data-live={frame === i}
            data-used={frame > i}
            style={{ flex: 1 }}
          >
            {v}
          </span>
        ))}
      </div>
      <Playback frame={frame} max={3} onChange={step} />
      <p className="sys-caption">
        Reading {frame + 1} adds {values[frame]} to{' '}
        {['A', 'B', 'A', 'both totals'][frame]} using key {vec(keys[frame])}.
        Each marked sensor also adds one to its count.
      </p>
      <Range
        label="Weight per A reading"
        value={q}
        min={0}
        max={1}
        step={0.1}
        onChange={ask}
      />
      <table
        className="flow-table"
        aria-label="Stored totals and query-weighted contributions"
      >
        <thead>
          <tr>
            <th style={{ width: '17%' }}>Key</th>
            <th style={{ width: '19%' }}>Weight</th>
            <th>Weight × total</th>
            <th>Weight × count</th>
          </tr>
        </thead>
        <tbody>
          {query.map((v, i) => (
            <tr key={i}>
              <th>{'AB'[i]}</th>
              <td data-mark>{fmt(v)}</td>
              <td>
                {fmt(v)} × {r.state[i]}
                <br />
                <b>{fmt(v * r.state[i])}</b>
              </td>
              <td>
                {fmt(v)} × {r.normalizer[i]}
                <br />
                <b>{fmt(v * r.normalizer[i])}</b>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Result>
        {r.output === null ? (
          <>
            <strong>no matching key</strong> · The requested sensor has no
            readings yet. Its weighted count is zero, so we can’t divide.
          </>
        ) : (
          <>
            <Equation>{String.raw`\frac{${fmt(q * r.state[0])} + ${fmt((1 - q) * r.state[1])}}{${fmt(q * r.normalizer[0])} + ${fmt((1 - q) * r.normalizer[1])}}=\frac{${fmt(dot(query, r.state))}}{${fmt(dot(query, r.normalizer))}} \approx ${fmt(r.output)}`}</Equation>
            {frame === 2 && q === 1
              ? 'The two readings 2 and 6 give 4. We’ve lost which came last.'
              : frame === 2 && q === 0.5
                ? 'A has two readings. Equal weights per reading still give A twice as much influence as B.'
                : 'Divide the combined weighted total by the combined weighted count.'}
          </>
        )}
      </Result>
    </Lab>
  );
}
function MemoryPath({ faded, next }: { faded: number[]; next: number[] }) {
  // A and B share a scale. Some tilted writes can push A below zero.
  const x = (a: number) => 51 + 15 * a,
    y = (b: number) => 161 - 15 * b;
  const points = [[2, 8], faded, next];
  return (
    <svg
      viewBox="0 0 211 188"
      className="flow-memory"
      aria-label={
        'A horizontal and B vertical. The state starts at [2, 8], fades to ' +
        vec(faded) +
        ' and ends at ' +
        vec(next) +
        '.'
      }
    >
      {[0, 2, 4, 6, 8].map((n) => (
        <g key={n}>
          <path
            d={'M' + x(n) + ' 14V161M25 ' + y(n) + 'H191'}
            stroke={n === 0 ? 'var(--muted)' : 'var(--line)'}
          />
          <text x={x(n)} y={179} textAnchor="middle">
            {n}
          </text>
          <text x={18} y={y(n) + 5} textAnchor="middle">
            {n}
          </text>
        </g>
      ))}
      <text x={46} y={18} textAnchor="end">
        B
      </text>
      <text x={200} y={166} textAnchor="middle">
        A
      </text>
      {points.slice(1).map(([a, b], i) => (
        <line
          key={i}
          x1={x(points[i][0])}
          y1={y(points[i][1])}
          x2={x(a)}
          y2={y(b)}
          stroke={i ? 'var(--teal)' : 'var(--accent)'}
          strokeDasharray={i ? undefined : '4 3'}
          strokeWidth="3"
        />
      ))}
      <rect
        x={x(2) - 9}
        y={y(8) - 9}
        width="18"
        height="18"
        stroke="var(--ink)"
        strokeWidth="2"
        fill="none"
      />
      <circle
        cx={x(faded[0])}
        cy={y(faded[1])}
        r="6"
        stroke="var(--accent)"
        strokeWidth="2"
        fill="var(--paper)"
      />
      <circle cx={x(next[0])} cy={y(next[1])} r="4" fill="var(--teal)" />
    </svg>
  );
}
function Update({ fine = false }: { fine?: boolean }) {
  const [rate, set] = useState(1),
    [a, fade] = useState(fine ? 0.5 : 1),
    [b, retain] = useState(1),
    [angle, turn] = useState(0);
  const radians = (angle * Math.PI) / 180,
    key = [Math.cos(radians), Math.sin(radians)];
  const r = delta([2, 8], key, 6, rate, [a, fine ? b : a]);
  return (
    <Lab>
      <p>
        Start at <b>[2, 8]</b>. Retention sets how much survives before we
        compute the error. The key is a direction of length one. Turn it from A
        (0°) toward B (90°) to see what happens when the sensors share a
        direction. Write <b>6</b> along <b>{vec(key)}</b>.
      </p>
      <div className="flow-state">
        <MemoryPath faded={r.faded} next={r.next} />
        <div className="flow-sliders">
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
      </div>
      <p className="sys-caption">
        Read A across and B up. The square marks the start. Retention moves the
        ring toward zero. Writing moves the solid dot along the key, or
        backwards for a negative correction.
      </p>
      <table
        className="flow-table"
        aria-label="Read the faded state, then update each coordinate"
      >
        <thead>
          <tr>
            <th>Stage</th>
            <th>A</th>
            <th>B</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>Keep</th>
            <td>
              2 × {a} = {fmt(r.faded[0])}
            </td>
            <td>
              8 × {fine ? b : a} = {fmt(r.faded[1])}
            </td>
          </tr>
          <tr>
            <th>Read</th>
            {key.map((v, i) => (
              <td key={i}>
                {fmt(r.faded[i])} × {fmt(v)}
              </td>
            ))}
          </tr>
          <tr>
            <th>Correct</th>
            <td colSpan={2}>
              {rate} × (6 − {fmt(r.prediction)}) ≈ <b>{fmt(r.correction)}</b>
            </td>
          </tr>
          <tr>
            <th>Add</th>
            {key.map((v, i) => (
              <td key={i}>
                {fmt(r.correction)} × {fmt(v)}
              </td>
            ))}
          </tr>
          <tr className="flow-output">
            <th>New state</th>
            <td>{fmt(r.next[0])}</td>
            <td>{fmt(r.next[1])}</td>
          </tr>
        </tbody>
      </table>
      <Result>
        The two read terms sum to {fmt(r.prediction)}. After writing, the same
        key reads <strong>{fmt(r.after)}</strong>.{' '}
        {angle === 0
          ? 'B changes only through retention.'
          : angle === 90
            ? 'The key points at B alone.'
            : 'The key reaches both sensors, so a correction can change both.'}
      </Result>
      <p className="sys-caption">
        The key’s two numbers are the cosine and sine of its angle. At 45° the
        target is a mixture, so neither sensor alone has to read 6.
      </p>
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
        'Treat each reading like a token. Its key marks a sensor, A or B. Its value is the temperature. To answer a question about averages, we can store just a total and count for each sensor. A query says how much weight to give each reading. Set A to 0.7 and each reading from B gets 0.3.',
      tryThis:
        'On reading three, set the weight per reading to 0.5. Do A and B have equal influence? Reset and set A’s weight to 0. Can you read B yet?',
      Lab: Linear,
      caption:
        'Dark green marks the current reading. Pale green marks earlier ones. The model only keeps two totals and two counts. The last reading belongs to both sensors.',
      takeaway:
        'This is linear attention in miniature. The stored totals and counts take fixed space. The average cannot tell you which reading came last, so changing a fact needs a different write rule.',
      explain: 'How do we avoid the attention matrix?',
      deeper: (
        <p>
          Each key k tells us where to add a value v. Call the running totals S
          and the counts z. The query q weights each pair. With our two
          coordinates and one value per reading,
          <Equation>{String.raw`S=\sum_i k_i v_i,\qquad z=\sum_i k_i`}</Equation>
          <Equation>{String.raw`\frac{q^\top S}{q^\top z}=\frac{\sum_i (q^\top k_i)v_i}{\sum_i q^\top k_i}`}</Equation>
          The dot product is the sum of matching coordinate products. The right
          side scores every reading. The left side gets the same result from
          fixed memory. This form of linear attention uses nonnegative features
          and a different scoring rule from softmax. With vector values, each
          key feature keeps a vector of totals. At fixed feature widths,
          processing all readings costs work linear in their number.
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
        'Now we want the latest reading. Start again with A at 2 and B at 8. The key [1, 0] points at A, which now reports 6. Keep both old values and the error is 6 − 2 = 4. Adding half the error moves A to 4. The write rate β sets that fraction.',
      tryThis:
        'Leave retention at 1. Try write rates of 0, 0.5 and 1. Now halve retention. Why did B fall even though we only wrote to A?',
      Lab: Update,
      caption:
        'Multiply each surviving entry by the matching key coordinate and add to read. The correction travels along the same unit key. This memory has no counts to divide by.',
      takeaway:
        'At full write strength a unit key reads back the new value exactly. Other keys can change too if they overlap with the write direction.',
      explain: 'Why correct the faded prediction?',
      deeper: (
        <p>
          Call the old state S and the fraction retained α. The faded prediction
          uses the state that actually survived.
          <Equation>{String.raw`F=\alpha S,\quad p=k^\top F`}</Equation>
          <Equation>{String.raw`S'=F+\beta(6-p)k`}</Equation>
          Reading this unit key again gives{' '}
          <Equation inline>{String.raw`p+\beta(6-p)`}</Equation>. At half
          retention and a write rate of one, A falls from 2 to 1 before we add
          5. Correcting the original 2 instead would add only 4 and leave A at
          5. In a model the gates and key depend on the input.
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
        'Separate gates let us forget one room’s old reading while keeping another’s. But if one write touches both rooms, changing the write also changes what we can recall. Next, follow that recalled information through the rest of a block.',
      explain: 'How does this relate to Mamba?',
      deeper: (
        <p>
          KDA gives each row its own factor. With two entries that makes{' '}
          <Equation
            inline
          >{String.raw`F=[\alpha_A S_A,\alpha_B S_B]^\top`}</Equation>
          . Like <a href="/mamba#state">Mamba</a>, this carries a bounded state.
          The rank-one prediction correction gives the update a different
          structure. Real implementations also use projections, convolutions,
          output gates and chunked kernels.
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
