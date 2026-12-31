import { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { Choices, Dial } from '../foundations';
import { CabinCrop } from './cabin';
import {
  NightPicker,
  Pass,
  Picture,
  Pixels,
  half,
  similar,
  training,
} from './journey';
import {
  decode,
  loss,
  neighbors,
  nights,
  opening,
  reconstruct,
  withContrast,
  type Lights,
} from './model';

const datasets = ['Similar lights', 'Right at half'] as const;
const short = (value: number) => Number(value.toFixed(2));

export function Training() {
  const [batch, select] = useState<keyof typeof nights>('Similar lights');
  const [step, go] = useState(0);
  const steps = training[batch];
  const { weights, rows, mean } = steps[step];
  const first = rows[0];
  const next = steps[step + 1];
  const done = !next;
  return (
    <div className="fd-stack ae-lab">
      <Choices
        label="Four training nights"
        options={datasets}
        value={batch}
        onChange={(v) => {
          if (v !== batch) {
            select(v);
            go(0);
          }
        }}
      />
      <div className="ae-two ae-equations">
        <div>
          Left share <b>{weights.share}</b>
        </div>
        <div>
          Right multiplier <b>{weights.multiplier}</b>
        </div>
      </div>
      <table className="ae-table">
        <thead>
          <tr>
            <th>Original</th>
            <th>Code</th>
            <th>Rebuilt</th>
            <th>Loss</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ input, code, output, error }) => (
            <tr key={input.join()}>
              <td>
                <Pixels lights={input} /> {input.join(', ')}
              </td>
              <td>
                <b>{code}</b>
              </td>
              <td>
                <Pixels lights={output} /> {output.join(', ')}
              </td>
              <td>{short(error)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="fd-result" aria-live="polite">
        Step {step} &nbsp; · &nbsp; Mean loss <b>{short(mean)}</b>
        {!done && (
          <div className="fd-hint">
            First row · (({first.output[0]} − {first.input[0]})² + (
            {first.output[1]} − {first.input[1]})²) ÷ 2{' '}
            {first.error === short(first.error) ? '=' : '≈'}{' '}
            {short(first.error)}
          </div>
        )}
        {done && (
          <div>
            {batch === 'Similar lights'
              ? 'The model learned to send the average and repeat it. Every window misses by one.'
              : 'The model learned to send the left reading and halve it for the right. All four pairs match.'}
          </div>
        )}
      </div>
      <div className="fd-row ae-actions">
        <button
          className="fd-action"
          onClick={() => go(step + 1)}
          disabled={done}
        >
          Train one step
        </button>
        <button onClick={() => go(steps.length - 1)} disabled={done}>
          Finish
        </button>
        <button onClick={() => go(0)} disabled={!step}>
          Reset
        </button>
      </div>
      <details className="ae-candidates">
        <summary>{done ? 'Why did it stop?' : 'Which move wins next?'}</summary>
        <div className="fd-hint">
          Try changing each weight by +0.25, 0 or −0.25 within its range.
          {done
            ? ' No nearby pair improves the mean loss.'
            : ' The lowest mean loss wins.'}
        </div>
        <table className="ae-table">
          <thead>
            <tr>
              <th>Left share</th>
              <th>Right multiplier</th>
              <th>Mean loss</th>
            </tr>
          </thead>
          <tbody>
            {neighbors(nights[batch], weights).map((candidate) => (
              <tr
                key={
                  candidate.weights.share + '-' + candidate.weights.multiplier
                }
                className={
                  candidate.mean === (next?.mean ?? mean)
                    ? 'ae-best'
                    : undefined
                }
              >
                <td>{candidate.weights.share}</td>
                <td>{candidate.weights.multiplier}</td>
                <td>{short(candidate.mean)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

const widths = ['One number', 'Two numbers'] as const;
const signed = (value: number) => (value < 0 ? '(−' + -value + ')' : value);

export function Bottleneck() {
  const [input, set] = useState<Lights>(opening);
  const [left, right] = input;
  const [width, choose] = useState<(typeof widths)[number]>('One number');
  const wide = width === 'Two numbers';
  const { code, contrast, output } = withContrast(input);
  const rebuilt = wide ? output : decode(code, similar.weights.multiplier);
  return (
    <div className="fd-stack ae-lab">
      <Choices
        label="Send through the middle"
        options={widths}
        value={width}
        onChange={choose}
      />
      <Pass
        input={input}
        code={code}
        contrast={wide ? contrast : undefined}
        output={rebuilt}
      />
      <div className="ae-chain">
        <div>
          Average = ({left} + {right}) ÷ 2 = <b>{code}</b>
        </div>
        <div className={wide ? 'ae-kept' : 'fd-hint'}>
          Half the difference = ({left} − {right}) ÷ 2 = <b>{contrast}</b>
          {!wide && ' · dropped'}
        </div>
        {wide && (
          <div className="ae-two">
            <div>
              Left
              <br />
              <b>
                {code} + {signed(contrast)} = {rebuilt[0]}
              </b>
            </div>
            <div>
              Right
              <br />
              <b>
                {code} − {signed(contrast)} = {rebuilt[1]}
              </b>
            </div>
          </div>
        )}
      </div>
      <div className="ae-two">
        <Dial
          label="Left light"
          min={0}
          max={10}
          step={1}
          value={left}
          onChange={(l) => set([l, right])}
        />
        <Dial
          label="Right light"
          min={0}
          max={10}
          step={1}
          value={right}
          onChange={(r) => set([left, r])}
        />
      </div>
      <div className="ae-swap">
        <button onClick={() => set([right, left])} disabled={right === left}>
          <ArrowLeftRight /> Swap lights
        </button>
        <b aria-live="polite">Loss {loss(input, rebuilt)}</b>
      </div>
    </div>
  );
}

export function Sampling() {
  const [code, choose] = useState(5);
  const [draws, tally] = useState({ seen: 0, count: 0 });
  const landmarks = [...new Set(similar.rows.map((r) => r.code))];
  const hits = similar.rows.filter((r) => r.code === code);
  const output = decode(code, similar.weights.multiplier);
  function draw() {
    const sample = Math.floor(11 * Math.random());
    choose(sample);
    tally(({ seen, count }) => ({
      seen: seen + Number(landmarks.includes(sample)),
      count: count + 1,
    }));
  }
  return (
    <div className="fd-stack ae-lab">
      <div className="ae-sample">
        <CabinCrop lights={output} />
        <div>
          <strong>Decoder output</strong>
          <div>
            Left = {code} × 1 = <b>{output[0]}</b>
          </div>
          <div>
            Right = {code} × 1 = <b>{output[1]}</b>
          </div>
        </div>
      </div>
      <div className="ae-draw-code">
        <Dial
          label="Code to decode"
          min={0}
          max={10}
          step={1}
          value={code}
          onChange={choose}
        />
        <div className="ae-scale" aria-hidden="true">
          {Array.from({ length: 11 }, (_, i) => (
            <span
              key={i}
              className={landmarks.includes(i) ? 'ae-seen' : undefined}
            >
              {i}
            </span>
          ))}
        </div>
      </div>
      <div>
        <div className="ae-key">Final codes for the four nights</div>
        <div className="ae-two ae-landmarks">
          {landmarks.map((z) => (
            <button key={z} onClick={() => choose(z)} aria-pressed={z === code}>
              <span>
                {similar.rows
                  .filter((r) => r.code === z)
                  .map((row) => (
                    <span key={row.input.join()}>{row.input.join(', ')}</span>
                  ))}
              </span>
              <span>→</span>
              <b>{z}</b>
            </button>
          ))}
        </div>
      </div>
      <div className="fd-row">
        <button className="fd-action" onClick={draw}>
          Draw a code
        </button>
        <div className="fd-hint">
          <div>Chance of 2 or 8 · 2 in 11</div>
          <div aria-live="polite">
            Your tally ·{' '}
            {draws.count
              ? draws.seen +
                ' of ' +
                draws.count +
                (draws.count === 1 ? ' draw' : ' draws')
              : 'No draws yet'}
          </div>
        </div>
      </div>
      <div className="fd-result" aria-live="polite">
        <b>{hits.length} of 4 nights</b> gave code {code}.{' '}
        {hits.length > 0
          ? 'Two different pairs led here. The decoder gives them the same reconstruction.'
          : code > landmarks[0] && code < landmarks[1]
            ? 'This code sits between 2 and 8. How often would both lights really shine at this level?'
            : 'This code is outside the range from 2 to 8. The decoder still returns a pair, with no estimate of how likely it is.'}
      </div>
    </div>
  );
}

const testNights = [opening, [10, 5], [5, 10]] as const;

export function Recap() {
  const [input, set] = useState<Lights>(opening);
  const results = [similar, half].map((run) => reconstruct(input, run.weights));
  return (
    <div className="fd-stack ae-lab">
      <NightPicker value={input} change={set} options={testNights} />
      <div className="ae-two ae-compare">
        {results.map(({ code, output, error }, i) => (
          <div key={i}>
            <Picture title={datasets[i]} lights={output} />
            <div>
              Code <b>{code}</b>
            </div>
            <div>
              Loss <b>{error}</b>
            </div>
          </div>
        ))}
      </div>
      <div className="fd-result" aria-live="polite">
        {input[0] === 8
          ? 'The painter who learned the average misses the brighter side. The other painter has seen 8 and 4 together and gets both right.'
          : input[0] === 10
            ? 'Neither model trained on 10 and 5. The rule that halves the left reading still works because the same pattern holds.'
            : 'Swapping the lights breaks the half-brightness rule. The average now gives the smaller loss, though it still loses which side was brighter.'}
      </div>
    </div>
  );
}
