/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import type { Question } from '../../../components/prediction';
import { Choice, Lab, Range, Result, lesson } from '../../modern/ui';
import { banks, transpose, type Pattern } from './model';

export const transfer: Question = [
  'A shared table has 34 words per row. Lanes 0 and 16 read the first word in rows 0 and 16. Can one bank broadcast both reads?',
  [
    'Yes, both use bank 0',
    'No, they need two different words',
    'They use different banks',
  ],
  1,
  'The word numbers are 0 and 16 × 34 = 544. Both divide evenly by 32, so bank 0 must serve both. A broadcast works only when the word itself is the same.',
];

function Tile({
  slots,
  lane,
  label,
  sectors,
}: {
  slots: number[];
  lane: number;
  label: string;
  sectors: number;
}) {
  const groups = [...new Set(slots.map((n) => Math.floor(n / 8)))];
  return (
    <div className="cl-tile">
      <b>{label}</b>
      <svg viewBox="0 0 68 68">
        <title>
          {'Warp visits a ' +
            (slots[1] - slots[0] === 1 ? 'row' : 'column') +
            ' of 32 values'}
        </title>
        {[0, 1, 2, 3].map((i) => (
          <rect
            key={i}
            x={2 + 32 * (i % 2)}
            y={2 + 32 * Math.floor(i / 2)}
            width={32}
            height={32}
            fill={
              Math.floor(slots[0] / 2048) * 2 +
                Math.floor((slots[0] % 64) / 32) ===
              i
                ? 'var(--mint)'
                : 'var(--wash)'
            }
            stroke="var(--paper)"
            strokeWidth="1"
          />
        ))}
        {slots.map((slot) => (
          <rect
            key={slot}
            x={2 + (slot % 64)}
            y={2 + Math.floor(slot / 64)}
            width={1}
            height={1}
            fill="var(--teal)"
          />
        ))}
        <circle
          r={2}
          cx={2.5 + (slots[lane] % 64)}
          cy={2.5 + Math.floor(slots[lane] / 64)}
          fill="var(--accent)"
          stroke="var(--paper)"
          strokeWidth={0.55}
        />
      </svg>
      <span>{sectors} sectors</span>
      <div className="cl-sectors" aria-hidden>
        {groups.map((g) => (
          <i key={g} data-active={g === Math.floor(slots[lane] / 8)} />
        ))}
      </div>
    </div>
  );
}

function Mapping() {
  const [mapping, setMapping] = useState('Read rows');
  const [block, setBlock] = useState(0);
  const [warp, setWarp] = useState(0);
  const [lane, setLane] = useState(1);
  const { bx, by, lanes, reads, writes } = transpose(
    block,
    warp,
    mapping === 'Read rows',
  );
  const l = lanes[lane];
  return (
    <Lab>
      <Choice
        label="Neighbouring threads"
        options={['Read rows', 'Write rows']}
        value={mapping}
        onChange={setMapping}
      />
      <Choice
        label="Block · input square"
        options={['0', '1', '2', '3']}
        value={String(block)}
        onChange={(n) => setBlock(Number(n))}
      />
      <div className="cl-controls">
        <Range label="Warp" min={0} max={31} value={warp} onChange={setWarp} />
        <Range label="Lane" min={0} max={31} value={lane} onChange={setLane} />
      </div>
      <div className="cl-display">
        <div className="cl-label">
          <b>
            Block (x, y) = ({bx}, {by})
          </b>
          <span>
            Thread (x, y) = ({lane}, {warp})
          </span>
        </div>
        <p className="sys-caption">
          Thread x counts across and y counts down. We index a table by [row,
          column]. Here the lane sets the input{' '}
          {mapping === 'Read rows' ? 'column' : 'row'} within the square.
        </p>
        <div className="cl-panels">
          <Tile
            label="Read input"
            sectors={reads}
            slots={lanes.map((a) => a.read)}
            lane={lane}
          />
          <span aria-hidden>→</span>
          <Tile
            label="Write output"
            sectors={writes}
            slots={lanes.map((a) => a.write)}
            lane={lane}
          />
        </div>
        <div className="cl-label">
          <span>Line · warp</span>
          <span>Dot · chosen lane</span>
        </div>
      </div>
      <p className="sys-caption">
        Lanes 0–3 read slots{' '}
        {lanes
          .slice(0, 4)
          .map((v) => v.read)
          .join(', ')}{' '}
        and write slots{' '}
        {lanes
          .slice(0, 4)
          .map((v) => v.write)
          .join(', ')}
        . A sector is a 32-byte chunk of GPU memory. It holds 32 ÷ 4 = 8 values.
      </p>
      <Result>
        <strong>
          Input [{l.row}, {l.col}] → output [{l.col}, {l.row}]
        </strong>
        <br />
        Lane {lane} reads slot {l.row} × 64 + {l.col} = {l.read} and writes slot{' '}
        {l.write}. {reads < writes ? 'Reads' : 'Writes'} fill 32 ÷ 8 = 4
        sectors. {reads < writes ? 'Writes' : 'Reads'} jump 64 slots each,
        touching 32 sectors.
      </Result>
    </Lab>
  );
}

