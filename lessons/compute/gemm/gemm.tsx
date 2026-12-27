import { Equation } from '../../../components/equation';
/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import type { Story } from '../../systems/types';
import type { Question } from '../../../components/prediction';
import {
  Lab,
  Range,
  Choice,
  Playback,
  Result,
  lesson,
  fmt,
} from '../../modern/ui';
import { A, B, dot, traffic } from './model';

export const story: Story = {
  title: (
    <>
      How much for <em>the basket?</em>
    </>
  ),
  setup:
    'You want one apple, two pears and three plums. The table shows the price of one fruit at each stall. What would the whole basket cost at the market?',
  options: ['$6', '$13'],
  responses: [
    'That buys one of each. For two pears you pay twice the pear price, and for three plums you pay three times the plum price.',
    'Yes. The pears and plums each cost $6, plus $1 for the apple. To price the same basket at the farm, which numbers can you reuse?',
  ],
  Visual: ({ choice }) => (
    <table className="mm-receipt">
      <thead>
        <tr>
          <th>Fruit</th>
          <th>Count</th>
          <th>Farm</th>
          <th>Market</th>
        </tr>
      </thead>
      <tbody>
        {['Apple', 'Pear', 'Plum'].map((name, i) => (
          <tr key={name}>
            <th>{name}</th>
            <td>{A[0][i]}</td>
            <td>${B[i][0]}</td>
            <td>
              {choice !== null && A[0][i] + ' × '}${B[i][1]}
              {choice !== null && ' = $' + A[0][i] * B[i][1]}
            </td>
          </tr>
        ))}
      </tbody>
      {choice !== null && (
        <tfoot>
          <tr>
            <th colSpan={3}>Market total</th>
            <td>${dot(0, 1).sum}</td>
          </tr>
        </tfoot>
      )}
    </table>
  ),
};

export const transfer: Question = [
  'A 6 × 4 result uses 4 × 4 tiles. Each answer needs three terms, processed in pairs. What fraction of the issued arithmetic is useful?',
  ['9/16', '3/4', 'All of it'],
  0,
  'Six of eight rows are real. Three of four term slots are real. Multiply those fractions to count work that passes both tests, (6/8) × (3/4) = 9/16.',
];

function Product() {
  const [row, setRow] = useState(0),
    [col, setCol] = useState(1),
    [step, seek] = useState(0);
  const { products, sum } = dot(row, col, step + 1);
  return (
    <Lab>
      <div className="mm-product">
        {[A, B].map((mat, i) => (
          <div key={i}>
            <b>{i ? 'B · column ' + col : 'A · row ' + row}</b>
            <div className="mm-grid">
              {mat.map((r, y) =>
                r.map((v, x) => (
                  <span
                    key={y * 3 + x}
                    data-selected={i ? x === col : y === row}
                    data-now={
                      i ? x === col && y === step : y === row && x === step
                    }
                  >
                    {v}
                  </span>
                )),
              )}
            </div>
          </div>
        ))}
        <div>
          <b>Choose C</b>
          <div className="mm-grid">
            {A.map((r, y) =>
              r.map((_, x) => (
                <button
                  key={y * 3 + x}
                  aria-label={'C row ' + y + ', column ' + x}
                  aria-pressed={y === row && x === col}
                  onClick={() => {
                    setRow(y);
                    setCol(x);
                    seek(0);
                  }}
                >
                  {y === row && x === col ? sum : '·'}
                </button>
              )),
            )}
          </div>
        </div>
      </div>
      <Result>
        {' '}
        C[{row}, {col}] · {step === 2 ? 'complete' : 'running sum'}
        <br />
        {products.map(
          (_, k) => (k ? ' + ' : '') + A[row][k] + ' × ' + B[k][col],
        )}{' '}
        = <strong>{sum}</strong>
        <br />
        Basket {row}, price list {col}.{' '}
        {step === 2
          ? 'That covers all three fruits.'
          : 'Next, add ' +
            A[row][step + 1] +
            ' × ' +
            B[step + 1][col] +
            ' for the ' +
            (step === 0 ? 'pears.' : 'plums.')}
      </Result>
      <Playback key={row + '-' + col} frame={step} max={2} onChange={seek} />
    </Lab>
  );
}

