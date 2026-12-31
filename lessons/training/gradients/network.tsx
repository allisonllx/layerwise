import { useState } from 'react';
import { Lab, Choice, Playback, Range, Result } from '../../modern/ui';
import {
  prompts,
  initialTutor,
  parameters,
  teach,
  trace,
  type Prompt,
} from './model';

const n = (value: number, digits = 4) =>
  String(Number(value.toFixed(digits))).replace('-', '−');
const term = (value: number) => (value < 0 ? '(' + n(value) + ')' : n(value));
const pct = (p: number) => (p * 100).toFixed(p < 0.05 ? 2 : 1) + '%';
const labels = {
  a: 'Hidden weight',
  c: 'Hidden bias',
  u: 'Weight for 4',
  v: 'Weight for 5',
  b4: 'Bias for 4',
  b5: 'Bias for 5',
};

function Fork({ up = false }: { up?: boolean }) {
  return (
    <svg className="tg-fork" viewBox="0 0 300 26" aria-hidden="true">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      >
        <path d="M150 0V8H75V24M150 8H225V24" />
        {up ? (
          <path d="M144 7L150 1L156 7" />
        ) : (
          <path d="M69 18L75 24L81 18M219 18L225 24L231 18" />
        )}
      </g>
    </svg>
  );
}

export function ForwardLab() {
  const [prompt, pick] = useState<Prompt>(prompts[0]);
  const f = trace(prompt, initialTutor);
  const [view, inspect] = useState('Both');
  return (
    <Lab>
      <Choice
        label="Question"
        options={prompts}
        value={prompt}
        onChange={pick}
      />
      <div className="tg-network">
        <div className="tg-node">
          Tag x = {n(f.x)} · target {f.target}
        </div>
        <span aria-hidden="true">↓</span>
        <div className="tg-node" data-lit={true}>
          <strong>Hidden neuron</strong>
          Sum = 1 × {term(f.x)} + 0 = {n(f.s)}
          <br />
          ReLU gives h = {n(f.h)}
        </div>
        <Fork />
        <div className="tg-duo">
          {[4, 5].map((answer, i) => (
            <div
              className="tg-node"
              key={answer}
              data-lit={view === String(answer) || view === 'Both'}
            >
              <strong>Score for {answer}</strong>
              {i ? '1' : '2'} × {n(f.h)} {i ? '+ 0' : '− 1'} ={' '}
              {n(i ? f.five : f.four)}
              <strong>{pct(i ? 1 - f.p4 : f.p4)}</strong>
            </div>
          ))}
        </div>
      </div>
      <Choice
        label="Inspect the route to an answer"
        options={['4', '5', 'Both']}
        value={view}
        onChange={inspect}
      />
      <Result>
        {view === 'Both' ? (
          <>
            Only the difference matters. The two scores differ by {n(f.gap)} (4
            minus 5), so the chance of 4 is <strong>{pct(f.p4)}</strong>.{' '}
            {f.gap === 0
              ? 'Adding the same amount to both scores leaves a tie.'
              : 'The score for 5 is higher.'}
          </>
        ) : (
          <>
            The weight for {view} is {view === '4' ? 2 : 1}. A change of 0.1 in
            h would move this score by {view === '4' ? '0.2' : '0.1'}. Both
            routes still run.
          </>
        )}
      </Result>
    </Lab>
  );
}

