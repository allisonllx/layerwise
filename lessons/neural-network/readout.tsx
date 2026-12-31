import { useState } from 'react';
import Link from 'next/link';
import { Choices, Dial } from '../foundations';
import {
  examples,
  predict,
  responses,
  measure,
  type Readout,
  train,
  rate,
  rounds,
  type Pair,
} from './model';
import { num, term, Samples, Swatches, type Selection } from './pixels';

const history = train(rounds);
const percent = (n: number) => (100 * n).toFixed(1) + '%';
const chance = (n: number) =>
  n > 0.9995 ? '>99.9%' : n < 0.0005 ? '<0.1%' : percent(n);
const penalty = (n: number) => n.toFixed(n < 0.001 ? 5 : 3);
function Odds({ p }: { p: number }) {
  return (
    <div className="nn-odds">
      <div>
        <span>Flat · {chance(1 - p)}</span>
        <strong>Edge · {chance(p)}</strong>
      </div>
      <div className="nn-track">
        <i style={{ width: percent(p) }} />
      </div>
    </div>
  );
}
type Setup = Selection & { model: Readout; edit: (m: Readout) => void };
export function Output(s: Setup) {
  const { weight, bias } = s.model;
  const { pair, target } = examples[s.index];
  const { contrast, score, p, edge } = predict(pair, { weight, bias });
  return (
    <div className="fd-stack">
      <Samples {...s} />
      <div className="nn-connection">
        <span>
          Contrast <b>{contrast}</b>
        </span>
        <span>
          × {num(weight)} + {term(bias)}
        </span>
        <span>
          Score <b>{num(score)}</b>
        </span>
      </div>
      <Odds p={p} />
      <Dial
        min={0}
        max={8}
        step={1}
        label="Weight on contrast"
        value={weight}
        onChange={(v) => s.edit({ weight: v, bias })}
      />
      <Dial
        min={-4}
        max={1}
        step={0.5}
        label="Output bias"
        value={bias}
        onChange={(v) => s.edit({ weight, bias: v })}
        format={(v) => num(v)}
      />
      <div className="fd-result" aria-live="polite">
        <strong>{edge ? 'Edge' : 'Flat'}.</strong>{' '}
        {score === 0
          ? 'Even odds. We only call an edge above 50%.'
          : Number(edge) === target
            ? 'That agrees with the target.'
            : 'That disagrees with the target.'}{' '}
        {contrast === 0
          ? 'Here the contrast is zero, so only the bias matters.'
          : 'This pair has contrast 1, so every extra unit of weight adds 1 to the score.'}
      </div>
      <div>
        <button onClick={() => s.edit({ weight: 4, bias: -2 })}>
          Restore 4 and −2
        </button>
      </div>
    </div>
  );
}

export function Loss(s: Setup) {
  const { rows, loss } = measure(s.model);
  const { p, target, loss: cost, name } = rows[s.index];
  const correct = target ? p : 1 - p;
  const digits = correct < 0.05 ? 6 : cost < 0.001 ? 5 : 4;
  const fraction = correct.toFixed(digits);
  const percentage = (100 * Number(fraction)).toFixed(digits - 2);
  return (
    <div className="fd-stack">
      <Samples {...s} />
      <Odds p={p} />
      <div className="nn-proof">
        <div>
          <span>Target</span>
          <strong>
            {name} · {target ? 'Edge (1)' : 'Flat (0)'}
          </strong>
        </div>
        <div>
          <span>Chance assigned to it</span>
          <strong>{chance(correct)}</strong>
        </div>
        <div>
          <span>Loss for {name}</span>
          <strong>{penalty(cost)}</strong>
        </div>
      </div>
      <Dial
        label="Output bias"
        min={-4}
        max={1}
        step={0.5}
        value={s.model.bias}
        format={(n) => num(n)}
        onChange={(bias) => s.edit({ ...s.model, bias })}
      />
      <div className="fd-row">
        <button
          onClick={() => {
            s.pick(3);
            s.edit({ weight: 4, bias: -2 });
          }}
        >
          Try Sky at 4 and −2
        </button>
        <span className="fd-hint">
          Weight stays at {s.model.weight} as you move the bias.
        </span>
      </div>
      <div className="fd-result" aria-live="polite">
        <strong>Mean loss · {loss.toFixed(3)}</strong>
        <br />
        West and East each cost {penalty(rows[0].loss)}. Tower and Sky each cost{' '}
        {penalty(rows[2].loss)}.{' '}
        {s.model.weight === 4 &&
          s.model.bias === -3 &&
          'Compared with a bias of −2, the extra loss on the edges outweighs the savings on the flat pairs.'}
      </div>
      <details className="nn-inspector">
        <summary>How do we calculate loss?</summary>
        <div className="fd-stack">
          <div>
            Start with the chance of the correct answer. For {name} we use the{' '}
            {target
              ? 'edge probability'
              : 'flat probability, one minus the edge probability'}
            . The display above shows {chance(correct)}. Before rounding for
            that display, the probability is about {percentage}%. Divide by 100
            to get {fraction}.
          </div>
          <div>
            Subtracting that fraction from 1 gives the chance of the wrong
            answer. To measure loss we use binary cross-entropy, which penalises
            confident mistakes more heavily. Apply the natural logarithm (ln) to
            the correct answer’s probability and reverse the sign.
          </div>
          <div>
            <strong>
              −ln({fraction}) ≈ {penalty(cost)}
            </strong>{' '}
            for {name}. We use the full probability before rounding. At 50% the
            loss is about 0.69. At 1% it’s about 4.61. As the probability
            approaches zero, the loss grows without bound.
          </div>
        </div>
      </details>
    </div>
  );
}