function Tiles({ edges = false }: { edges?: boolean }) {
  const [side, setSide] = useState(edges ? '4' : '1'),
    [kStep, seek] = useState(0);
  const [m, setM] = useState(5),
    [n, setN] = useState(7),
    [k, setK] = useState(5);
  const size = Number(side),
    shape = edges ? { m, n, k } : { m: 4, n: 4, k: 4 };
  const cost = traffic(shape, { h: size, w: size, depth: 2 });
  const height = cost.rows * size,
    width = cost.cols * size;
  return (
    <Lab>
      <Choice
        label="Square tile side · outputs per row"
        options={['1', '2', '4']}
        value={side}
        onChange={setSide}
      />
      {edges && (
        <div className="mm-sliders">
          <Range label="Rows M" min={1} max={8} value={m} onChange={setM} />
          <Range label="Columns N" min={1} max={8} value={n} onChange={setN} />
          <Range label="Length K" min={1} max={8} value={k} onChange={setK} />
        </div>
      )}
      <div className="mm-tiles">
        {edges ? (
          <div>
            <b>
              C · {height} × {width} slots
            </b>
            <div
              className="mm-grid"
              style={{ gridTemplateColumns: 'repeat(' + width + ',1fr)' }}
            >
              {Array.from({ length: height * width }, (_, i) => {
                const r = Math.floor(i / width),
                  c = i % width,
                  valid = r < m && c < n;
                return (
                  <span
                    key={i}
                    data-selected={valid}
                    data-gold={
                      valid &&
                      (Math.floor(r / size) + Math.floor(c / size)) % 2 === 1
                    }
                  >
                    {valid ? '•' : '×'}
                  </span>
                );
              })}
            </div>
          </div>
        ) : (
          ['A', 'B', 'C'].map((name, i) => (
            <div key={name}>
              <b>{name}</b>
              <div
                className="mm-grid"
                style={{ gridTemplateColumns: 'repeat(4,1fr)' }}
              >
                {Array.from({ length: 16 }, (_, j) => {
                  const r = Math.floor(j / 4),
                    c = j % 4;
                  const active =
                    i === 0
                      ? r < size && Math.floor(c / 2) === kStep
                      : i === 1
                        ? c < size && Math.floor(r / 2) === kStep
                        : r < size && c < size;
                  return (
                    <span
                      key={j}
                      data-selected={active}
                      data-gold={i === 2 && active}
                    >
                      {active ? '•' : ''}
                    </span>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
      {edges ? (
        <p>
          {cost.rows} block {cost.rows === 1 ? 'row' : 'rows'} × {cost.cols}{' '}
          across. {m * n} valid outputs, {height * width - m * n} skipped. Each
          valid output needs {k} of {2 * cost.rounds} term slots.
          <span className="mm-terms" aria-label="Term slots for one output">
            {Array.from({ length: 2 * cost.rounds }, (_, i) => (
              <span key={i} data-real={i < k}>
                {i < k ? i + 1 : '×'}
              </span>
            ))}
          </span>
        </p>
      ) : (
        <>
          <p>
            Terms {kStep * 2 + 1} and {kStep * 2 + 2}. One block reads{' '}
            {2 * size} from A and {2 * size} from B. Each value feeds {size}{' '}
            {size === 1 ? 'output' : 'outputs'}. Across both steps and all
            blocks that’s {4 * size} × 2 × {cost.rows * cost.cols} ={' '}
            {cost.reads} reads.
          </p>
          <Playback frame={kStep} max={1} onChange={seek} />
        </>
      )}
      <Result>
        {cost.rows * cost.cols}{' '}
        {cost.rows * cost.cols === 1 ? 'block' : 'blocks'} · {cost.reads} input
        reads · {cost.bytes} bytes total
        <br />
        {edges ? (
          <>
            <strong>
              {cost.useful} of {cost.issued}
            </strong>{' '}
            operations useful ({fmt((100 * cost.useful) / cost.issued)}%)
            <br />
            {m * n} outputs × {k} terms × 2 operations = {cost.useful}. The loop
            runs {height * width} × {2 * cost.rounds} × 2 = {cost.issued}.
          </>
        ) : (
          <>
            <strong>{fmt(cost.intensity)}</strong> useful operations per byte
            <br />
            16 outputs × 4 terms × 2 operations = 128 operations.
          </>
        )}
      </Result>
      <details className="sys-investigate">
        <summary>
          {edges
            ? 'Where do the extra operations come from?'
            : 'Rebuild the byte count'}
        </summary>
        {edges ? (
          <>
            <p>
              {cost.rows} × {cost.cols} blocks each reserve {size} × {size}{' '}
              output slots. Each runs {cost.rounds} rounds of two products. Each
              product adds one multiply and one add to our count.
            </p>
            <Equation>{String.raw`${height}\cdot${width}\cdot${2 * cost.rounds}\cdot 2=${cost.issued}`}</Equation>
            <p>
              Only {m} × {n} outputs and {k} terms were requested. Masked writes
              disappear from the memory count, though this fixed-size loop still
              does the arithmetic.
            </p>
          </>
        ) : (
          <>
            <p>
              Every column of blocks needs a full copy of A. Every row of blocks
              needs a full copy of B. We ignore cache hits. There are 16 values
              in each input.
            </p>
            <Equation>{String.raw`16\cdot${cost.cols}+16\cdot${cost.rows}=${cost.reads}`}</Equation>
            <p>
              Each read takes two bytes. Write 16 outputs once at four bytes
              each. Divide the 128 useful operations by this total to get
              intensity.
            </p>
            <Equation>{String.raw`${cost.reads}\cdot 2+16\cdot4=${cost.bytes}`}</Equation>
          </>
        )}
      </details>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'product',
      label: 'Dot products',
      title: (
        <>
          How do you make <em>one output?</em>
        </>
      ),
      intro: (
        <>
          Each row of A lists the apples, pears and plums in one basket. Each
          column of B lists one stall’s prices in that same order. Multiply
          matching entries and add them. That’s a <strong>dot product</strong>.
          Doing this for every row and column gives the table of totals C, a
          matrix product written <code>C = A @ B</code> in PyTorch.
        </>
      ),
      tryThis:
        'Finish the market total in row 0, column 1. Predict the farm total in column 0. Pick that cell in C and step through to check.',
      Lab: Product,
      caption:
        'Count from zero. The dark cells show the current pair. A dot marks an unselected total. The third stall gives apples away.',
      takeaway:
        'Across C the basket stays fixed. In a neural network the same row can hold measurements and the prices become weights. A team of GPU threads can fetch a row once and share it across several outputs.',
      explain: 'How does this scale to larger matrices?',
      deeper: (
        <p>
          If A has M rows of length K and B has N columns of length K, C has M ×
          N entries. Each needs K multiply-adds starting from zero. Counting a
          multiply and an add separately gives 2MNK floating-point operations
          (FLOPs). This is the α = 1, β = 0 case of general matrix
          multiplication (GEMM), C ← αAB + βC.
        </p>
      ),
    },
    {
      id: 'tiles',
      label: 'Tile reuse',
      title: (
        <>
          How often should we <em>load a row?</em>
        </>
      ),
      intro:
        'Scale up to four rows (M), four columns (N) and four pairs of numbers per answer (K). A team of GPU threads, called a block, takes a square of answers called a tile. We chose a loop that handles two pairs per step and keeps each running sum. Count one multiply and one add per pair.',
      tryThis:
        'Double the tile side. Does the block now read twice or four times as many inputs? Check both the highlighted block and the total for all 16 answers.',
      Lab: Tiles,
      caption:
        'Green marks the inputs for the gold output tile. We count 2 bytes per input, 4 per final sum and no reuse between blocks.',
      takeaway:
        'Larger tiles do the same useful arithmetic with fewer reads. That raises arithmetic intensity, the work done per byte. But so far every tile has fit exactly.',
      explain: 'Where do the reads go?',
      deeper: (
        <p>
          For a 2 × 2 tile, each step takes four numbers from A and four from B.
          Two steps across K and four blocks give 8 × 2 × 4 = 64 input reads.
          Add 16 output stores for 192 bytes. The 128 useful FLOPs now buy 0.667
          FLOP per byte. These are logical transfers. Caches and memory
          transaction sizes change the physical traffic.
        </p>
      ),
    },
    {
      id: 'edges',
      label: 'Edge tiles',
      title: (
        <>
          What happens at <em>the edge?</em>
        </>
      ),
      intro:
        'Try five rows and seven columns of answers, each with five terms. A 4 × 4 tile won’t divide those rows evenly. The loop still processes two terms per step. For a missing term it supplies zero without reading any bytes. It also skips writes outside C. We call these skipped memory accesses masking. The extra arithmetic still happens.',
      tryThis:
        'Set M, N and K to 4. Increase one at a time to 5. Which change adds an entire row of blocks?',
      Lab: () => <Tiles edges />,
      caption:
        'Alternating colours separate tiles. Dots are valid outputs. The strip below shows the terms for one output in pairs. A cross marks unused work.',
      takeaway:
        'A smaller tile can waste less arithmetic while fetching more data. The GPU can also impose a fixed tile size inside a block. That’s where matrix instructions come in.',
      explain: 'How would a kernel handle a missing term?',
      deeper: (
        <p>
          A masked Triton load such as{' '}
          <code>tl.load(ptr, mask=k &lt; K, other=0.)</code> fills missing
          values with zero. Mask the row and column indices too, then use{' '}
          <code>tl.store</code> only for valid outputs. Other kernels handle
          edges separately. <a href="/systems/flash#traffic">FlashAttention</a>{' '}
          applies tile reuse to a sequence of products.
        </p>
      ),
    },
  ],
  <p>
    In Triton’s matrix multiplication tutorial, one program owns an output tile.
    It steps through K, accumulates partial products with <code>tl.dot</code>{' '}
    and stores the result. Its exact boundary handling and output precision
    differ from this example.
  </p>,
  [
    [
      'NVIDIA · Matrix multiplication background',
      'https://docs.nvidia.com/deeplearning/performance/dl-performance-matrix-multiplication/index.html',
    ],
    [
      'Triton · Matrix multiplication',
      'https://triton-lang.org/main/getting-started/tutorials/03-matrix-multiplication.html',
    ],
  ],
);
