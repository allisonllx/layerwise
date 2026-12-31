import { useState } from 'react';
import { Choices, Dial } from '../foundations';
import { examples, affine, responses, type Pair } from './model';

export const num = (n: number, dp = 2) =>
  String(Number(n.toFixed(dp))).replace('-', '−');
export const term = (n: number) => (n < 0 ? '(' + num(n) + ')' : num(n));
export const label = (n: number) =>
  n === 0 ? 'Dark' : n === 1 ? 'Light' : 'Grey';
export function Swatches({
  pair,
  mini = false,
}: {
  pair: Pair;
  mini?: boolean;
}) {
  return (
    <span className={mini ? 'nn-bits nn-small' : 'nn-bits'}>
      <span className="sr-only">
        Left {pair[0]}, right {pair[1]}
      </span>
      {pair.map((v, i) => (
        <span
          aria-hidden="true"
          key={i}
          style={{
            background: 'hsl(210, 8%, ' + (10 + 86 * v) + '%)',
            color: v < 0.43 ? 'white' : '#182020',
          }}
        >
          {!mini && num(v)}
        </span>
      ))}
    </span>
  );
}

export type Selection = { index: number; pick: (i: number) => void };
export function Samples({ index, pick }: Selection) {
  return (
    <fieldset className="nn-pick">
      <legend>Sample from the lighthouse</legend>
      <div>
        {examples.map(({ name, pair }, i) => (
          <button
            type="button"
            key={name}
            onClick={() => pick(i)}
            aria-pressed={i === index}
          >
            <Swatches pair={pair} mini />
            {name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
export function Inputs(s: Selection) {
  const { name, pair, target } = examples[s.index];
  return (
    <div className="fd-stack">
      <Samples {...s} />
      <div className="nn-input">
        <Swatches pair={pair} />
        <div>
          {pair.map((v, i) => (
            <span key={i}>
              {i ? 'Right' : 'Left'} · {label(v)} ({v})
            </span>
          ))}
        </div>
      </div>
      <div className="fd-result" aria-live="polite">
        <strong>
          {name} · {target ? 'Edge' : 'No edge'}
        </strong>
        <br />
        {target
          ? 'The pair crosses the boundary between the sky and the tower.'
          : 'Both readings come from the ' +
            (pair[0] ? 'sky' : 'tower') +
            '. There’s no jump.'}{' '}
        The answer we want is {target}.
      </div>
    </div>
  );
}
export type Knobs = { left: number; right: number; bias: number };
export const original = { left: 1, right: -1, bias: -0.5 };
export function Single({
  selection,
  knobs,
  edit,
  all = false,
}: {
  selection: Selection;
  knobs: Knobs;
  edit: (k: Knobs) => void;
  all?: boolean;
}) {
  const { left, right, bias } = knobs;
  const { pair, target } = examples[selection.index];
  const values = examples.map((ex) => affine(ex.pair, left, right, bias));
  const score = values[selection.index];
  const hits = values.map((v, i) => Number(v > 0) === examples[i].target);
  const correct = hits.filter(Boolean).length;
  return (
    <div className="fd-stack">
      {all ? (
        <table className="nn-table">
          <thead>
            <tr>
              <th>Pixels</th>
              <th>Goal</th>
              <th>Score</th>
              <th>Decision</th>
            </tr>
          </thead>
          <tbody>
            {examples.map((ex, i) => (
              <tr key={ex.name}>
                <th>
                  <Swatches pair={ex.pair} mini />
                  <span className="nn-name">{ex.name}</span>
                </th>
                <td>{ex.target ? 'Edge' : 'Flat'}</td>
                <td>{num(values[i])}</td>
                <td className={hits[i] ? 'nn-good' : 'nn-bad'}>
                  {values[i] > 0 ? 'Edge' : 'Flat'} {hits[i] ? '✓' : '✗'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <>
          <Samples {...selection} />
          <div className="nn-parts">
            {[left, right].map((w, i) => (
              <div key={i}>
                <span>{i ? 'Right' : 'Left'} × weight</span>
                <strong>
                  {pair[i]} × {term(w)} = {num(w * pair[i])}
                </strong>
              </div>
            ))}
            <div>
              <span>Bias</span>
              <strong>{num(bias)}</strong>
            </div>
          </div>
        </>
      )}
      <div className="nn-knobs">
        {(['left', 'right', 'bias'] as const).map((k, i) => (
          <Dial
            key={k}
            label={['Left weight', 'Right weight', 'Bias'][i]}
            value={knobs[k]}
            min={-2}
            max={2}
            step={k === 'bias' ? 0.5 : 1}
            onChange={(v) => edit({ ...knobs, [k]: v })}
            format={(v) => num(v)}
          />
        ))}
      </div>
      <div className="fd-result" aria-live="polite">
        {all ? (
          <>
            <strong>{correct} of 4 correct.</strong>{' '}
            {correct === 3
              ? 'One mistake left. Fixing it will break another row.'
              : correct === 2
                ? 'Look for a row where the sign is wrong. Positive scores count as edges.'
                : 'Try opposite weights and a small negative bias.'}
            <br />
            West + East = {num(values[0] + values[1])}. Tower + Sky ={' '}
            {num(values[2] + values[3])}.
          </>
        ) : (
          <>
            {num(pair[0] * left)} + {term(pair[1] * right)} + {term(bias)} ={' '}
            <strong>{num(score)}</strong>.{' '}
            {score > 0 ? 'Positive means edge' : 'Zero or below means flat'}.{' '}
            {hits[selection.index]
              ? 'That matches the goal.'
              : target
                ? 'We missed an edge.'
                : 'We found an edge where there isn’t one.'}
          </>
        )}
      </div>
      <div className="fd-row">
        <button onClick={() => edit(original)}>Reset weights</button>
        <span className="fd-hint">Both chapters share these dials.</span>
      </div>
    </div>
  );
}

export function Hidden(s: Selection) {
  const [mode, select] = useState('With ReLU');
  const relu = mode === 'With ReLU';
  const { pair } = examples[s.index];
  const { rise, fall, down, up } = responses(pair);
  const sum = relu ? down + up : rise + fall;
  return (
    <div className="fd-stack">
      <Samples {...s} />
      <Choices
        label="Before adding the two answers"
        options={['With ReLU', 'Skip ReLU']}
        value={mode}
        onChange={select}
      />
      <div className="nn-flow">
        <div className="nn-term">Input pixels</div>
        <Swatches pair={pair} />
        <svg viewBox="0 0 300 38" aria-hidden="true">
          <path
            d="M124 0L75 38M176 0L225 38M124 0L225 38M176 0L75 38"
            stroke="var(--edge)"
            strokeWidth="2"
            fill="none"
          />
        </svg>
        <div className="nn-branch">
          {[fall, rise].map((raw, i) => {
            const v = relu ? (i ? up : down) : raw;
            return (
              <div className={v > 0 ? 'nn-open' : ''} key={i}>
                <strong>{i ? 'Rise' : 'Fall'}</strong>
                <span>
                  {pair[i]} − {pair[1 - i]} = {num(raw)}
                </span>
                <span>
                  {relu ? 'ReLU' : 'Keep'} → <strong>{num(v)}</strong>
                </span>
              </div>
            );
          })}
        </div>
        <svg viewBox="0 0 300 32" aria-hidden="true">
          <path
            d="M75 0L150 31L225 0"
            stroke="var(--edge)"
            strokeWidth="2"
            fill="none"
          />
        </svg>
        <strong className="nn-sum">Sum = {sum}</strong>
      </div>
      <div className="fd-result" aria-live="polite">
        {!rise
          ? 'The pixels match. Both differences are zero either way.'
          : relu
            ? 'Only the ' +
              (rise > 0 ? 'rise' : 'fall') +
              ' detector passes a positive response. ReLU stops the other one cancelling it.'
            : 'A rise for one detector is a fall for the other. Add them directly and even this edge disappears.'}
      </div>
    </div>
  );
}
