import { useState } from 'react';
import { Lab, Range, Choice, Result, lesson } from '../../modern/ui';
import { tileWork, dotTrace } from './model';

function Tile({ width, height }: { width: number; height: number }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64">
      <rect width="64" height="64" fill="var(--pale)" />
      <rect width={4 * width} height={4 * height} fill="var(--teal)" />
      {Array.from({ length: 15 }, (_, i) => (
        <path
          key={i}
          d={'M0 ' + 4 * (i + 1) + 'h64 M' + 4 * (i + 1) + ' 0v64'}
          stroke="var(--paper)"
          strokeWidth=".45"
        />
      ))}
    </svg>
  );
}
function Fragments() {
  const [k, set] = useState(17);
  const { widths, useful, total, padding } = tileWork(k);
  return (
    <Lab>
      <Range
        label="Terms per dot product · K"
        min={1}
        max={48}
        value={k}
        onChange={set}
      />
      <p className="sys-caption">
        A (16 × {k}) × B ({k} × 16) → C (16 × 16)
      </p>
      <div className="precision-tiles">
        {widths.map((width, i) => (
          <div key={i}>
            <Tile width={width} height={16} /> ×{' '}
            <Tile width={16} height={width} />
            <span>
              Step {i + 1}
              <br />
              {width} of 16 terms
            </span>
          </div>
        ))}
      </div>
      <div>
        <p className="sys-caption">Multiply-adds across 256 outputs</p>
        <div aria-hidden="true" className="precision-band">
          <i style={{ width: (100 * useful) / total + '%' }} />
        </div>
        <p className="sys-caption">
          {useful} useful · {padding} on zeros
        </p>
      </div>
      <Result>
        {widths.length} warp {widths.length === 1 ? 'operation' : 'operations'}{' '}
        · {((100 * useful) / total).toFixed(1)}% useful work
      </Result>
    </Lab>
  );
}

function Accumulation() {
  const [large, set] = useState(2048),
    [order, reorder] = useState('Large first'),
    [step, seek] = useState(16);
  const trace = dotTrace(large, order === 'Large last');
  const current = trace[step - 1];
  const previous = trace[step - 2];
  return (
    <Lab>
      <Choice
        label="Order of additions"
        options={['Large first', 'Large last']}
        value={order}
        onChange={reorder}
      />
      <Range
        label="Large input"
        min={2046}
        max={2052}
        value={large}
        onChange={set}
      />
      <div>
        <p className="sys-caption">16 products · select a running sum</p>
        <div className="precision-steps">
          {trace.map(({ term }, i) => (
            <button
              key={i}
              aria-label={'Step ' + (i + 1) + ', add ' + term}
              aria-pressed={step === i + 1}
              onClick={() => seek(i + 1)}
            >
              {term}
            </button>
          ))}
        </div>
      </div>
      <Range label="Step" min={1} max={16} value={step} onChange={seek} />
      <div className="precision-sums">
        <span>Exact</span>
        <span>
          {previous?.exact ?? 0} + {current.term} = {current.exact}
        </span>
        <span>FP16 sum</span>
        <span>
          {previous?.narrow ?? 0} + {current.stored} → {current.narrow}
        </span>
        <span>FP32 sum</span>
        <span>
          {previous?.wide ?? 0} + {current.stored} → {current.wide}
        </span>
      </div>
      <Result>
        At step {step}, the FP16 sum is off by{' '}
        {Math.abs(current.exact - current.narrow)} and the FP32 sum by{' '}
        {Math.abs(current.exact - current.wide)}.
      </Result>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'fragments',
      label: 'Warp fragments',
      title: (
        <>
          What does one extra <em>term cost?</em>
        </>
      ),
      intro:
        'Suppose a matrix multiply needs 16 rows and 16 columns of answers. Each answer is a dot product with K terms. On an NVIDIA GPU, 32 threads called a warp can use tensor cores to update all 256 answers together. The operation we’ll use takes exactly 16 terms at a time.',
      tryThis:
        'Move K from 16 to 17, then to 32. Which change adds another step?',
      Lab: Fragments,
      caption:
        'One tile pair per step. Teal marks real inputs. We fill unused positions with zeros and add each product tile into the same output.',
      takeaway:
        'At K = 17, filling a second tile for one term almost halves the useful fraction of the work. Each output also needs somewhere to keep its running sum. How precise should that sum be?',
      explain: 'What does a warp actually issue?',
      deeper: (
        <>
          <p>
            CUDA’s warp matrix multiply-accumulate interface (WMMA) divides each
            tile into fragments held across the warp. All lanes must participate
            in the same operation. Which thread holds a particular element
            depends on the architecture.
          </p>
          <p>
            With half-precision input fragments a and b and a float accumulator
            c initially set to zero, each step calls{' '}
            <code>wmma::mma_sync(c, a, b, c)</code>. That computes c ← a × b +
            c. A call can compile to several instructions.
          </p>
          <p>
            We count 16³ multiply-adds per call. A real kernel can handle the
            leftover terms with a different tile shape or a separate path. This
            fraction measures arithmetic work only.
          </p>
        </>
      ),
      next: 'Follow one sum',
    },
    {
      id: 'accumulation',
      label: 'Mixed precision',
      title: (
        <>
          When does adding one <em>change nothing?</em>
        </>
      ),
      intro:
        'Take one output at K = 16. Multiply a row containing 2048 and fifteen ones by a column of ones. We’ll store the inputs as 16-bit floats (FP16), then round the running sum after every addition. A wider 32-bit float (FP32) gives the accumulator more room for small changes.',
      tryThis:
        'Inspect step 2. Then compare step 16 with the large number first and last. What changes if you start with 2049?',
      Lab: Accumulation,
      caption:
        'A serial rounding experiment. Each arrow rounds to the nearest representable sum, breaking ties toward the even last bit. Actual tensor cores may group additions differently.',
      takeaway:
        'Around 2048 the next larger FP16 value is 2050. Adding one repeatedly can leave the sum stuck at 2048. A wider accumulator helps, but if 2049 already became 2048 on input, that lost unit stays lost.',
      explain: 'Why does the spacing change?',
      deeper: (
        <>
          <p>
            FP16 keeps ten fraction bits after the leading 1 in a normal binary
            number. Between 2¹¹ and 2¹², neighboring values differ by 2¹¹ × 2⁻¹⁰
            = 2. FP32 has 23 fraction bits and represents every integer in this
            example exactly.
          </p>
          <p>
            Adding the fifteen ones first yields 2048 + 15 = 2063. With FP16
            accumulation that rounds once to 2064. The products here are exact
            after input conversion because we multiply by one. Hardware-specific
            partial sums, product precision and final storage can introduce
            other errors.
          </p>
        </>
      ),
    },
  ],
  <p>
    Large matrix multiplies can use smaller operands to move fewer bytes and use
    specialized hardware. Mixed precision lets the kernel keep a wider running
    sum. Next, try squeezing each weight into just four bits and measuring what
    survives.
  </p>,
  [
    [
      'CUDA Programming Guide · warp matrix functions',
      'https://docs.nvidia.com/cuda/archive/12.6.0/cuda-c-programming-guide/index.html#warp-matrix-functions',
    ],
    [
      'PTX ISA · matrix multiply-accumulate precision',
      'https://docs.nvidia.com/cuda/parallel-thread-execution/index.html',
    ],
    ['Micikevicius et al. · Mixed Precision Training', '1710.03740'],
  ],
);
