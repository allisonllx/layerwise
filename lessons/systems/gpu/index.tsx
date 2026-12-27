import Link from 'next/link';
import { useState } from 'react';
import { Choice, Range } from '../controls';
import type { SystemLesson } from '../types';
import type { Question } from '../../../components/prediction';
import { residence, sectors, roofline } from './model';

function Occupancy() {
  const [threads, setThreads] = useState('256');
  const [registers, setRegisters] = useState(32);
  const [shared, setShared] = useState(4);
  const { warps, blocks, limits, occupancy } = residence(
    Number(threads),
    registers,
    shared,
  );
  return (
    <div className="sys-stack">
      <Choice
        label="Threads per block"
        options={['64', '128', '256', '512']}
        value={threads}
        onChange={setThreads}
      />
      <div>
        <b>One streaming multiprocessor (SM)</b>
        <p className="sys-caption">
          One numbered group is a block. Its {threads} threads need {threads} ÷
          32 = {warps} warp slots. Only whole groups fit.
        </p>
        <div className="gpu-warps" aria-hidden="true">
          {Array.from({ length: 64 }, (_, i) => (
            <span
              key={i}
              data-active={i < blocks * warps}
              data-first={i % warps === 0}
            >
              {i < blocks * warps ? Math.floor(i / warps) + 1 : '·'}
            </span>
          ))}
        </div>
        <div className="sys-caption">
          Each block has {warps} warps of 32 threads. A dot marks an empty slot.
        </div>
      </div>
      <Range
        label="Registers per thread"
        min={16}
        step={8}
        max={128}
        value={registers}
        onChange={setRegisters}
      />
      <Range
        label="Shared memory per block"
        min={2}
        step={2}
        max={64}
        value={shared}
        onChange={setShared}
        unit=" KiB"
      />
      <div className="sys-result">
        <b>
          {blocks} {blocks === 1 ? 'block' : 'blocks'} · {blocks * warps}/64
          warps · {occupancy * 100}% occupancy
        </b>
        <p>
          Block limits ·{' '}
          {limits.map((l) => l.label + ' ' + l.count).join(' · ')} blocks. The
          smallest limit wins.
        </p>
        <div>What stops block {blocks + 1} from fitting?</div>
        <strong>
          {limits
            .filter((l) => l.count === blocks)
            .map((l) => l.label)
            .join(' + ')}
        </strong>
      </div>
      <details>
        <summary>How many blocks fit?</summary>
        <p>
          One block needs {threads} × {registers} ={' '}
          {(Number(threads) * registers).toLocaleString('en-US')} registers.
          Divide each budget by the demand per block. Round down because a block
          must fit together.
        </p>
        {limits.map((l, i) => (
          <div key={l.label}>
            {l.label} ·{' '}
            {
              [
                '16 ÷ 1',
                '64 ÷ ' + warps,
                '65,536 ÷ ' +
                  (Number(threads) * registers).toLocaleString('en-US'),
                '64 KiB ÷ ' + shared + ' KiB',
              ][i]
            }{' '}
            → <b>{l.count}</b>
          </div>
        ))}
        <p>
          The smallest limit wins. {blocks} × {warps} = {blocks * warps} warps
          can be resident. That tells us how many are available to schedule,
          even if some are waiting on memory.
        </p>
      </details>
    </div>
  );
}

function Coalescing() {
  const [stride, setStride] = useState(1);
  const [offset, setOffset] = useState(0);
  const { rows, requested, useful } = sectors(stride, offset);
  const sectorsById = new Map(rows);
  return (
    <div className="sys-stack">
      <Range
        label="Stride between threads"
        min={1}
        max={8}
        value={stride}
        unit={stride === 1 ? ' word' : ' words'}
        onChange={setStride}
      />
      <Range
        label="Starting word"
        min={0}
        max={7}
        value={offset}
        onChange={setOffset}
      />
      <div>
        <b>32 sectors in address order →</b>
        <div className="gpu-sectors" aria-hidden="true">
          {Array.from({ length: 32 }, (_, id) => {
            const words = sectorsById.get(id);
            return (
              <span key={id} data-active={!!words}>
                {Array.from({ length: 8 }, (_, i) => (
                  <i key={i}>{(words?.[i] ?? -1) >= 0 ? '●' : ''}</i>
                ))}
              </span>
            );
          })}
        </div>
        <div className="sys-caption">
          Each box spans eight 4-byte words. A dot marks a read. Tinted boxes
          count even if mostly empty.
        </div>
      </div>
      <div className="sys-result">
        <b>
          {rows.length} sectors × 32 B = {requested} B in sector transactions
        </b>
        <div>
          {useful} B useful · {((100 * useful) / requested).toFixed(1)}% of
          sector bytes
        </div>
      </div>
      <div className="sys-caption">
        Thread 0 reads word {offset}. Thread 31 reads {offset} + 31 × {stride} ={' '}
        {offset + 31 * stride}. That last word falls in sector{' '}
        {Math.floor((offset + 31 * stride) / 8)} (counting from 0).{' '}
        {stride === 1 && offset !== 0 && (
          <>
            Only {offset} of its eight words are requested, but that still adds
            a fifth sector.
          </>
        )}{' '}
        See{' '}
        <Link prefetch={false} href="/compute/execution#mapping">
          how threads map to a matrix
        </Link>
        .
      </div>
    </div>
  );
}

