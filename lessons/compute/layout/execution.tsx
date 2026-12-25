/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import { Choice, Lab, Range, Result, lesson } from '../../modern/ui';
import { banks, transpose, type Pattern } from './model';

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
  const [block, setBlock] = useState(1);
  const [warp, setWarp] = useState(9);
  const [lane, setLane] = useState(22);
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
      <div className="cl-controls">
        <Range
          label="Block"
          min={0}
          max={3}
          value={block}
          onChange={setBlock}
        />
        <Range label="Warp" min={0} max={31} value={warp} onChange={setWarp} />
        <Range label="Lane" min={0} max={31} value={lane} onChange={setLane} />
      </div>
      <div className="cl-display">
        <div className="cl-label">
          <b>
            Block ({bx}, {by})
          </b>
          <span>
            Thread ({lane}, {warp})
          </span>
        </div>
        <div className="cl-panels">
          <Tile
            label="Read x"
            sectors={reads}
            slots={lanes.map((a) => a.read)}
            lane={lane}
          />
          <span aria-hidden>→</span>
          <Tile
            label="Write y"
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
        Slot = row × 64 + column. The highlighted thread reads {l.row} × 64 +{' '}
        {l.col} and writes {l.col} × 64 + {l.row}. Each group of eight
        consecutive floats starting at a multiple of eight shares one 32-byte
        sector.
      </p>
      <Result>
        <strong>
          x[{l.row}, {l.col}] → y[{l.col}, {l.row}]
        </strong>
        <br />
        Lane {lane} reads slot {l.read} and writes slot {l.write}. The warp
        touches {reads + writes} sectors across both instructions.{' '}
        {reads < writes ? 'Writes' : 'Reads'} are 64 floats apart.
      </Result>
    </Lab>
  );
}

function Banks() {
  const [pad, setPad] = useState(0);
  const [pattern, setPattern] = useState<Pattern>('Column');
  const [lane, setLane] = useState(5);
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
      <Range
        label="Padding per row"
        min={0}
        max={4}
        value={pad}
        onChange={setPad}
        unit=" floats"
      />
      <Range label="Lane" min={0} max={31} value={lane} onChange={setLane} />
      <div className="cl-display">
        <div className="cl-label">
          <b>32 lanes</b>
          <span>Lane {lane}</span>
        </div>
        <svg
          className="cl-fan"

          viewBox="0 0 320 106"
        >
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
            Row {selected.row} × pitch {32 + pad} + column {selected.col} = word{' '}
            {selected.word}. Divide by 32 and keep the remainder → bank{' '}
            {selected.bank}.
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
          Let’s transpose a 64 × 64 table into fresh storage. Each thread runs
          the same GPU function, or kernel, copying one value. Four blocks
          divide the matrix into squares. Inside each block, groups of 32
          threads called warps move data together. A lane is one thread’s
          position in a warp.
        </>
      ),
      tryThis:
        'Follow the dot from input to output. Switch from reading rows to writing rows. Count the 32-byte chunks of global memory (sectors) touched on each side.',
      Lab: Mapping,
      caption:
        'Two aligned, row-major float32 buffers. Each mark below a matrix is one distinct sector per warp instruction, before cache effects.',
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
float v = x[r * 64 + c];
y[c * 64 + r] = v;`}</pre>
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
          Each block stages a 32 × 32 square, or tile, in shared memory. Threads
          load rows together, wait for one another, then read columns from the
          tile to write rows together. Both global accesses now coalesce. Shared
          memory has 32 banks that can work in parallel. Different words in one
          bank must take turns.
        </>
      ),
      tryThis:
        'Read the first column. Add one float of padding at the end of each row, then two. Compare with Broadcast, where every lane asks for the same word.',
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
tile[j][i] = x[(y0+j)*64 + x0+i];
__syncthreads();
y[(x0+j)*64 + y0+i] = tile[i][j];`}</pre>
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