function Banks() {
  const [pad, setPad] = useState(0);
  const [pattern, setPattern] = useState<Pattern>('Column');
  const [lane, setLane] = useState(1);
  const b = banks(pad, pattern);
  const selected = b.lanes[lane];
  return (
    <Lab>
      <Choice
        label="Shared memory read"
        options={['Column', 'Row', 'Broadcast']}
        value={pattern}
        onChange={setPattern}
      />
      <Choice
        label={'Padding per row · ' + pad + (pad === 1 ? ' float' : ' floats')}
        options={['0', '1', '2', '3', '4']}
        value={String(pad)}
        onChange={(n) => setPad(Number(n))}
      />
      <Range label="Lane" min={0} max={31} value={lane} onChange={setLane} />
      <div className="cl-display">
        <div className="cl-label">
          <b>32 lanes</b>
          <span>Lane {lane}</span>
        </div>
        <svg className="cl-fan" viewBox="0 0 320 106">
          <title>
            {'Lanes read from ' +
              b.used +
              ' banks. Lane ' +
              lane +
              ' uses bank ' +
              selected.bank}
          </title>
          {b.lanes.map((l, i) => (
            <path
              key={i}
              d={`M${i * 10 + 5} 7 C${i * 10 + 5} 54 ${l.bank * 10 + 5} 52 ${l.bank * 10 + 5} 99`}
              fill="none"
              stroke="var(--teal)"
              strokeWidth="1.25"
              opacity=".55"
            />
          ))}
          <path
            d={`M${lane * 10 + 5} 7 C${lane * 10 + 5} 54 ${selected.bank * 10 + 5} 52 ${selected.bank * 10 + 5} 99`}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="3"
          />
          {b.counts.map((n, i) => (
            <g key={i}>
              <circle
                cx={i * 10 + 5}
                cy={6}
                r={4}
                fill={i === lane ? 'var(--accent)' : 'var(--teal)'}
              />
              <rect
                x={i * 10 + 1}
                y={94}
                width={8}
                height={12}
                fill={
                  i === selected.bank
                    ? 'var(--accent)'
                    : n
                      ? 'var(--teal)'
                      : 'var(--wash)'
                }
              />
            </g>
          ))}
        </svg>
        <div className="cl-label">
          <b>{b.used} of 32 banks used</b>
          <span>Bank {selected.bank}</span>
        </div>
        <div className="cl-label">
          <span>
            Row {selected.row} × {32 + pad} words per row + column{' '}
            {selected.col} = word {selected.word}. Divide by 32 and keep the
            remainder → bank {selected.bank}.
          </span>
        </div>
      </div>
      <div className="cl-route">
        <span>Other lanes using bank {selected.bank}</span>
        <b>
          {b.lanes
            .map((v, i) => (v.bank === selected.bank && i !== lane ? i : null))
            .filter((i) => i !== null)
            .join(', ') || 'None'}
        </b>
      </div>
      <Result>
        <strong>
          {b.degree === 1 ? 'No conflict' : b.degree + '-way conflict'} ·{' '}
          {b.bytes.toLocaleString('en-US')} bytes per tile.
        </strong>{' '}
        {pattern === 'Broadcast'
          ? 'Every lane requests word 0. One bank can send it to all lanes together.'
          : b.degree === 1
            ? 'Each lane reads from its own bank.'
            : 'Each busy bank must supply ' + b.degree + ' different words.'}
        {pad > 0 && (
          <>
            {' '}
            Padding costs 32 rows × {pad} × 4 = {128 * pad} extra bytes.
          </>
        )}
      </Result>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'mapping',
      label: 'Thread mapping',
      title: (
        <>
          Who copies <em>each value?</em>
        </>
      ),
      intro: (
        <>
          Let’s copy a 64 × 64 table, swapping rows and columns. A graphics
          processing unit (GPU) can run many copies of a function called a
          kernel. Each worker, or thread, copies one value. Four teams called
          blocks each take a 32 × 32 square. On an NVIDIA GPU, a group of 32
          threads is a warp. A lane is one thread’s position in it.
        </>
      ),
      tryThis:
        'Find lane 1. It reads one slot after lane 0. Will the two lanes also write side by side? Switch to Write rows and compare the marks below each table.',
      Lab: Mapping,
      caption:
        'Each table starts on a sector boundary and stores rows end to end. One mark counts one sector touched by the warp, before any reuse from the cache.',
      takeaway:
        'Each aligned group of eight floats fits in one sector. Combining nearby accesses like this is called coalescing. Here one side always scatters. What if the threads could exchange values before writing?',
      explain: 'How does the GPU run a block?',
      deeper: (
        <>
          <p>
            A streaming multiprocessor (SM) hosts an entire block and schedules
            its warps. Here each block uses 32 × 32 threads, one warp per row of
            threads. In the Read rows version, a thread can hold its value in a
            private register between the load and store.
          </p>
          <pre className="cl-code">{`int c = blockIdx.x * 32 + threadIdx.x;
int r = blockIdx.y * 32 + threadIdx.y;
float v = input[r * 64 + c];
output[c * 64 + r] = v;`}</pre>
          <p>
            Choosing Write rows swaps how the thread indices contribute to r and
            c. The block stays in the same input square. Caches such as the SM’s
            L1 and the GPU’s shared L2 can serve later reads, so sector counts
            alone cannot predict off-chip traffic. Explore{' '}
            <a href="/systems/gpu#coalescing">
              coalescing and SM resource limits
            </a>{' '}
            in GPU execution.
          </p>
        </>
      ),
    },
    {
      id: 'banks',
      label: 'Bank conflicts',
      title: (
        <>
          Why add <em>an empty column?</em>
        </>
      ),
      intro: (
        <>
          Give the block a temporary 32 × 32 table, or tile, in shared memory.
          Threads load rows together, wait, then read columns from this tile so
          they can write rows together. Both trips to GPU memory now use four
          sectors per warp. Inside the tile, each four-byte value is a word.
          Words go to banks 0 through 31, then back to 0. Different banks can
          work in parallel. Different words in one bank must take turns. A bank
          can broadcast to several lanes if they ask for the very same word.
        </>
      ),
      tryThis:
        'Watch lane 1 read word 32. Add one unused word per row. Which bank gets word 33? Compare with Broadcast, where every lane asks for word 0.',
      Lab: Banks,
      caption:
        'One warp reading 32-bit words from shared memory. Consecutive words cycle through banks 0–31. Conflict degree counts distinct words in the busiest bank.',
      takeaway:
        'Padding changes the distance between rows. One extra float breaks the conflict here, but costs shared space in every block. Matrix multiplication uses tiles too, with a new goal of reusing each value many times.',
      explain: 'How do the two sides stay coalesced?',
      deeper: (
        <>
          <p>
            Here’s the whole exchange inside one block. Each thread writes one
            value to shared memory. The barrier makes all those writes visible
            before any thread reads the transposed tile.
          </p>
          <pre className="cl-code">{`__shared__ float tile[32][33];
int i = threadIdx.x, j = threadIdx.y;
int x0 = blockIdx.x * 32;
int y0 = blockIdx.y * 32;
tile[j][i] = input[(y0+j)*64 + x0+i];
__syncthreads();
output[(x0+j)*64 + y0+i] = tile[i][j];`}</pre>
          <p>
            For a fixed j, neighbouring lanes vary i by one. Both global
            addresses advance by one. The shared read advances by 33 words,
            moving one bank over because the bank number is the word index
            modulo 32. Row and Broadcast are comparison reads only.
          </p>
        </>
      ),
    },
  ],
  <p>
    This example assumes support for 1,024 threads per block. NVIDIA’s transpose
    example gives each thread several elements, using fewer threads for the same
    tile. A kernel’s resource use and the target device determine which block
    sizes are practical.
  </p>,
  [
    [
      'NVIDIA · CUDA programming model',
      'https://docs.nvidia.com/cuda/cuda-programming-guide/01-introduction/programming-model.html',
    ],
    [
      'NVIDIA · CUDA Best Practices Guide',
      'https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html',
    ],
    [
      'NVIDIA · Efficient matrix transpose in CUDA',
      'https://developer.nvidia.com/blog/efficient-matrix-transpose-cuda-cc/',
    ],
  ],
);
