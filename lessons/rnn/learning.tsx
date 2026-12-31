import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Choices, Dial } from '../foundations';
import { blend, pots, readout, run, traceSignal, train } from './model';
import { Level } from './garden';

function number(value: number) {
  return String(Number(value.toFixed(6))).replace('-', '−');
}

export function Learning() {
  const [target, setTarget] = useState(3);
  const [trained, apply] = useState(false);
  const first = train(pots.Monday, 0.5, target);
  const second = train(pots.Monday, first.nextWeight, target);
  const nudge = 0.01;
  const state = first.steps[2].state;
  const reading = readout(state + nudge);
  const loss = (reading - target) ** 2;
  const slope = (loss - first.loss) / nudge;
  return (
    <div className="rnn-lab fd-stack">
      <Choices
        label="Measured on Wednesday"
        options={['3 marks', '1 mark']}
        value={target === 3 ? '3 marks' : '1 mark'}
        onChange={(value) => {
          setTarget(value === '3 marks' ? 3 : 1);
          apply(false);
        }}
      />
      <div>
        <b>
          Miss = {first.prediction} predicted − {target} measured ={' '}
          {number(first.miss)}
        </b>
        <div className="fd-hint">
          Nudge Wednesday’s state from {state} to {state + nudge}. The
          prediction rises from {first.prediction} to {reading}. Loss goes from{' '}
          {first.loss} to {number(loss)}. Divide the change in loss by the
          nudge.
        </div>
        <b>
          ({number(loss)} − {first.loss}) ÷ {nudge} = {number(slope)}
        </b>
        <div className="fd-hint">
          Smaller nudges bring this ratio closer to the state gradient of{' '}
          {number(first.backward[2].stateGradient)}.
        </div>
      </div>
      <table className="rnn-backward">
        <thead>
          <tr>
            <th scope="col">Before the step</th>
            <th scope="col">Mon</th>
            <th scope="col">Tue</th>
            <th scope="col">Wed</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Old state</th>
            {first.backward.map((step, i) => (
              <td key={i}>{step.previous}</td>
            ))}
          </tr>
          <tr>
            <th scope="row">State gradient</th>
            {first.backward.map((step, i) => (
              <td key={i}>
                {i > 0 && <ArrowLeft aria-hidden />}
                {number(step.stateGradient)}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Product</th>
            {first.backward.map((step, i) => (
              <td key={i}>{number(step.contribution)}</td>
            ))}
          </tr>
        </tbody>
      </table>
      <div>
        <div className="fd-hint">
          Move left, halving the gradient each day. Multiply down each column
          and add the products.
        </div>
        <b>Weight gradient = {number(first.gradient)}</b>
      </div>
      <button className="fd-action" onClick={() => apply(!trained)}>
        {trained ? 'Undo the step' : 'Take one training step'}
      </button>
      <div className="fd-result" aria-live="polite">
        {trained ? (
          <>
            <b>
              Weight 0.5 − ({number(first.gradient)} ÷ 160) ={' '}
              {number(first.nextWeight)}
            </b>
            <div>
              New states{' '}
              {second.steps.map((step) => number(step.state)).join(' → ')}. The
              meter predicts {number(second.prediction)}. Loss falls from{' '}
              {first.loss} to {number(second.loss)}.
            </div>
          </>
        ) : (
          <>
            <b>Starting weight 0.5 · Loss {first.loss}</b>
            <div>
              Subtract 1/160 of the gradient to{' '}
              {first.gradient < 0 ? 'raise' : 'lower'} the weight. We chose this
              small step to avoid jumping past the target.
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function LongGap() {
  const [weight, setWeight] = useState(0.5);
  const [days, setDays] = useState(8);
  const path = traceSignal(weight, days);
  const end = path[days];
  const highest = Math.max(1, end);
  return (
    <div className="rnn-lab fd-stack">
      <div>
        <div className="rnn-balance">
          <b>
            {days} {days === 1 ? 'day' : 'days'} earlier
          </b>
          <ArrowLeft aria-hidden />
          <b>Last day</b>
        </div>
        <figure
          className="rnn-path"
          aria-label={`Going backwards from the last day, the gradient is ${path.map(number).join(', ')}`}
        >
          {path
            .slice()
            .reverse()
            .map((value, i) => (
              <div key={i} style={{ height: `${(100 * value) / highest}%` }}>
                {(i === 0 || i === days) && <b>{number(value)}</b>}
              </div>
            ))}
        </figure>
        <div className="fd-hint">
          Each bar is one day. The tallest bar sets the scale.
        </div>
      </div>
      <Dial
        label="Weight per step"
        min={0.5}
        max={2}
        step={0.5}
        value={weight}
        onChange={setWeight}
      />
      <Dial
        label="Days back"
        min={1}
        max={10}
        step={1}
        value={days}
        onChange={setDays}
      />
      <div className="fd-result" aria-live="polite">
        <b>Start at 1. For each step back, multiply by {weight}.</b>
        <div>
          {weight === 1
            ? 'The gradient stays at 1 along this path.'
            : weight < 1
              ? `Only 1/${1 / end} of the gradient gets through. Over many days it can vanish.`
              : `The gradient grows to ${number(end)}. Repeated growth like this can make it explode.`}
        </div>
      </div>
    </div>
  );
}

export function Gate() {
  const [keep, setKeep] = useState(0.75);
  const { previous, state: proposal } = run(pots.Tuesday)[2];
  const { state, kept, added } = blend(previous, proposal, keep);
  return (
    <div className="rnn-lab fd-stack">
      <div className="rnn-pair">
        <div>
          <strong>Old state</strong>
          <Level value={previous} />
          <b>
            {previous} × {number(keep)}
          </b>
          <span>Keep {number(kept)}</span>
        </div>
        <div>
          <strong>Proposal</strong>
          <Level value={proposal} />
          <b>
            {proposal} × {number(1 - keep)}
          </b>
          <span>Add {number(added)}</span>
        </div>
      </div>
      <div>
        <div className="rnn-balance">
          <b>Old {Math.round(keep * 100)}%</b>
          <b>Proposal {Math.round((1 - keep) * 100)}%</b>
        </div>
        <div className="rnn-split" aria-hidden="true">
          <span style={{ width: `${keep * 100}%` }} />
        </div>
      </div>
      <Dial
        label="Gate · share of old state"
        min={0}
        max={1}
        step={0.05}
        value={keep}
        onChange={setKeep}
      />
      <div className="fd-result" aria-live="polite">
        <b>
          State = {number(kept)} + {number(added)} = {number(state)}
        </b>
        <div>
          {keep === 1
            ? 'The gate copies the old state exactly.'
            : keep === 0
              ? 'The proposal replaces the old state.'
              : `We keep ${number(keep)} of the old value. The rest of the mix, 1 − ${number(keep)} = ${number(1 - keep)}, comes from the proposal.`}
        </div>
      </div>
    </div>
  );
}
