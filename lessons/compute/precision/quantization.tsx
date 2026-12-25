import { EightBits, Microscale } from './floating';
import { Equation } from '../../../components/equation';
import { useState } from 'react';
import { Lab, Range, Choice, Result, lesson } from '../../modern/ui';
import { encode, fields, weights, limits } from './model';

type Encoding = ReturnType<typeof encode>;
const show = (v: number) => Number(v.toPrecision(4)).toString();

function WeightTable({ data, group = 8 }: { data: Encoding; group?: number }) {
  return (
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
          <tr key={i} data-group={Math.floor(i / group) % 2}>
            <td>{row.input}</td>
            <td>
              {row.code}
              {row.clipped ? '*' : ''}
            </td>
            <td>{show(row.restored)}</td>
            <td>
              {row.error > 0 && row.error < 0.000001
                ? '<10⁻⁶'
                : show(row.error)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Integers() {
  const [format, pick] = useState<'INT4' | 'INT8'>('INT4'),
    [scale, set] = useState(0.25);
  const data = encode(weights(8), format, 8, scale);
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
      <div>
        <p className="sys-caption">
          Follow the second weight. Round to the nearest code, then multiply
          back.
        </p>
        <Equation>{String.raw`\frac{0.5}{${scale}} \to ${data.rows[1].code} \to ${data.rows[1].restored}`}</Equation>
      </div>
      <WeightTable data={data} />
      <Result>
        Mean absolute error {show(data.error)} ·{' '}
        {data.rows.filter((row) => row.code === 0).length} of 8 weights rounded
        to zero
      </Result>
    </Lab>
  );
}

function Scales() {
  const [peak, set] = useState(8),
    [group, pick] = useState('4');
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
      <p className="sys-caption">
        Mean absolute error · {show(data.error)} here vs {show(baseline.error)}{' '}
        with one scale
      </p>
      <Result>
        {data.payload} B weights + {4 * data.scales.length} B scales ={' '}
        {data.bytes} B total. The original FP16 row uses {row.length * 2} B.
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
        Mean absolute error over all eight weights · FP8 {show(floats.error)} vs
        INT8 {show(integers.error)}
      </Result>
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
        'A linear layer needs to read its weights before it can multiply them. Four bits per weight would fit four times as many as FP16 in the same space, before overhead. How do we store a fraction like 0.5 in an integer?',
      tryThis:
        'At scale 0.25, code 2 restores 0.5. Raise the scale until 8 is within range. What happens to 0.5? Try INT8 and return to 0.25.',
      Lab: Integers,
      caption:
        'Divide each weight by the scale and round to the nearest integer. Clip the result to the code range. Multiply the code by the same scale to restore the weight.',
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
        'Each band of rows shares one scale. We pack two INT4 weights per byte and store each scale as a four-byte FP32 number.',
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
        'Switch formats at 1.125. Then ask each to store 1,024. Look for the first place the extra exponent bit helps.',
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
            for an invalid number (NaN). E5M2 reserves its whole top exponent for infinities and invalid results.
            The largest remaining significands are 1 + 6/8 and 1 + 3/4.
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
        'INT8 spaces its codes evenly. The FP8 format E4M3FN spends one bit on the sign, four on an exponent that sets the spacing and three on the fraction within that range. It packs many values near zero at the cost of wider gaps farther out.',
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
        'At MXFP4, move the last weight from 6 to 7. Why does the highlighted 0.5 disappear? Keep the same input and switch to MXFP8.',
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
