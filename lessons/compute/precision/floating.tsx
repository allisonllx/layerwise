import { useState } from 'react';
import { Equation } from '../../../components/equation';
import { Lab, Choice, Result, Range } from '../../modern/ui';
import {
  inspectFloat,
  formats,
  weights,
  microBlock,
  type FloatKind,
} from './model';

const show = (x: number) => Number(x.toPrecision(6)).toString();

function Fields({ format, input }: { format: FloatKind; input: number }) {
  const { sign, bits, exp, bias, mantissa, normal, f, value, clipped, max } =
    inspectFloat(input, format);
  return (
    <>
      <div className="precision-fields">
        {['Sign', 'Exponent', 'Fraction'].map((name, i) => (
          <div key={name}>
            <span>
              {name} · {bits[i].length}
            </span>
            <b>{bits[i]}</b>
          </div>
        ))}
      </div>
      <div>
        <p className="sys-caption">
          {clipped
            ? 'Outside the finite range. Showing the nearest endpoint, ' +
              max +
              '. '
            : ''}
          {sign ? 'Negative' : 'Positive'} sign.{' '}
          {normal
            ? 'Exponent ' +
              parseInt(bits[1], 2) +
              ' minus its bias ' +
              bias +
              ' gives ' +
              exp +
              '.'
            : 'Zero exponent field. The leading digit is 0 for this tiny number.'}{' '}
          The fraction adds {mantissa} {mantissa === 1 ? 'part' : 'parts'} in{' '}
          {2 ** f}.
        </p>
        <Equation>{String.raw`${sign ? '-' : ''}\left(${Number(normal)}+\frac{${mantissa}}{2^{${f}}}\right)\,2^{${exp}}=${value}`}</Equation>
      </div>
    </>
  );
}

export function BitBudget() {
  const choices = ['FP16', 'BF16', 'FP32'] as const;
  const [fmt, choose] = useState<(typeof choices)[number]>('FP16'),
    [entry, select] = useState<string>('1.5');
  const x = Number(entry),
    info = inspectFloat(x, fmt);
  return (
    <Lab>
      <Choice
        label="Number to store"
        options={['1.5', '-1.5', '257', '2049', '65536']}
        value={entry}
        onChange={select}
      />
      <Choice
        label="Spend the bits"
        options={choices}
        value={fmt}
        onChange={choose}
      />
      <Fields format={fmt} input={x} />
      <table className="precision-table">
        <thead>
          <tr>
            <th>Format</th>
            <th>Stored</th>
            <th>Step above |value|</th>
          </tr>
        </thead>
        <tbody>
          {choices.map((t) => {
            const r = inspectFloat(x, t);
            return (
              <tr key={t} data-group={t === fmt ? '1' : undefined}>
                <th>{t}</th>
                <td>{r.clipped ? 'out of range' : r.value}</td>
                <td>{r.clipped ? '—' : show(r.step)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <Result>
        {info.clipped ? (
          'FP16 runs out of range at 65,504. BF16 can store 65,536 with the same total number of bits.'
        ) : (
          <>
            {x === info.value ? (
              <>
                Exact fit. In {fmt} the next larger magnitude is one step of{' '}
                {show(info.step)} away.
              </>
            ) : (
              <>
                Stored as {info.value}.{' '}
                {x - info.value === info.step / 2
                  ? 'The input is halfway between ticks. Choose the endpoint whose last bit is 0.'
                  : 'The lower tick is closer.'}
                <div className="precision-ticks">
                  <div>
                    <span>{info.value}</span>
                    <span>{info.value + info.step}</span>
                  </div>
                  <i
                    style={{ left: (100 * (x - info.value)) / info.step + '%' }}
                  >
                    <b>{x}</b>
                  </i>
                </div>
              </>
            )}
            {x === 257 && fmt === 'BF16'
              ? ' Try FP16. Three extra fraction bits buy eight times finer spacing here.'
              : ''}
          </>
        )}
      </Result>
    </Lab>
  );
}

export function EightBits() {
  const [fmt, select] = useState<'E4M3FN' | 'E5M2'>('E4M3FN'),
    [entry, set] = useState<string>('1.125');
  const x = Number(entry);
  return (
    <Lab>
      <Choice
        label="Value before rounding"
        options={['1.125', '1.5', '448', '1024', '32768']}
        value={entry}
        onChange={set}
      />
      <Choice
        label="FP8 format"
        options={['E4M3FN', 'E5M2'] as const}
        value={fmt}
        onChange={select}
      />
      <Fields format={fmt} input={x} />
      <table className="precision-table">
        <thead>
          <tr>
            <th>Format</th>
            <th>Max</th>
            <th>Stored</th>
            <th>Step at 1</th>
          </tr>
        </thead>
        <tbody>
          {(['E4M3FN', 'E5M2'] as const).map((t) => (
            <tr key={t} data-group={fmt === t ? '1' : undefined}>
              <th>{t}</th>
              <td>{formats[t].max}</td>
              <td>{inspectFloat(x, t).value}</td>
              <td>{inspectFloat(1, t).step}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Result>
        {x > 448
          ? 'E4M3FN clips here. E5M2 spends its extra exponent bit on reach.'
          : x === 1.125
            ? '1.125 is one step above 1 in E4M3FN. In E5M2 it sits halfway to 1.25 and rounds back to 1.'
            : 'Both can store this number exactly. The spacing matters when the value falls between codes.'}
      </Result>
    </Lab>
  );
}

export function Microscale() {
  const [peak, set] = useState(6),
    [kind, choose] = useState<'MXFP4' | 'MXFP8'>('MXFP4');
  const xs = [...weights(1), ...weights(1), ...weights(1), ...weights(peak)];
  const k = kind === 'MXFP4' ? 'E2M1' : 'E4M3FN',
    result = microBlock(xs, k),
    { scale, exponent, lost, bytes, rows } = result;
  const sample = rows[1];
  return (
    <Lab>
      <Choice
        label="32 weights sharing one scale"
        options={['MXFP4', 'MXFP8'] as const}
        value={kind}
        onChange={choose}
      />
      <Range label="Last weight" min={2} max={48} value={peak} onChange={set} />
      <div>
        <p className="sys-caption">
          Fit {peak} into a code no larger than {formats[k].max}. Round the
          required scale up to a power of two.
        </p>
        <Equation>{String.raw`\frac{${peak}}{${formats[k].max}} \;\longrightarrow\; 2^{${exponent}}=${scale}`}</Equation>
      </div>
      <div>
        <p className="sys-caption">
          Restored values · tan cells lost a nonzero weight
        </p>
        <ol className="precision-block">
          {rows.map((r, i) => (
            <li
              key={i}
              data-lost={r.code === 0}
              data-pick={i === 1}
              aria-label={r.x + ' becomes ' + r.restored}
            >
              {r.restored}
            </li>
          ))}
        </ol>
      </div>
      <Result>
        Weight 2 · {sample.x} ÷ {scale} → code {sample.code}. Multiply by{' '}
        {scale} to recover <b>{sample.restored}</b>.<br />
        {lost} of 32 vanish · {bytes - 1} bytes for codes + 1 for scale ={' '}
        {bytes} bytes.
      </Result>
    </Lab>
  );
}
