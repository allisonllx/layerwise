import { useState } from 'react';
import { ArrowRight, Droplet } from 'lucide-react';
import { Choices, Dial } from '../foundations';
import { pots, readout, run, update } from './model';

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday'];
const potNames = ['Monday', 'Tuesday'] as const;
const format = (n: number) => String(Number(n.toFixed(4))).replace('-', '−');

// A single fixed vertical scale throughout the lesson. Set the capacity
// above four to leave room for the extra water in the one-step experiment.
export function Level({ value }: { value: number }) {
  return (
    <span className="rnn-level" aria-hidden="true">
      <span style={{ height: `${(100 * value) / 6}%` }} />
    </span>
  );
}

export function Calendar() {
  const [view, setView] = useState('Wednesday only');
  const show = view === 'All three days';
  return (
    <div className="rnn-lab fd-stack">
      <Choices
        label="Watering record"
        options={['Wednesday only', 'All three days']}
        value={view}
        onChange={setView}
      />
      {potNames.map((name) => (
        <div className="rnn-strip" key={name}>
          <b>{name} pot</b>
          <div className="rnn-dates">
            {pots[name].map((amount, i) => (
              <div
                className="rnn-date"
                key={i}
                data-obscured={(!show && i < 2) || undefined}
              >
                <span>{days[i].slice(0, 3)}</span>
                <strong>
                  {!show && i < 2 ? (
                    '· · ·'
                  ) : (
                    <>
                      <Droplet
                        aria-hidden
                        fill={amount ? 'currentColor' : 'none'}
                      />
                      {amount}
                    </>
                  )}
                </strong>
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className="fd-result" aria-live="polite">
        {show
          ? 'Both got 4 scoops in total. The Monday pot had one extra day to dry.'
          : 'Both got 0 scoops today. With just this input the network has to give the same answer for both.'}
      </div>
    </div>
  );
}

export function OneDay() {
  const [water, setWater] = useState(0);
  const { previous, carried, sum, state } = update(4, water, 0.5);
  return (
    <div className="rnn-lab fd-stack">
      <div className="rnn-change">
        <div>
          Monday
          <Level value={previous} />
          <b>{previous}</b>
        </div>
        <span>
          × 0.5
          <ArrowRight aria-hidden />
        </span>
        <div>
          Kept
          <Level value={carried} />
          <b>{carried}</b>
        </div>
        <span>
          {water < 0 ? '−' : '+'} {Math.abs(water)}
          <ArrowRight aria-hidden />
        </span>
        <div>
          Tuesday
          <Level value={state} />
          <b>{state}</b>
        </div>
      </div>
      <Dial
        label="Tuesday’s input"
        min={-3}
        max={4}
        step={1}
        value={water}
        onChange={setWater}
        format={format}
      />
      <div className="fd-hint">
        Positive means water added. Negative means extra water lost to the wind.
      </div>
      <div className="fd-result" aria-live="polite">
        <strong>
          0.5 × {previous} {water < 0 ? '−' : '+'} {Math.abs(water)} ={' '}
          {format(sum)}
        </strong>
        <div>
          {sum < 0
            ? 'ReLU sets the negative sum to 0. Wednesday starts with an empty pot.'
            : `ReLU keeps ${state}. That’s the state we pass to Wednesday.`}
        </div>
      </div>
    </div>
  );
}

export function Unroll() {
  const [selected, select] = useState(1);
  const [weight, setWeight] = useState(0.5);
  const [extended, extend] = useState(false);
  const steps = run(extended ? [...pots.Monday, 0] : pots.Monday, weight);
  const focus = steps[selected];
  return (
    <div className="rnn-lab fd-stack">
      <fieldset className="rnn-steps" aria-label="Inspect a day">
        {steps.map((day, i) => (
          <button
            key={i}
            aria-pressed={selected === i}
            onClick={() => select(i)}
          >
            <b>{days[i].slice(0, 3)}</b>
            <span>+{day.input} in</span>
            <span className="rnn-weight">×{weight}</span>
            <Level value={day.state} />
            <strong>{format(day.state)}</strong>
          </button>
        ))}
      </fieldset>
      <div className="fd-hint">
        Each arrow passes the state to the next day. The weight multiplies the
        incoming state.
      </div>
      <Dial
        label="Shared weight"
        min={0}
        max={1}
        step={0.1}
        value={weight}
        onChange={setWeight}
      />
      <div className="fd-result" aria-live="polite">
        <b>{days[selected]}</b> · {weight} × {format(focus.previous)} +{' '}
        {focus.input} = <b>{format(focus.state)}</b>
        <div>
          {weight === 0
            ? 'Nothing carries over. Only today’s input counts.'
            : weight === 1
              ? 'Every scoop stays in the pot.'
              : selected
                ? `We start from ${days[selected - 1]}’s ${format(focus.previous)}.`
                : 'We start at 0 because the pot is dry.'}
        </div>
      </div>
      <button
        onClick={() => {
          extend(!extended);
          select(extended ? 2 : 3);
        }}
      >
        {extended ? 'Remove Thursday' : 'Add a dry Thursday'}
      </button>
    </div>
  );
}

function Meter({ value }: { value: number }) {
  return (
    <svg viewBox="0 0 320 166" className="rnn-meter" aria-hidden="true">
      <path
        d="M22 146 A138 138 0 0 1 298 146 Z"
        stroke="var(--ink)"
        strokeWidth="2"
        fill="var(--wash)"
      />
      <path
        d="M38 146 A122 122 0 0 1 160 24"
        stroke="var(--fd-gold)"
        strokeWidth="9"
        fill="none"
      />
      <path
        d="M160 24 A122 122 0 0 1 282 146"
        stroke="var(--fd-green)"
        strokeWidth="9"
        fill="none"
      />
      {Array.from({ length: 17 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 10 - 80} 160 146)`}>
          <path
            d={i % 2 === 0 ? 'M160 31V44' : 'M160 32V38'}
            stroke="var(--ink)"
            strokeWidth="2"
          />
          {i % 2 === 0 && (
            <text
              x="160"
              y="64"
              fill="var(--ink)"
              textAnchor="middle"
              fontSize="16"
              fontWeight="600"
              transform={`rotate(${80 - i * 10} 160 58)`}
            >
              {i / 2}
            </text>
          )}
        </g>
      ))}
      <path
        d="M153 145L160 72L167 145Z"
        className="rnn-needle"
        fill="var(--accent)"
        style={{ transform: `rotate(${value * 20 - 80}deg)` }}
      />
      <circle cx="160" cy="146" r="12" fill="var(--ink)" />
      <circle cx="160" cy="146" r="4" fill="var(--paper)" />
    </svg>
  );
}

export function Readout() {
  const [name, setName] = useState('Monday pot');
  const [scale, setScale] = useState(2);
  const steps = run(name === 'Monday pot' ? pots.Monday : pots.Tuesday);
  const state = steps[2].state;
  const value = readout(state, scale);
  return (
    <div className="rnn-lab fd-stack">
      <Choices
        label="Watered on"
        options={['Monday pot', 'Tuesday pot']}
        value={name}
        onChange={setName}
      />
      <div>
        <div className="rnn-trace">
          <span>State</span>
          {steps.map(({ state }, i) => (
            <b key={i}>
              {days[i].slice(0, 3)} {state}
            </b>
          ))}
        </div>
        <Meter value={value} />
      </div>
      <Dial
        label="Marks per state unit"
        min={1}
        max={4}
        step={1}
        value={scale}
        onChange={setScale}
      />
      <div className="fd-result" aria-live="polite">
        <strong>
          {scale} × {state} = {value} {value === 1 ? 'mark' : 'marks'} on
          Wednesday
        </strong>
        <div>The next update still receives a state of {state}.</div>
      </div>
    </div>
  );
}

export function CompareOrder() {
  const [amount, setAmount] = useState(4);
  const a = run(pots.Monday);
  const b = run([0, amount, 0]);
  const same = a[2].state === b[2].state;
  return (
    <div className="rnn-lab fd-stack">
      {[a, b].map((steps, index) => (
        <div className="rnn-strip" key={index}>
          <div className="rnn-balance">
            <b>{potNames[index]} pot</b>
            <span>
              {index ? amount : 4} {index && amount === 1 ? 'scoop' : 'scoops'}
            </span>
          </div>
          <div className="rnn-levels">
            {steps.map(({ state }, i) => (
              <div key={i}>
                <Level value={state} />
                <div>
                  <span>{days[i].slice(0, 3)}</span>
                  <b>{state}</b>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
      <Dial
        label="Scoops for the Tuesday pot"
        min={0}
        max={4}
        step={1}
        value={amount}
        onChange={setAmount}
      />
      <div className="fd-result" aria-live="polite">
        <b>
          {same
            ? 'Same state, different histories'
            : `The ${b[2].state > a[2].state ? 'Monday' : 'Tuesday'} pot is drier`}
        </b>
        <div>
          Monday’s 4 gets halved twice to 1. Tuesday’s {amount} gets halved once
          to {b[2].state}.
        </div>
      </div>
    </div>
  );
}

export function Rain() {
  const [rain, setRain] = useState(0);
  return (
    <div className="rnn-lab fd-stack">
      <div className="rnn-pair">
        {potNames.map((name) => {
          const step = run([...pots[name], rain])[3];
          return (
            <div key={name}>
              <strong>{name} pot</strong>
              <span>Wed state {step.previous}</span>
              <Level value={step.state} />
              <span>
                {step.previous} × 0.5 + {rain}
              </span>
              <b>Thu state {step.state}</b>
              <span>
                {readout(step.state)}{' '}
                {readout(step.state) === 1 ? 'mark' : 'marks'}
              </span>
            </div>
          );
        })}
      </div>
      <Dial
        label="Thursday water for each pot"
        min={0}
        max={4}
        step={1}
        value={rain}
        onChange={setRain}
      />
      <div className="fd-result" aria-live="polite">
        Adding {rain} to both leaves a gap of 0.5 in state. At 2 marks per unit,
        that’s one mark on the meter.
      </div>
    </div>
  );
}
