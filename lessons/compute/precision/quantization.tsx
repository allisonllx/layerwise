import { EightBits, Microscale } from './floating';
import { Equation } from '../../../components/equation';
import { useState } from 'react';
import type { Question } from '../../../components/prediction';
import { Lab, Range, Choice, Result, lesson } from '../../modern/ui';
import { encode, fields, weights, limits } from './model';

export const transfer: Question = [
  'A group uses integer codes from −7 to 7. Set its scale by dividing the largest magnitude by 7. That peak grows from 7 to 14. What happens to an unchanged weight of 1?',
  ['It stays 1', 'It becomes 2', 'It becomes 0'],
  2,
  'The scale doubles from 1 to 2. Now 1 ÷ 2 sits halfway between codes 0 and 1. Rounding to even picks 0. Giving the large value its own group would protect this weight.',
];

type Encoding = ReturnType<typeof encode>;
const show = (v: number) => Number(v.toPrecision(4)).toString();
const tinyError = (n: number) => n > 0 && n < 0.000001;
const displayError = (n: number) => (tinyError(n) ? '<10⁻⁶' : show(n));

function WeightTable({ data, group }: { data: Encoding; group?: number }) {
  const [index, select] = useState(1);
  const item = data.rows[index];
  const size = group ?? data.rows.length;
  const start = Math.floor(index / size) * size;
  const peak = Math.max(
    ...data.rows.slice(start, start + size).map((r) => Math.abs(r.input)),
  );
  return (
    <div>
      <p className="sys-caption">
        Pick an input to trace it.{' '}
        {group !== undefined && (
          <>
            Group peak {peak} ÷ 7 gives a step of about {show(item.scale)}.{' '}
          </>
        )}
        {item.input} ÷ {show(item.scale)} ≈ {show(item.input / item.scale)}.{' '}
        {item.clipped ? 'Clip to' : 'Round to'} {item.code}. Multiply back to
        get {show(item.restored)}.
      </p>
      <table className="precision-table">
        <thead>
          <tr>
            <th>Input</th>
            <th>Code</th>
            <th>Restored</th>
            <th>|Error|</th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, i) => (
            <tr
              key={i}
              data-group={Math.floor(i / size) % 2}
              data-pick={index === i}
            >
              <td>
                <button
                  aria-label={'Trace weight ' + (i + 1) + ', ' + row.input}
                  aria-pressed={index === i}
                  onClick={() => select(i)}
                >
                  {row.input}
                </button>
              </td>
              <td>
                {row.code}
                {row.clipped ? '*' : ''}
              </td>
              <td>{show(row.restored)}</td>
              <td>{displayError(row.error)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Integers() {
  const [format, pick] = useState<'INT4' | 'INT8'>('INT4'),
    [scale, set] = useState(0.25);
  const data = encode(weights(8), format, 8, scale);
  const last = data.rows[7];
  return (
    <Lab>
      <Choice
        label="Weight format"
        options={['INT4', 'INT8'] as const}
        value={format}
        onChange={pick}
      />
      <Range
        label="Scale · step size"
        min={0.0625}
        max={1.25}
        step={0.0625}
        value={scale}
        onChange={set}
      />
      <p className="sys-caption">
        Codes ±{limits[format]} · restored range ±{limits[format] * scale} · *
        clipped
      </p>
      <WeightTable data={data} />
      <Result>
        {8 > limits[format] * scale ? (
          <>
            The largest code reaches only {limits[format] * scale}. The weight 8
            is outside the range.
          </>
        ) : last.error > 0 ? (
          <>
            8 is in range but lies between steps. The nearest step gives{' '}
            {show(last.restored)}.
          </>
        ) : (
          <>8 lands exactly on step {last.code}.</>
        )}
        <br />
        Average distance from the original (mean absolute error){' '}
        {show(data.error)} · {data.rows.filter((row) => row.code === 0).length}{' '}
        of 8 weights rounded to zero
      </Result>
    </Lab>
  );
}

function Scales() {
  const [peak, set] = useState(8),
    [group, pick] = useState('8');
  const row = weights(peak);
  const data = encode(row, 'INT4', Number(group)),
    baseline = encode(row, 'INT4', 8);
  return (
    <Lab>
      <Range label="Last weight" min={1} max={32} value={peak} onChange={set} />
      <Choice
        label="Weights sharing one scale"
        options={['8', '4', '2']}
        value={group}
        onChange={pick}
      />
      <p className="sys-caption">
        Group scales in order · {data.scales.map(show).join(' / ')}
      </p>
      <WeightTable data={data} group={Number(group)} />
      {data.rows.some((r) => tinyError(r.error)) && (
        <p className="sys-caption">
          A scale rounded to FP32 can shift even the peak slightly. The mark
          &lt;10⁻⁶ means the error is less than one millionth.
        </p>
      )}
      <p className="sys-caption">
        Mean absolute error · {show(data.error)} here vs {show(baseline.error)}{' '}
        with one scale
      </p>
      <Result>
        {data.payload} bytes for weights + {data.scales.length} × 4 bytes for
        scales = {data.bytes} bytes. The original FP16 row uses 8 × 2 ={' '}
        {row.length * 2} bytes.
      </Result>
    </Lab>
  );
}

function Floating() {
  const [peak, set] = useState(32),
    [index, select] = useState(4);
  const row = weights(peak);
  const floats = encode(row, 'FP8', 8),
    integers = encode(row, 'INT8', 8);
  const weight = floats.rows[index - 1],
    integer = integers.rows[index - 1];
  return (
    <Lab>
      <Range
        label="Last weight"
        min={1}
        max={128}
        value={peak}
        onChange={set}
      />
      <div>
        <p className="sys-caption">Select a weight</p>
        <div className="precision-steps">
          {row.map((v, i) => (
            <button
              key={i}
              aria-label={'Weight ' + (i + 1) + ', ' + v}
              aria-pressed={index === i + 1}
              onClick={() => select(i + 1)}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      <p className="sys-caption">
        Divide {weight.input} by the FP8 scale {show(weight.scale)} and round to{' '}
        {weight.code}.
      </p>
      <div className="precision-bits">
        {fields(weight.code).map((bits, i) => (
          <div key={i}>
            {['Sign', 'Exponent', 'Fraction'][i]}
            <b>{bits}</b>
          </div>
        ))}
      </div>
      <table className="precision-table">
        <thead>
          <tr>
            <th>Type</th>
            <th>Scale</th>
            <th>Code</th>
            <th>Restored</th>
          </tr>
        </thead>
        <tbody>
          {[weight, integer].map((item, i) => (
            <tr key={i}>
              <th>{i ? 'INT8' : 'FP8'}</th>
              <td>{show(item.scale)}</td>
              <td>{show(item.code)}</td>
              <td>{show(item.restored)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Result>
        Error for {weight.input} · FP8 {displayError(weight.error)} · INT8{' '}
        {displayError(integer.error)}.
        {[weight, integer].some((r) => tinyError(r.error)) && (
          <>
            {' '}
            A scale rounded to FP32 can leave an error below one millionth
            (&lt;10⁻⁶) even when the displayed values match.
          </>
        )}
        <br />
        Mean absolute error over all eight weights · FP8 {show(
          floats.error,
        )} vs
        INT8 {show(integers.error)}
      </Result>
      <details className="sys-investigate">
        <summary>See the values before display rounding</summary>
        <p>
          The largest magnitude is {Math.max(...row.map(Math.abs))}. Divide it
          by 448 for FP8 or 127 for INT8, then save the scale in FP32. Here we
          multiply each code by its stored scale using browser arithmetic.
        </p>
        {[weight, integer].map((item, i) => (
          <p key={i}>
            {i ? 'INT8' : 'FP8'} · {item.code} × {item.scale} = {item.restored}
          </p>
        ))}
      </details>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'integers',
      label: 'Integer codes',
      title: (
        <>
          Which weights <em>disappear?</em>
        </>
      ),
      intro:
        'A weight is a number a model multiplies by an input. Quantization replaces each weight with one of a few codes. Here a four-bit integer (INT4) gives us codes from −7 to 7. Give each step a size, called the scale. With steps of 0.25, code 2 stands for 2 × 0.25 = 0.5.',
      tryThis:
        'Pick 8. Why does it come back as 1.75? Raise the scale until 8 fits in range. Did 0.5 survive? Try INT8 at scale 0.25.',
      Lab: Integers,
      caption:
        'Divide by the scale, round to the nearest integer and clip any code outside the range to the nearest endpoint. Halfway cases go to the even code. The error column shows the distance between the original and restored weights.',
      takeaway:
        'A wider step reaches larger weights but can erase small ones. One extreme value forces a choice for the entire row. Could we isolate it?',
      explain: 'Why use only 15 codes for INT4?',
      deeper: (
        <>
          <p>
            Signed four-bit integers run from −8 to 7. We leave −8 unused so
            both signs have the same range. INT8 here uses −127 through 127.
            Other implementations use the full signed range or add a zero point
            to shift the grid.
          </p>
          <p>
            Halfway values round to the nearest even code. At scale 0.25, −0.125
            lands halfway between −1 and 0, so it becomes 0. We average absolute
            errors so opposite signs never cancel.
          </p>
        </>
      ),
      next: 'Split the row',
    },
    {
      id: 'scales',
      label: 'Group scales',
      title: (
        <>
          How much does a <em>scale cost?</em>
        </>
      ),
      intro:
        'Keep the same eight weights and INT4 codes. Within each group, divide the largest absolute weight by 7 to set the step. This fits the largest value while giving smaller neighbors the finest spacing possible under that rule.',
      tryThis:
        'Set the last weight to 32. Compare groups of eight and four. Which weights recover? Then try pairs.',
      Lab: Scales,
      caption:
        'Each band of rows shares a scale. Eight bits make a byte, so two INT4 codes fit in one byte. Each 32-bit scale (FP32) costs four bytes. The table rounds values for display.',
      takeaway:
        'With pairs, the scales alone take as much space as the original FP16 row. Larger groups spread that cost across more weights. A different option gives each weight its own way to change the spacing.',
      explain: 'Does the smallest group always win?',
      deeper: (
        <>
          <p>
            A smaller group can improve average error while moving a particular
            weight farther from its nearest grid point. For example, changing a
            step from 0.5 to 0.4 makes 0.5 harder to store exactly.
          </p>
          <p>
            We round each scale to FP32, then use browser number arithmetic to
            reconstruct weights. Display values are rounded separately. Real
            kernels may use smaller scales, require specific group sizes or pad
            packed rows for alignment. They also spend work unpacking and
            rescaling values.
          </p>
        </>
      ),
      next: 'Give each weight an exponent',
    },
    {
      id: 'variants',
      label: 'Two ways to spend eight bits',
      title: (
        <>
          A finer grid or a <em>longer ruler?</em>
        </>
      ),
      intro:
        'With an integer and a shared scale, every weight lands on the same evenly spaced grid. Give each weight a small exponent of its own and that grid can stretch. After the sign, E4M3FN spends four bits on the exponent and three on the fraction. E5M2 trades one fraction bit for another exponent bit.',
      tryThis:
        'Count the steps from 1 to 2. Three fraction bits give eight steps, two give four. Which format can hit 1.125? Now compare them at 1,024.',
      Lab: EightBits,
      caption:
        'No shared scale yet. This experiment clips overflow to the largest finite magnitude. FN allows finite values and an invalid number (NaN), with no infinity. A normal number has a leading 1 before its fraction bits.',
      takeaway:
        'Range and precision answer different questions. Can we reach the largest weight? Can we still tell the smallest ones apart? A shared scale lets us move the grid to suit a row of real weights.',
      explain: 'Where do 448 and 57,344 come from?',
      deeper: (
        <>
          <p>
            In E4M3FN the last fraction code at the highest exponent is reserved
            for an invalid number (NaN). E5M2 reserves its whole top exponent
            for infinities and invalid results. The largest remaining
            significands are 1 + 6/8 and 1 + 3/4.
          </p>
          <Equation>{String.raw`(1+6/8)\,2^{15-7}=448`}</Equation>
          <Equation>{String.raw`(1+3/4)\,2^{30-15}=57{,}344`}</Equation>
          <p>
            FP8 names a family. Check the exact format, rounding rule and scale
            convention when moving weights between runtimes.
          </p>
        </>
      ),
      next: 'Try a scaled row',
    },
    {
      id: 'fp8',
      label: 'Floating codes',
      title: (
        <>
          What can eight bits <em>buy?</em>
        </>
      ),
      intro:
        'Return to our eight weights. Give the whole row one scale, first with integer codes (INT8) and then with floating codes (FP8). In FP8, individual exponents still let the grid pack more values near zero. Does that always shrink the error?',
      tryThis:
        'Take the last weight up to 64. Can INT8 still represent −0.125? Then set the last weight to 1 and inspect −0.75.',
      Lab: Floating,
      caption:
        'Both formats use one scale per row. Divide the largest magnitude by 448 for FP8 or 127 for INT8. The bits show the selected FP8 code before rescaling.',
      takeaway:
        'Floating spacing can preserve tiny values beside a large outlier. On a narrow range, INT8 can give smaller errors. A scale saves precision, but we just spent 32 bits storing it. Can a group share only eight?',
      explain: 'How do I read those bits?',
      deeper: (
        <>
          <p>
            For a normal code, read the exponent bits as an integer e and the
            fraction as f. The magnitude is (1 + f/8) × 2ᵉ⁻⁷. For example, 0
            0111 100 means +1.5. The row scale multiplies this code to recover
            the weight.
          </p>
          <p>
            Exponent zero uses f × 2⁻⁹, allowing tiny values called subnormals.
            Exponent 15 and fraction 7 signal an invalid number (NaN). The
            largest finite magnitude is 448. We saturate at that limit and round
            ties to even. Other FP8 variants use different rules.
          </p>
        </>
      ),
      next: 'Share an exponent',
    },
    {
      id: 'microscaling',
      label: 'Microscaling',
      title: (
        <>
          How can a single <em>byte</em> help 32 weights?
        </>
      ),
      intro:
        'Take four copies of our row with the last value set to 1. Change just the final weight of the block. In a microscaling (MX) format each weight has its own small floating code. All 32 also share an exponent. One byte moves the whole group up or down by powers of two.',
      tryThis:
        'In MXFP4, move the last weight from 6 to 7. Why does weight 2 change from 0.5 to zero? Keep the same input and switch to MXFP8.',
      Lab: Microscale,
      caption:
        'MXFP4 uses E2M1. The positive magnitudes are 0.5, 1, 1.5, 2, 3, 4 and 6. MXFP8 here uses E4M3. We choose the smallest power-of-two scale that fits the peak, then round each code to nearest, ties to even.',
      takeaway:
        'A larger neighbour can erase an unchanged weight. The extra scale costs a quarter of a bit per weight before padding. A smaller file saves arithmetic time only if the execution path benefits too. Next we’ll combine values in parallel, the operation needed to find the peak.',
      explain: 'What does a deployed model actually store?',
      deeper: (
        <>
          <p>
            The shared byte is E8M0. A field from 0 through 254 stores a power
            of two with exponent equal to the field minus 127. At scale 2 the
            input 0.5 becomes 0.25, exactly halfway between 0 and 0.5 in E2M1.
            Rounding picks 0.
          </p>
          <Equation>{String.raw`\frac{32\cdot4+8}{32}=4.25\ \text{bits per weight}`}</Equation>
          <p>
            The gpt-oss-20b configuration uses MXFP4 for expert weights and
            excludes attention and the router. The 4.25-bit calculation applies
            to those packed blocks. The model also needs other weights,
            activations and a KV cache.
          </p>
          <p>
            NVIDIA Transformer Engine documents native MXFP8 on Blackwell. A
            runtime might instead expand packed weights before multiplication.
            The choice of scale, tensor layout and supported kernels all matter.
            This demonstration computes representation error, without timing a
            kernel.
          </p>
        </>
      ),
    },
  ],
  <p>
    TensorRT uses blocks of 64 or 128 weights for INT4. With 64 weights, one
    four-byte scale adds just half a bit per weight. Smaller storage can help
    when reading weights dominates. Whether the conversion pays off depends on
    the kernel, hardware and workload. These errors describe one row of weights,
    so evaluating a model still requires task data.
  </p>,
  [
    [
      'TensorRT · quantization schemes',
      'https://docs.nvidia.com/deeplearning/tensorrt/latest/inference-library/quantized-types-schemes.html',
    ],
    [
      'OCP · Microscaling formats, sections 5 and 6',
      'https://www.opencompute.org/documents/ocp-microscaling-formats-mx-v1-0-spec-final-pdf',
    ],
    [
      'NVIDIA Transformer Engine · MXFP8 scaling',
      'https://docs.nvidia.com/deeplearning/transformer-engine/features/low_precision_training/mxfp8/mxfp8.html',
    ],
    [
      'OpenAI · gpt-oss model card, section on quantization',
      'https://cdn.openai.com/pdf/419b6906-9da6-406c-a19d-1bb078ac7637/oai_gpt-oss_model_card.pdf',
    ],
    [
      'OpenAI · gpt-oss-20b quantization configuration',
      'https://huggingface.co/openai/gpt-oss-20b/blob/main/config.json',
    ],
    ['ONNX · float8 formats', 'https://onnx.ai/onnx/technical/float8.html'],
    ['Micikevicius et al. · FP8 Formats for Deep Learning', '2209.05433'],
  ],
);