export function PathsLab() {
  const [v, change] = useState('1');
  const [frame, seek] = useState(0);
  const f = trace(prompts[0], { ...initialTutor, v: Number(v) });
  const steps = [
    <>
      The target is 4. The scores give 4 a {pct(f.p4)} chance. How much would
      the loss change if we nudged each score?
    </>,
    <>
      Subtract 1 from the probability of the target and 0 from the other
      probability. Raising the score for 4 helps. Raising the score for 5 hurts.
    </>,
    <>
      Multiply each score slope by its weight. That’s how much loss would change
      per unit of h along that route, for a tiny move.
    </>,
    <>
      Add both contributions.{' '}
      {f.dh === 0
        ? 'Both scores move equally. Changing h cannot change the odds, even with a wrong prediction.'
        : f.dh < 0
          ? 'Raising h slightly helps because 4 gains faster than 5.'
          : 'Raising h now helps 5 more than 4. A small decrease in h would lower loss.'}
    </>,
  ];
  return (
    <Lab>
      <Choice
        label="Weight for 5 · keep the weight for 4 at 2"
        options={['1', '2', '3']}
        value={v}
        onChange={change}
      />
      <Playback max={3} frame={frame} onChange={seek} delay={4200} />
      <div className="tg-network">
        <div className="tg-node" data-lit={frame === 3}>
          <strong>Hidden response h = {f.h}</strong>
          {frame === 3 ? (
            <>
              Slope ≈ {n(f.via4)} + {term(f.via5)} ≈ <b>{n(f.dh)}</b>
            </>
          ) : (
            'Both scores use this value'
          )}
        </div>
        <Fork up={frame > 0} />
        <div className="tg-duo">
          {[4, 5].map((token, i) => (
            <div
              key={token}
              className="tg-node"
              data-lit={frame === 1 || frame === 2}
            >
              <strong>Through {token}</strong>
              {i ? v : 2} × 1 {i ? '+ 0' : '− 1'} = {n(i ? f.five : f.four)}
              <div>Chance {pct(i ? 1 - f.p4 : f.p4)}</div>
              {frame >= 1 && (
                <div className="tg-operation">
                  Score slope
                  <strong>
                    {n(i ? 1 - f.p4 : f.p4)} − {i ? 0 : 1} ≈{' '}
                    {n(i ? f.d5 : f.d4)}
                  </strong>
                </div>
              )}
              {frame >= 2 && (
                <div className="tg-operation">
                  Via this score
                  <strong>
                    {n(i ? f.d5 : f.d4, 6)} × {i ? v : 2} ≈{' '}
                    {n(i ? f.via5 : f.via4)}
                  </strong>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="tg-origin">2 + 2 = 4 · Loss {n(f.loss)}</div>
      </div>
      <Result>{steps[frame]}</Result>
    </Lab>
  );
}

export function ReluLab() {
  const [prompt, pick] = useState<Prompt>(prompts[0]);
  const [c, set] = useState(0);
  const f = trace(prompt, { ...initialTutor, c });
  const left = (f.s + 3) / 6;
  return (
    <Lab>
      <Choice
        label="Question"
        options={prompts}
        value={prompt}
        onChange={pick}
      />
      <Range
        label="Hidden bias c"
        value={c}
        min={-2}
        max={2}
        step={0.5}
        onChange={set}
      />
      <div className="tg-relu">
        <b>
          Sum s = 1 × {term(f.x)} + {term(c)} = {n(f.s)}
        </b>
        <svg
          viewBox="0 0 326 128"
          aria-label={
            'ReLU at ' + f.s + ' gives ' + f.h + '. Local slope used ' + f.gate
          }
        >
          <path
            d="M18 101H309M163 104V12"
            fill="none"
            stroke="var(--edge)"
            strokeWidth="1.5"
          />
          <path
            d="M19 101H163L307 17"
            stroke="var(--teal)"
            strokeWidth="4"
            fill="none"
            strokeLinejoin="round"
          />
          <g fill="var(--muted)" fontSize="13">
            <text x="20" y="119">
              −3
            </text>
            <text x="159" y="119">
              0
            </text>
            <text x="299" y="119">
              3
            </text>
            <text x="201" y="119">
              Sum s
            </text>
            <text x="18" y="18">
              Response h
            </text>
            <text x="18" y="79">
              Flat · slope 0
            </text>
            <text x="176" y="30">
              Slope 1
            </text>
          </g>
          <path
            d={'M' + (19 + 288 * left) + ' 101v' + -f.h * 28}
            stroke="var(--accent)"
            strokeDasharray="3 2"
          />
          <circle
            cx={19 + 288 * left}
            cy={101 - f.h * 28}
            r="6"
            stroke="var(--paper)"
            strokeWidth="2"
            fill="var(--accent)"
          />
        </svg>
        <div>
          Response h = {n(f.h)} · Chance of 4 = {pct(f.p4)}
        </div>
      </div>
      <div className="tg-reverse">
        <span>Via 4</span>
        <b>
          {n(f.d4, 6)} × 2 ≈ {n(f.via4)}
        </b>
        <span>Via 5</span>
        <b>
          {n(f.d5, 6)} × 1 ≈ {n(f.via5)}
        </b>
        <span>Loss slope at h</span>
        <b>
          {n(f.via4)} + {term(f.via5)} ≈ {n(f.dh)}
        </b>
        <span>Through ReLU</span>
        <b>
          {n(f.dh)} × {f.gate} ≈ {n(f.ds)}
        </b>
        <span>Weight a</span>
        <b>
          {n(f.ds)} × {term(f.x)} ≈ {n(f.gradients.a)}
        </b>
        <span>Bias c</span>
        <b>
          {n(f.ds)} × 1 ≈ {n(f.gradients.c)}
        </b>
      </div>
      <Result>
        {f.s === 0
          ? 'At exactly zero there’s a corner. There is no unique derivative. We choose 0 here, as PyTorch does.'
          : f.s < 0
            ? 'A tiny change in the sum still gives h = 0. This example sends zero gradient to a and c. The output biases can still learn.'
            : f.x < 0
              ? 'The response passes the slope back. Because x is −1, increasing the weight lowers the sum, while increasing the bias raises it.'
              : 'The response rises one for one with the sum. Both the weight and bias receive the same slope because x is 1.'}
      </Result>
    </Lab>
  );
}

const presets = { Tie: -1, 'Tutor A': -0.75, 'Tutor B': 3 };
export function UpdateLab() {
  const [start, choose] = useState<keyof typeof presets>('Tie');
  const [policy, select] = useState('Both layers');
  const [stage, set] = useState('Before');
  const t = { ...initialTutor, b4: presets[start] };
  const frozen = policy === 'Output only';
  const { before, next, after, other, otherAfter } = teach(t, 0.5, frozen);
  const stepped = stage === 'After';
  return (
    <Lab>
      <Choice
        label="Starting prediction for 2 + 2"
        options={['Tie', 'Tutor A', 'Tutor B'] as const}
        value={start}
        onChange={choose}
      />
      <Choice
        label="Which parameters can change?"
        options={['Both layers', 'Output only']}
        value={policy}
        onChange={select}
      />
      <table className="tg-weights">
        <thead>
          <tr>
            <th>Parameter</th>
            <th>Start</th>
            <th>Slope</th>
            <th>Next</th>
          </tr>
        </thead>
        <tbody>
          {parameters.map((k) => (
            <tr key={k} data-fixed={frozen && (k === 'a' || k === 'c')}>
              <th scope="row">{labels[k]}</th>
              <td>{n(t[k])}</td>
              <td>{n(before.gradients[k])}</td>
              <td>
                {frozen && (k === 'a' || k === 'c') ? 'Fixed' : n(next[k])}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="sys-caption">
        For example, the weight for 4 becomes {t.u} − 0.5 ×{' '}
        {term(before.gradients.u)} ≈ {n(next.u)}. Every slope uses the starting
        network.
      </div>
      <Choice
        label="Run both questions with these settings"
        options={['Before', 'After']}
        value={stage}
        onChange={set}
      />
      <div className="tg-odds">
        {[stepped ? after : before, stepped ? otherAfter : other].map((f) => (
          <div key={f.prompt}>
            <span>
              {f.prompt} {f.target}
            </span>
            <div>
              <i style={{ width: pct(f.target === 4 ? f.p4 : 1 - f.p4) }} />
            </div>
            <strong>{pct(f.target === 4 ? f.p4 : 1 - f.p4)}</strong>
            <small>
              h = {n(f.h)} → scores for 4 and 5 ≈ {n(f.four)}, {n(f.five)}
            </small>
          </div>
        ))}
      </div>
      <Result>
        Chance of the correct answer · {stage.toLowerCase()}
        <br />
        {stepped ? (
          <>
            Loss on 2 + 2 falls from {n(before.loss)} to{' '}
            <strong>{n(after.loss)}</strong>. On 2 + 3 it rises from{' '}
            {n(other.loss)} to {n(otherAfter.loss)}. The bias changes push both
            questions toward 4.
          </>
        ) : (
          <>
            Only 2 + 2 supplies a gradient. Its loss starts at{' '}
            <strong>{n(before.loss)}</strong>. Check what the same step does to
            2 + 3.
          </>
        )}
      </Result>
    </Lab>
  );
}
