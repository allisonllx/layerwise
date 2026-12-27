import { Equation } from '../../../components/equation';
/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import type { Question } from '../../../components/prediction';
import { Lab, Choice, Bars, Result, fmt, lesson } from '../../modern/ui';
import { resources, shapes, compare } from './model';

export const transfer: Question = [
  'Two tiles fit. A needs 10 µs of arithmetic and 6 µs of traffic. B needs 7 µs of arithmetic and 12 µs of traffic. If bandwidth doubles, which would you time first?',
  ['A', 'B', 'They tie'],
  1,
  'Only traffic times halve. A still needs at least 10 µs. B now needs the larger of 7 and 6 µs, so try B first. Measure both to find the actual winner.',
];

function Budget() {
  const [side, setSide] = useState('64'),
    [depth, setDepth] = useState('128'),
    [copies, setCopies] = useState('1');
  const r = resources({ h: +side, w: +side, depth: +depth }, +copies);
  const memoryLimit = Math.floor(64 / r.shared);
  return (
    <Lab>
      <Choice
        label="Square output tile · side"
        options={['32', '64', '128']}
        value={side}
        onChange={setSide}
      />
      <Choice
        label="Terms per load · K step"
        options={['16', '32', '64', '128']}
        value={depth}
        onChange={setDepth}
      />
      <Choice
        label="Input buffers"
        options={['1', '2']}
        value={copies}
        onChange={setCopies}
      />
      <p className="sys-caption">
        Our example SM has room for 16 blocks, 64 warps, 65,536 registers and 64
        KiB of shared memory. Each block uses 128 threads in four warps. Each
        thread needs {r.registers - 24} registers for sums and 24 for other
        work.
      </p>
      <p>
        Each block needs {r.shared} KiB of the 64 KiB available. 64 ÷ {r.shared}{' '}
        leaves room for {memoryLimit} whole{' '}
        {memoryLimit === 1 ? 'block' : 'blocks'}.
        {memoryLimit > 0 && ' Can the other resources support that many?'}
      </p>
      <Bars
        names={r.limits.map((x) => x.label)}
        values={r.limits.map((x) => x.count)}
        active={r.limits.flatMap((x, i) => (x.count === r.blocks ? [i] : []))}
      />
      <details className="sys-investigate">
        <summary>Trace one block’s budget</summary>
        <p>
          A and B each need {side} × {depth} input values per buffer. Each value
          uses two bytes. Divide by 1,024 for KiB.
        </p>
        <Equation>{String.raw`\frac{2\cdot${side}\cdot${depth}\cdot${copies}\cdot2}{1024}=${r.shared}`}</Equation>
        <p>
          Distribute {+side * +side} sums across 128 threads. A block uses 128 ×{' '}
          {r.registers} = {128 * r.registers} registers. Divide 65,536 by{' '}
          {128 * r.registers} and round down to get the register limit of{' '}
          {Math.floor(65536 / (128 * r.registers))} blocks.
        </p>
      </details>
      <Result>
        {r.blocks ? (
          <>
            <strong>
              {r.blocks} resident {r.blocks === 1 ? 'block' : 'blocks'}
            </strong>{' '}
            per SM · {fmt(r.occupancy * 100)}% warp occupancy
            <br />
            {r.blocks} × 4 warps fill {r.blocks * 4} of 64 slots. The tightest
            limit is{' '}
            {r.limits
              .filter((x) => x.count === r.blocks)
              .map((x) => x.label.toLowerCase())
              .join(' and ')}
            .
          </>
        ) : (
          <>
            No block fits. The block needs {r.shared - 64} KiB more than the SM
            has. Try loading fewer terms at a time.
          </>
        )}
      </Result>
    </Lab>
  );
}