export function Training() {
  const [step, set] = useState(0);
  const { model, rows, loss } = history[step];
  const done = step === rounds;
  return (
    <div className="fd-stack">
      <div className="nn-end" aria-live="polite" aria-atomic="true">
        <strong>
          Step {step} of {rounds}
        </strong>
        <span>
          Mean loss <b>{loss.toFixed(3)}</b>
        </span>
      </div>
      <div className="nn-loss">
        {history.map((s, i) => (
          <i
            key={i}
            className={i === step ? 'nn-now' : ''}
            style={{
              height: percent(s.loss / history[0].loss),
              visibility: i <= step ? 'visible' : 'hidden',
            }}
          />
        ))}
      </div>
      <div className="fd-row">
        <button
          className="fd-action"
          disabled={done}
          onClick={() => set(step + 1)}
        >
          Train one step
        </button>
        <button disabled={done} onClick={() => set(rounds)}>
          Finish
        </button>
        <button disabled={!step} onClick={() => set(0)}>
          Reset
        </button>
      </div>
      <div className="nn-end">
        <span>
          Output weight <b>{num(model.weight, 3)}</b>
        </span>
        <span>
          Bias <b>{num(model.bias, 3)}</b>
        </span>
      </div>
      <table className="nn-table">
        <thead>
          <tr>
            <th>Pixels</th>
            <th>Contrast</th>
            <th>Target</th>
            <th>Edge %</th>
            <th>Loss</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <th>
                <Swatches pair={r.pair} mini />
                <span className="nn-name">{r.name}</span>
              </th>
              <td>{r.contrast}</td>
              <td>{r.target ? 'Edge' : 'Flat'}</td>
              <td>{percent(r.p)}</td>
              <td>{r.loss.toFixed(3)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="fd-result" aria-live="polite">
        {step === 0 ? (
          'West and East have contrast 1. Tower and Sky have contrast 0. With a weight of zero, the output ignores that difference.'
        ) : step === 1 ? (
          <>
            <strong>Only the weight changed.</strong> At first the edges and
            flat pairs pulled the bias equally in opposite directions. It stayed
            at zero, so Tower and Sky still get 50% with zero contrast. At{' '}
            {percent(rows[0].p)}, the edges are closer to their target of 100%.
            The flat pairs now pull harder, pushing the bias down on the next
            step.
          </>
        ) : step === 2 ? (
          <>
            <strong>The bias dropped.</strong> That brings Tower and Sky down to{' '}
            {percent(rows[2].p)}. For West and East, the weight rose enough to
            offset the drop and lift both predictions to {percent(rows[0].p)}.
          </>
        ) : (
          <>
            <strong>All four decisions still match the targets.</strong> The
            chance of an edge is now {percent(rows[0].p)} on either side of the
            tower and {percent(rows[2].p)} on both flat pairs. That extra
            confidence lowers mean loss from {history[2].loss.toFixed(3)} at
            step 2 to {loss.toFixed(3)}.
          </>
        )}
      </div>
      <GradientInspector step={step} />
      <div className="fd-hint">
        How could the detectors learn too?{' '}
        <Link href="/training/gradients#backward">Learning from errors</Link>{' '}
        follows the chain rule back through a hidden layer.
      </div>
    </div>
  );
}

function GradientInspector({ step }: { step: number }) {
  const { model, rows, dWeight, dBias, next } = history[step];
  const [selected, inspect] = useState('Weight');
  const isWeight = selected === 'Weight';
  const k = isWeight ? 'weight' : 'bias';
  const g = isWeight ? dWeight : dBias;
  return (
    <details className="nn-inspector">
      <summary>How does the update work?</summary>
      <div className="fd-stack">
        <div>
          Each setting has a slope that tells us how mean loss changes as we
          increase it slightly. The two slopes form the gradient. To reduce
          loss, we take a step in the opposite direction.
        </div>
        <div>
          With sigmoid and binary cross-entropy, the slope of each pair’s loss
          with respect to its score is the edge probability minus the target.
          Use fractions for probabilities and targets of 1 for edge and 0 for
          flat. At the start these errors are −0.5 for each edge and +0.5 for
          each flat pair.
        </div>
        <Choices
          label="Inspect a gradient"
          options={['Weight', 'Bias']}
          value={selected}
          onChange={inspect}
        />
        <div className="fd-result" aria-live="polite">
          {isWeight
            ? 'A unit of weight adds the contrast to each score. Multiply each error by that contrast.'
            : 'A unit of bias adds 1 to every score. Use each error directly.'}
          <div className="nn-gradient">
            {rows.map((row, i) => (
              <span key={i}>
                <small>{row.name}</small>
                {num(isWeight ? row.dWeight : row.dBias, 3)}
              </span>
            ))}
          </div>
          Mean = <strong>{num(g, 5)}</strong>.{' '}
          {step === rounds ? (
            'Training stops here.'
          ) : (
            <>
              We chose a learning rate of {rate}. Next {k} = {num(model[k], 5)}{' '}
              − {rate} × {termRounded(g)} ≈ <strong>{num(next[k], 3)}</strong>.
            </>
          )}
        </div>
      </div>
    </details>
  );
}
function termRounded(n: number) {
  return n < 0 ? '(' + num(n, 5) + ')' : num(n, 5);
}

export function Grey() {
  const [left, changeLeft] = useState(0.4);
  const [right, changeRight] = useState(0.6);
  const pair: Pair = [left, right];
  const m = history[rounds].model;
  const { contrast, p, edge } = predict(pair, m);
  return (
    <div className="fd-stack">
      <div className="nn-input">
        <Swatches pair={pair} />
        <div>
          Contrast <b>{num(contrast)}</b>
          <span>Training finished</span>
        </div>
      </div>
      <Dial
        label="Left brightness"
        min={0}
        max={1}
        step={0.1}
        value={left}
        onChange={changeLeft}
      />
      <Dial
        label="Right brightness"
        min={0}
        max={1}
        step={0.1}
        value={right}
        onChange={changeRight}
      />
      <div className="fd-row">
        <button
          onClick={() => {
            changeRight(left);
            changeLeft(right);
          }}
          disabled={left === right}
        >
          Swap sides
        </button>
        <button
          onClick={() => {
            changeLeft(0.4);
            changeRight(0.6);
          }}
        >
          Faint edge
        </button>
        <button
          onClick={() => {
            changeLeft(0.1);
            changeRight(0.9);
          }}
        >
          Sharp edge
        </button>
      </div>
      <Odds p={p} />
      <div className="fd-result" aria-live="polite">
        <strong>{edge ? 'Edge' : 'Flat'}.</strong>{' '}
        {contrast === 0
          ? 'Equal readings give zero contrast.'
          : edge
            ? 'The jump clears the learned threshold.'
            : 'The readings differ, but the jump falls short of the learned threshold.'}{' '}
        After {rounds} steps the score crosses zero at a contrast of about{' '}
        {num(-m.bias / m.weight, 3)}.
      </div>
    </div>
  );
}
export function ReturnTrip() {
  const [index, pick] = useState(0);
  const { pair, name } = examples[index];
  const model = history[rounds].model;
  const { contrast, score, p, edge } = predict(pair, model);
  const { down, up } = responses(pair);
  return (
    <div className="fd-stack">
      <Samples index={index} pick={pick} />
      <div className="nn-proof">
        <div>
          <span>Input · {name}</span>
          <Swatches pair={pair} />
        </div>
        <div>
          <span>Hidden layer</span>
          <strong>
            Fall {down} + Rise {up} = {contrast}
          </strong>
        </div>
        <div>
          <span>Final score</span>
          <strong>
            {num(model.weight, 3)} × {contrast} − {num(-model.bias, 3)} ≈{' '}
            {num(score, 3)}
          </strong>
        </div>
        <div>
          <span>After sigmoid</span>
          <strong>{percent(p)} edge</strong>
        </div>
      </div>
      <div className="fd-result" aria-live="polite">
        {edge
          ? 'The two sides wake up different detectors. Their sum is 1 on both sides, so the network calls both edges.'
          : 'Both detectors stay quiet on a uniform surface, whether it’s bright or dark.'}
      </div>
    </div>
  );
}
