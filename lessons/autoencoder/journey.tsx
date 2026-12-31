import { useState } from 'react';
import { Choices, Dial } from '../foundations';
import { CabinCrop, light } from './cabin';
import {
  encode,
  nights,
  opening,
  reconstruct,
  tick,
  train,
  type Lights,
  type Weights,
} from './model';

export const training = {
  'Similar lights': train(nights['Similar lights']),
  'Right at half': train(nights['Right at half']),
};

export const similar = training['Similar lights'].at(-1)!;
export const half = training['Right at half'].at(-1)!;
const originalNights = [opening, [4, 8], [6, 6]] as const;

export function NightPicker({
  value,
  change,
  options = originalNights,
}: {
  value: Lights;
  change: (v: Lights) => void;
  options?: readonly Lights[];
}) {
  return (
    <fieldset className="fd-choices ae-nights">
      <legend>Original lights · left and right</legend>
      <div className="fd-row">
        {options.map((pair) => (
          <button
            key={pair.join()}
            aria-pressed={pair[0] === value[0] && pair[1] === value[1]}
            onClick={() => change(pair)}
          >
            <Pixels lights={pair} />
            {pair.join(', ')}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function Pixels({ lights }: { lights: Lights }) {
  return (
    <span aria-hidden="true" className="ae-pixels">
      {lights.map((v, i) => (
        <i key={i} style={{ background: light(v) }} />
      ))}
    </span>
  );
}

export function Picture({ title, lights }: { title: string; lights: Lights }) {
  return (
    <div className="ae-picture">
      <strong>{title}</strong>
      <CabinCrop lights={lights} />
      <div>
        <b>{lights[0]}</b>
        <b>{lights[1]}</b>
      </div>
    </div>
  );
}

export function Pass({
  input,
  code,
  contrast,
  output,
}: {
  input: Lights;
  code: number;
  contrast?: number;
  output: Lights;
}) {
  return (
    <div className="ae-pass">
      <Picture title="Original" lights={input} />
      <div className="ae-code">
        <strong>Code</strong>
        <div>
          <b>{code}</b>
          {contrast != null && <b>{contrast}</b>}
        </div>
      </div>
      <Picture title="Rebuilt" lights={output} />
    </div>
  );
}

const stages = ['Encode', 'Decode', 'Check'] as const;

export function Overview() {
  const [stage, select] = useState<(typeof stages)[number]>('Encode');
  return (
    <div className="fd-stack ae-lab ae-overview" data-stage={stage}>
      <Pass {...reconstruct(opening, similar.weights)} />
      <Choices
        label="Follow the two pixels"
        options={stages}
        value={stage}
        onChange={select}
      />
      <div className="fd-result" aria-live="polite">
        {stage === 'Encode' && (
          <>
            The <b>encoder</b> reads 8 and 4. For this first try it sends their
            average, (8 + 4) ÷ 2 = <b>6</b>.
          </>
        )}
        {stage === 'Decode' && (
          <>
            The <b>decoder</b> receives only 6. It uses that value for each
            window, so both glow at <b>6</b>.
          </>
        )}
        {stage === 'Check' && (
          <>
            Compare the two pictures. The left window is <b>2 too dim</b>. The
            right is <b>2 too bright</b>. Training uses these misses to adjust
            both parts.
          </>
        )}
      </div>
    </div>
  );
}

export type Trial = {
  input: Lights;
  setInput: (v: Lights) => void;
  weights: Weights;
  setWeights: (v: Weights) => void;
};

function WeightDials({
  weights,
  setWeights,
  decoder = false,
}: Pick<Trial, 'weights' | 'setWeights'> & { decoder?: boolean }) {
  return (
    <>
      <Dial
        label="Encoder · Left share"
        min={0}
        max={1}
        step={tick}
        value={weights.share}
        onChange={(share) => setWeights({ ...weights, share })}
      />
      {decoder && (
        <Dial
          label="Decoder · Right multiplier"
          min={0}
          max={1}
          step={tick}
          value={weights.multiplier}
          onChange={(multiplier) => setWeights({ ...weights, multiplier })}
        />
      )}
    </>
  );
}

export function Encoder(trial: Trial) {
  const {
    input,
    setInput,
    weights: { share },
  } = trial;
  const code = encode(input, share);
  const right = 1 - share;
  return (
    <div className="fd-stack ae-lab">
      <NightPicker value={input} change={setInput} />
      <WeightDials {...trial} />
      <div className="ae-mixer">
        <div className="ae-two">
          {[share, right].map((weight, i) => (
            <div key={i}>
              <div
                className="ae-pane"
                aria-hidden="true"
                style={{ background: light(input[i]) }}
              />
              <div>{i ? 'Right' : 'Left'} × share</div>
              <b>
                {input[i]} × {weight} = {input[i] * weight}
              </b>
            </div>
          ))}
        </div>
        <svg viewBox="0 0 360 34" aria-hidden="true">
          {[share, right].map((weight, i) => (
            <path
              key={i}
              d={
                i
                  ? 'M274 4Q274 19 240 19H209Q185 19 185 32'
                  : 'M86 4Q86 19 120 19H151Q175 19 175 32'
              }
              fill="none"
              stroke={weight ? 'var(--accent)' : 'var(--line)'}
              strokeLinecap="round"
              strokeWidth={1 + 6 * weight}
              strokeDasharray={weight ? undefined : '4 4'}
            />
          ))}
        </svg>
        <div className="ae-total" aria-live="polite">
          Code &nbsp; {input[0] * share} + {input[1] * right} = <b>{code}</b>
        </div>
      </div>
      <div className="fd-hint">
        Right share = 1 − {share} = {right}.{' '}
        {share === 0
          ? 'Only the right window contributes.'
          : share === 1
            ? 'Only the left window contributes.'
            : input[0] === input[1]
              ? 'Equal lights give the same code at every setting.'
              : share === 0.5
                ? 'Equal shares give the average.'
                : 'The code is closer to the ' +
                  (share > 0.5 ? 'left' : 'right') +
                  ' reading.'}
      </div>
    </div>
  );
}

export function Decoder(trial: Trial) {
  const { input, setInput, weights } = trial;
  const result = reconstruct(input, weights);
  return (
    <div className="fd-stack ae-lab">
      <NightPicker value={input} change={setInput} />
      <Pass {...result} />
      <div className="ae-two ae-equations">
        <div>
          Left
          <br />
          <b>
            {result.code} × 1 = {result.output[0]}
          </b>
        </div>
        <div>
          Right
          <br />
          <b>
            {result.code} × {weights.multiplier} = {result.output[1]}
          </b>
        </div>
      </div>
      <WeightDials {...trial} decoder />
      <div className="fd-hint" aria-live="polite">
        Code = {input[0]} × {weights.share} + {input[1]} × {1 - weights.share} ={' '}
        <b>{result.code}</b>.
        {result.error === 0 && ' An exact match for this night.'}
      </div>
    </div>
  );
}

export function Loss({ input, setInput, weights, setWeights }: Trial) {
  const { code, output, error } = reconstruct(input, weights);
  const squares = output.map((v, i) => (v - input[i]) ** 2);
  const rules = [similar, half];
  const selected = rules.findIndex(
    (rule) =>
      rule.weights.share === weights.share &&
      rule.weights.multiplier === weights.multiplier,
  );
  return (
    <div className="fd-stack ae-lab">
      <NightPicker value={input} change={setInput} />
      <fieldset className="fd-choices">
        <legend>Try a rule</legend>
        <div className="fd-row">
          {rules.map((run, i) => (
            <button
              key={i}
              aria-pressed={i === selected}
              onClick={() => setWeights(run.weights)}
            >
              {i ? 'Copy left, halve it for right' : 'Average for both'}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="ae-chain">
        {selected === -1 && (
          <div className="fd-hint">Using your settings from the decoder</div>
        )}
        <div>
          Code = {input[0]} × {weights.share} + {input[1]} × {1 - weights.share}{' '}
          = <b>{code}</b>
        </div>
        <div>
          Left = <b>{code}</b> &nbsp; · &nbsp; Right = {code} ×{' '}
          {weights.multiplier} = <b>{output[1]}</b>
        </div>
      </div>
      <div className="ae-two ae-equations">
        {output.map((v, i) => (
          <div key={i}>
            <strong>{i ? 'Right' : 'Left'} error</strong>
            <div>
              {v} − {input[i]} = {v - input[i]}
            </div>
            <b>
              ({v - input[i]})² = {squares[i]}
            </b>
          </div>
        ))}
      </div>
      <div className="fd-result" aria-live="polite">
        <b>Loss</b> &nbsp; ({squares[0]} + {squares[1]}) ÷ 2 = <b>{error}</b>
        {error === 0 && <div>Both windows match.</div>}
      </div>
    </div>
  );
}