function Roof() {
  const [intensity, setIntensity] = useState(16);
  const [bandwidth, setBandwidth] = useState(2);
  const { bound, peak, ridge, memory } = roofline(intensity, bandwidth);
  const x = (n: number) => 38 + n * 2.25;
  const y = (n: number) => 174 - n * 2;
  return (
    <div className="sys-stack">
      <svg
        viewBox="0 0 348 220"
        aria-label={`Throughput ceiling rises to ${peak} TFLOP/s at ${ridge.toFixed(1)} operations per byte, then levels off.`}
        className="gpu-roof"
      >
        <path d="M38 30V174H326" stroke="var(--muted)" fill="none" />
        <text x="10" y="19">
          Ceiling (TFLOP/s)
        </text>
        <text x="38" y="214">
          Intensity (FLOP per byte)
        </text>
        {[0, 32, 64, 96, 128].map((n) => (
          <text key={n} textAnchor="middle" x={x(n)} y="193">
            {n}
          </text>
        ))}
        {[0, 32, 64].map((n) => (
          <text key={n} textAnchor="end" x="30" y={y(n) + 5}>
            {n}
          </text>
        ))}
        <path
          d={`M38 174 L${x(ridge)} 46 H326`}
          fill="none"
          stroke="var(--teal)"
          strokeWidth="3"
        />
        <path
          d={`M38 ${y(bound)} H${x(intensity)} V174`}
          fill="none"
          stroke="var(--accent)"
          strokeDasharray="4 3"
        />
        <circle
          cx={x(intensity)}
          cy={y(bound)}
          r={6}
          fill="var(--accent)"
          stroke="var(--paper)"
          strokeWidth="2"
        />
        <text x="320" textAnchor="end" y="34">
          Compute peak
        </text>
      </svg>
      <Range
        label="Work per byte"
        min={1}
        max={128}
        value={intensity}
        onChange={setIntensity}
        unit=" FLOP/B"
      />
      <Choice
        label="Memory bandwidth · TB/s"
        value={String(bandwidth)}
        options={['1', '2', '3', '4']}
        onChange={(v) => setBandwidth(Number(v))}
      />
      <div className="sys-result">
        <strong>
          {bound} TFLOP/s ·{' '}
          {memory === peak
            ? 'both limits meet'
            : memory < peak
              ? 'memory ceiling'
              : 'compute ceiling'}
        </strong>
        <div>
          Memory can feed {intensity} × {bandwidth} = {memory} TFLOP/s. Compute
          tops out at {peak}.
        </div>
      </div>
      <div className="sys-caption">
        Hypothetical hardware · one TFLOP/s means a trillion floating-point
        operations per second. The bend occurs at {peak} ÷ {bandwidth} ≈{' '}
        {ridge.toFixed(1)} operations per byte. Above it, saving more bytes
        alone cannot raise this ceiling.
      </div>
    </div>
  );
}

export const transfer: Question = [
  'A kernel performs 10 operations per byte. Memory supplies 2 trillion bytes per second and the chip can do 64 trillion operations per second. Which ceiling binds?',
  ['Memory at 20 trillion', 'Arithmetic at 64 trillion'],
  0,
  'Each of the 2 trillion bytes buys 10 operations. The lower ceiling is 20 trillion operations per second. It’s an upper bound, even with all warp slots full.',
];

