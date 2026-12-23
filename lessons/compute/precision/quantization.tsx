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
        'Floating spacing can preserve tiny values beside a large outlier. On a narrow range, INT8 can give smaller errors. Finding the largest magnitude combines many numbers into one. Next we’ll use that same parallel pattern to add counts.',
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
    ['ONNX · float8 formats', 'https://onnx.ai/onnx/technical/float8.html'],
    ['Micikevicius et al. · FP8 Formats for Deep Learning', '2209.05433'],
  ],
);