function Search() {
  const [name, pick] = useState<keyof typeof shapes>('Square'),
    [depth, step] = useState('32'),
    [profile, machine] = useState('64 / 1'),
    [chosen, inspect] = useState(4);
  const shape = shapes[name];
  const [peak, bw] = profile.split(' / ').map(Number);
  const all = compare(shape, +depth, 2, peak, bw);
  const best = Math.min(...all.map((r) => r.time ?? Infinity));
  const winners = all.filter((r) => r.time === best);
  const [first] = winners;
  const r = all[chosen];
  return (
    <Lab>
      <Choice
        label="Output shape"
        options={['Square', 'Narrow', 'Uneven']}
        value={name}
        onChange={pick}
      />
      <p>
        <span className="mm-shape">
          A [{shape.m} × {shape.k}]
        </span>{' '}
        @{' '}
        <span className="mm-shape">
          B [{shape.k} × {shape.n}]
        </span>{' '}
        →{' '}
        <span className="mm-shape">
          C [{shape.m} × {shape.n}]
        </span>
      </p>
      <Choice
        label="K step · two buffers"
        options={['16', '32', '64', '128']}
        value={depth}
        onChange={step}
      />
      <Choice
        label="Millions per microsecond · operations / bytes"
        options={['64 / 1', '64 / 4', '128 / 1']}
        value={profile}
        onChange={machine}
      />
      <div>
        <p className="sys-caption">
          Pick a tile · ideal µs per product · ★ lowest bound
        </p>
        <div className="mm-search">
          {all.map((v, i) => (
            <button
              key={i}
              data-best={v.time === best}
              onClick={() => inspect(i)}
              aria-pressed={i === chosen}
            >
              {v.h} × {v.w}
              <b>
                {v.time === best ? '★ ' : ''}
                {v.time === null ? 'No fit' : v.time.toFixed(2)}
              </b>
            </button>
          ))}
        </div>
        <p className="sys-caption">
          <b>Best estimate · {best.toFixed(2)} µs</b>
          {winners.length === 1
            ? ' for ' + first.h + ' × ' + first.w + '.'
            : ' · ' + winners.length + ' tiles tie.'}
        </p>
      </div>
      <Result>
        <b>
          Your selection · {r.h} × {r.w}
        </b>{' '}
        · {r.shared} KiB/block · {r.registers} registers/thread
        <br />
        {r.time === null ? (
          'Over the shared memory limit. Two buffers need ' +
          r.shared +
          ' KiB, but only 64 KiB are available.'
        ) : (
          <>
            {r.blocks} {r.blocks === 1 ? 'block' : 'blocks'}/SM ·{' '}
            {fmt(100 * r.occupancy)}% occupancy
            <br />
            {fmt(r.bytes / 1e6)} MB · {fmt(r.issued / 1e9)} GFLOP ·{' '}
            {fmt((100 * r.useful) / r.issued)}% useful work
            <br />
            <strong>{r.time.toFixed(2)} µs</strong> ·{' '}
            {r.math === r.memory
              ? 'balanced'
              : r.math > r.memory
                ? 'compute'
                : 'memory'}{' '}
            limit
            <br />
            {r.math > r.memory
              ? 'Moving fewer bytes alone won’t help while arithmetic takes longer.'
              : r.math < r.memory
                ? 'Doing fewer calculations alone won’t help while moving data takes longer.'
                : 'Both stages take the same time. Speed up both to lower the estimate.'}
          </>
        )}
      </Result>
      {r.time !== null && (
        <>
          <Bars names={['Math µs', 'Traffic µs']} values={[r.math, r.memory]} />
          <details className="sys-investigate">
            <summary>Why {r.time.toFixed(2)} microseconds?</summary>
            <p>
              There are {r.rows} × {r.cols} output blocks. Each runs {r.rounds}{' '}
              full K steps of {depth}, including any padding. Count every
              multiply and add.
            </p>
            <p>
              {r.issued.toLocaleString('en-US')} operations ÷ {peak} million per
              µs ≈ {fmt(r.math)} µs.
            </p>
            <p>
              Each of {r.cols} block columns reads all of A. Each of {r.rows}{' '}
              block rows reads all of B. The {r.reads.toLocaleString('en-US')}{' '}
              reads take two bytes each. Add one four-byte write for each of the{' '}
              {(shape.m * shape.n).toLocaleString('en-US')} outputs.
            </p>
            <p>
              {r.bytes.toLocaleString('en-US')} bytes ÷ {bw} million per µs ≈{' '}
              {fmt(r.memory)} µs.
            </p>
            <p>
              The longer bar sets this ideal bound. Occupancy only screens out
              impossible tiles here. The estimate does not predict the actual
              speed of a kernel with few active warps.
            </p>
          </details>
        </>
      )}
    </Lab>
  );
}
export default lesson(
  [
    {
      id: 'resources',
      label: 'Resource limits',
      title: (
        <>
          Will a bigger tile <em>even fit?</em>
        </>
      ),
      intro: (
        <>
          A block of threads computes one{' '}
          <a href="/compute/gemm#tiles">matrix tile</a>. It loads a few terms of
          each sum at a time, called a K step. Each thread holds sums in private
          storage called registers. The block keeps its inputs in shared memory.
          Both have to fit on one part of the GPU, a streaming multiprocessor
          (SM).
        </>
      ),
      tryThis:
        'Pick side 128. Can you fit a second buffer to load the next inputs? Try it, then halve the K step. Which resource sets the limit?',
      Lab: Budget,
      caption:
        'One KiB is 1,024 bytes. Each block has four groups of 32 threads called warps. The shortest bar limits how many whole blocks can stay on this example SM at once.',
      takeaway:
        'A tile that fits leaves a second question. Is the arithmetic or the traffic more expensive? Compare feasible tiles on the same workload before choosing.',
      explain: 'How are these budgets calculated?',
      deeper: (
        <p>
          Each block uses 128 threads (four warps). We allow 16 blocks, 64
          warps, 65,536 registers and 64 KiB shared memory per SM, as in{' '}
          <a href="/systems/gpu#occupancy">GPU execution</a>. Divide each
          capacity by one block’s requirement and round down. A tile H × W takes
          HW float32 accumulators spread evenly over the threads, plus an
          assumed 24 registers per thread. Each buffer holds (H + W) × K step
          two-byte inputs. Real allocation granularity, compiler choices and
          spills can change every estimate. High occupancy alone doesn’t
          guarantee speed.
        </p>
      ),
    },
    {
      id: 'lab',
      label: 'Tile search',
      title: (
        <>
          Which kernel would you <em>measure first?</em>
        </>
      ),
      intro:
        'Try nine tile shapes on one matrix product. The first rate says how fast the GPU does arithmetic, including extra work at the edges. The second says how fast it moves bytes. Even with perfect overlap, a kernel must wait for the slower job. We measure time in microseconds (µs), millionths of a second.',
      tryThis:
        'Select 128 × 128 on Square. Switch from 64 / 1 to 64 / 4. Only bandwidth changes. Which bar shrinks? Now try Narrow. Do all the same tiles still tie?',
      Lab: Search,
      caption:
        'Estimates for fictional hardware. Each block has 128 threads and two buffers. A million operations per µs equals one trillion per second (1 TFLOP/s). A million bytes per µs equals 1 TB/s. Stars use unrounded values.',
      takeaway:
        'When arithmetic dominates, saving more bytes can leave the bound unchanged. A real autotuner times the candidates. Even a tile with a worse bound can win if it keeps more warps busy or reuses cache lines better.',
      explain: 'Reproduce one estimate and read its limits',
      deeper: (
        <>
          <p>
            On Square at K step 32, a 128 × 128 tile makes eight block rows and
            eight columns. Each input element is requested eight times. Two
            input matrices at two bytes each plus one four-byte output give 36 ×
            1024² bytes. At 1 TB/s that takes 37.75 µs. The 2 × 1024³ operations
            at 64 TFLOP/s take 33.55 µs. The model takes the larger number.
          </p>
          <p>
            For other shapes round each dimension up to its tile multiple for
            arithmetic only. Count valid input loads per block and one output
            store per valid entry. Assume all counted bytes reach device memory
            with no transaction waste or cross-block caching. Real caches can
            beat that traffic estimate. We omit launch costs, device size, wave
            scheduling, synchronization and pipeline stalls. Occupancy screens
            for fit, it does not scale the peak.
          </p>
        </>
      ),
    },
  ],
  <p>
    Triton’s{' '}
    <code>
      @triton.autotune(configs=choices, key=[&apos;M&apos;, &apos;N&apos;,
      &apos;K&apos;])
    </code>{' '}
    can time a list of kernel configurations for each new combination of
    dimensions. Include other relevant keys such as layout if it changes the
    best configuration. Check numerical results before trusting the fastest one.
    For the underlying model, revisit{' '}
    <a href="/systems/gpu#roofline">arithmetic intensity</a>.
  </p>,
  [
    [
      'Triton · Autotune',
      'https://triton-lang.org/main/python-api/generated/triton.autotune.html',
    ],
    [
      'Triton · Tiled matrix multiplication',
      'https://triton-lang.org/main/getting-started/tutorials/03-matrix-multiplication.html',
    ],
    [
      'NVIDIA · CUDA best practices',
      'https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html',
    ],
  ],
);