const lesson: SystemLesson = {
  chapters: [
    {
      id: 'occupancy',
      label: 'Blocks and warps',
      title: (
        <>
          How much work fits on <em>one processor?</em>
        </>
      ),
      intro: (
        <>
          <p>
            Checking several draft tokens at once can be cheap if the GPU has
            room. To see what “room” means, picture a GPU program called a{' '}
            <b>kernel</b>. It gives thousands of threads small pieces of a
            calculation.
          </p>
          <p>
            CUDA groups threads into blocks. Each block runs on one streaming
            multiprocessor (SM). The SM schedules groups of 32 threads called{' '}
            <b>warps</b>. Each square here holds one warp. Squares with the same
            number belong to the same block.
          </p>
          <p>
            A thread needs private storage called registers. The whole block may
            also need shared memory. Our example SM has 65,536 registers and 64
            KiB of shared memory. Up to 16 blocks and 64 warps can stay here at
            once.
          </p>
        </>
      ),
      tryThis:
        'Keep 256 threads per block. Raise registers from 32 to 64. Can you get the missing blocks back by reducing shared memory?',
      Lab: Occupancy,
      takeaway:
        'The fraction of warp slots in use is called occupancy. Even a fully occupied processor can spend time waiting for data.',
      caption:
        'This example uses a simplified processor with room for 64 warps.',
      explain: 'Why can’t the next block fit?',
      next: 'Follow one warp',
      deeper: (
        <>
          <p>
            Divide each resource budget by its cost per block and round down.
            For 256 threads using 64 registers each, four blocks consume 65,536
            registers. Their 32 warps occupy half the slots.
          </p>
          <p>
            This theoretical limit assumes a large grid of identical blocks.
            Real hardware rounds allocations and partitions resources.
            Restricting registers can spill values into memory and make a kernel
            slower even at higher occupancy.
          </p>
        </>
      ),
    },
    {
      id: 'coalescing',
      label: 'Memory coalescing',
      title: (
        <>
          Why do the <em>addresses</em> matter?
        </>
      ),
      intro: (
        <>
          <p>
            Pick one of those warps. Its 32 threads each need a four-byte number
            from global memory, which all threads can access. That’s 128 bytes
            of useful data.
          </p>
          <p>
            The GPU can combine nearby reads. This is called <b>coalescing</b>.
            In this example it requests whole 32-byte sections called sectors.
            One dot in a box requires the same 32 bytes as eight dots in that
            box.
          </p>
          <p>
            Stride tells us how far apart the reads are. A stride of one visits
            neighbors. A stride of eight reads down a column of an eight-column
            array.
          </p>
        </>
      ),
      tryThis:
        'Move the starting word from 0 to 1. Why does a fifth box light up? Now increase the stride to 8.',
      Lab: Coalescing,
      takeaway:
        'The warp still needs the same 32 numbers. Spreading them out can make the GPU request eight times as many bytes. Whether those extra bytes slow you down depends on how much math you do with them.',
      caption:
        'These are requests from a single warp. Caches may satisfy some of them.',
      explain: 'Do all these bytes travel to the memory chips?',
      next: 'Compare memory and math',
      deeper: (
        <>
          <p>
            Divide each word index by eight and round down to get its sector.
            The count of distinct sectors determines the request size here,
            following CUDA compute capability 6.0 and newer.
          </p>
          <p>
            An SM can find data in its nearby L1 cache. Misses may hit the
            shared L2 cache before reaching off-chip memory. Cache reuse across
            warps means requested bytes can differ from actual device memory
            traffic. A common transpose kernel loads a contiguous tile into
            shared memory, then reads it in a different order.
          </p>
        </>
      ),
    },
    {
      id: 'roofline',
      label: 'Arithmetic intensity',
      title: (
        <>
          Would <em>faster memory</em> help?
        </>
      ),
      intro: (
        <>
          <p>
            Suppose we rearrange those reads so fewer bytes move. We’re doing
            just as much math with less data. We can measure that as
            floating-point operations per byte, or <b>arithmetic intensity</b>.
          </p>
          <p>
            Find the dot on the graph. The sloping line shows how much math the
            GPU could do each second if it ran as fast as memory could feed it.
            The flat line is the most math the GPU can do. Together they form an
            upper bound called the <b>roofline</b>.
          </p>
        </>
      ),
      tryThis:
        'At 16 operations per byte, double bandwidth from 2 to 4 TB/s. Try the same change at 96. Which dot moves up?',
      Lab: Roof,
      takeaway:
        'On the flat part, extra bandwidth leaves the ceiling unchanged. On the slope, even the same GPU could do more work per second if we moved fewer bytes. Attention gives us a way to try that.',
      caption: 'The line is an upper bound for a hypothetical GPU.',
      explain: 'How do I calculate the bend in the line?',
      deeper: (
        <>
          <p>
            For F operations and B bytes, even with perfect overlap, time is at
            least the larger of F ÷ peak rate and B ÷ bandwidth. Divide F by
            that time to get the lower of the two throughput ceilings. The bend
            occurs at peak rate ÷ bandwidth.
          </p>
          <p>
            This is a bound. Dependencies, cache behavior, precision,
            instruction mix and occupancy affect achieved throughput. A profiler
            can measure traffic and work at different memory levels.
          </p>
        </>
      ),
    },
  ],
  sources: [
    [
      'NVIDIA · CUDA Best Practices, §§10.2.1 and 11.1',
      'https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html',
    ],
    [
      'NVIDIA · Nsight Compute profiling guide, roofline charts',
      'https://docs.nvidia.com/nsight-compute/ProfilingGuide/index.html',
    ],
  ],
};
export default lesson;
