/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import type { Story } from '../../systems/types';
import type { Question } from '../../../components/prediction';
import {
  Bars,
  Choice,
  Lab,
  Playback,
  Range,
  Result,
  lesson,
} from '../../modern/ui';
import { counts, rounds, traffic } from './model';

const samples = [
  [7, 3, 9, 8],
  [4, 6, 5, 1],
];
export const story: Story = {
  title: (
    <>
      Where should the <em>6 go?</em>
    </>
  ),
  setup:
    'Keep only scores above 5. Two workers will copy the winners into one list, in row order, with no gaps. Slots start at zero. Where should the second worker write the 6?',
  options: ['Slot 1', 'Slot 3'],
  responses: [
    'The 6 is in slot 1 of its own row. In the new list that slot belongs to the 9. The second worker must skip all three winners from row 1.',
    'Yes. Row 1 writes into slots 0, 1 and 2. Counting its winners tells the next worker where to start, even before anyone writes a score.',
  ],
  Visual: ({ choice }) => (
    <div className="sys-stack">
      {samples.map((row, i) => (
        <div key={i}>
          <b>Row {i + 1}</b>
          <div className="coop-values">
            {row.map((v) => (
              <span key={v} data-now={v > 5}>
                {v}
              </span>
            ))}
          </div>
        </div>
      ))}
      <b>New list</b>
      <div className="coop-values">
        {samples
          .flat()
          .filter((v) => v > 5)
          .map((v, i) => (
            <span
              key={i}
              data-lit={
                choice !== null && (i === 3 || (choice === 0 && i === 1))
              }
            >
              <small>Slot {i}</small>
              <br />
              {choice === null ? '?' : v}
            </span>
          ))}
      </div>
    </div>
  ),
};

export const transfer: Question = [
  'Four rows keep 2, 0, 3 and 1 scores. Which starting slots pack them without gaps?',
  ['0, 2, 3, 6', '0, 2, 2, 5', '2, 2, 5, 6'],
  1,
  'Sum the earlier counts. Row 2 starts at 2 and writes nothing, so row 3 can also start at 2. The last row begins at 2 + 0 + 3 = 5.',
];

function Tree({ scan = false }: { scan?: boolean }) {
  const [step, seek] = useState(scan ? 1 : 0);
  const [row, select] = useState(5);
  const { rows, additions, offsets } = rounds(counts, scan);
  const end = rows.length - 1;
  const index = row - 1;
  const distance = 2 ** (step - 1);
  const previous = rows[step - 1];
  const total = rows[end].at(-1);
  const trace = scan ? [index, index - distance] : [0, 1];
  return (
    <Lab>
      <div>
        <p className="sys-caption">
          {scan ? 'Choose a row to follow' : 'Scores kept per row'}
        </p>
        {scan && (
          <div className="coop-values">
            {counts.map((_, i) => (
              <button
                key={i}
                aria-label={'Follow row ' + (i + 1)}
                aria-pressed={i === index}
                onClick={() => select(i + 1)}
              >
                {i + 1}
              </button>
            ))}
          </div>
        )}
        {rows.map((values, r) => (
          <div key={r}>
            {r > 0 && (
              <svg
                className="coop-lines"
                viewBox="0 0 100 20"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {r <= step &&
                  values.flatMap((_, i) =>
                    (scan ? [i, i - 2 ** (r - 1)] : [2 * i, 2 * i + 1])
                      .filter((j) => j >= 0)
                      .map((j) => (
                        <line
                          key={i + '-' + j}
                          data-lit={r === step && i === (scan ? index : 0)}
                          x1={(100 * (j + 0.5)) / rows[r - 1].length}
                          x2={(100 * (i + 0.5)) / values.length}
                          y1={0}
                          y2={20}
                          vectorEffect="non-scaling-stroke"
                        />
                      )),
                  )}
              </svg>
            )}
            <div className="coop-values">
              {values.map((v, i) => (
                <span
                  key={i}
                  data-now={r === step}
                  data-shift={
                    scan && step === end && r === end && i === index - 1
                  }
                  data-lit={
                    r === step
                      ? i === (scan ? index : 0)
                      : r === step - 1 && trace.includes(i)
                  }
                >
                  {r <= step ? v : '·'}
                </span>
              ))}
            </div>
          </div>
        ))}
        {scan && (
          <>
            <p className="sys-caption">
              Start addresses · shift the final sums one place right
            </p>
            <div className="coop-values">
              {offsets.map((v, i) => (
                <span key={i} data-shift={step === end && i === index}>
                  {step === end ? v : '·'}
                </span>
              ))}
            </div>
          </>
        )}
      </div>
      {scan && step === end && (
        <div>
          <p className="sys-caption">
            One packed array · row {row} owns slots {offsets[index]} through{' '}
            {offsets[index] + counts[index] - 1}, counting from zero.
          </p>
          <div className="coop-packing" aria-hidden>
            {counts.map((count, i) => (
              <span key={i} data-chosen={i === index} style={{ flex: count }}>
                {i + 1}
              </span>
            ))}
          </div>
        </div>
      )}
      <Playback frame={step} max={end} onChange={seek} />
      <Result>
        {!step ? (
          'Each cell starts as one row’s count. A dot below is a sum we haven’t computed yet.'
        ) : scan ? (
          <>
            Row {row} looks {distance} {distance === 1 ? 'place' : 'places'}{' '}
            left.{' '}
            {index < distance ? (
              <>No neighbour there, so keep {previous[index]}.</>
            ) : (
              <>
                {previous[index]} + {previous[index - distance]} ={' '}
                {rows[step][index]}. This covers rows{' '}
                {Math.max(1, row - 2 * distance + 1)} through {row}.
              </>
            )}{' '}
            {step === end && (
              <>
                {index === 0 ? (
                  'No rows come before row 1, so insert zero. Check it by subtracting its count. '
                ) : (
                  <>
                    Shift row {row - 1}’s total of {rows[end][index - 1]} one
                    place right. That’s row {row}’s start. Subtracting its own
                    count gives the same number.{' '}
                  </>
                )}
                {rows[step][index]} − {counts[index]} = {offsets[index]}. It
                takes {counts[index]} {counts[index] === 1 ? 'slot' : 'slots'}.
              </>
            )}
          </>
        ) : (
          <>
            The first pair gives {previous[0]} + {previous[1]} = {rows[step][0]}
            .{' '}
            {step === end ? (
              <>
                Reserve {total} slots. The same {additions} additions took {end}{' '}
                rounds instead of {additions}.
              </>
            ) : (
              <>
                {rows[step].length} pairs worked at once. Their sums feed the
                next round.
              </>
            )}
          </>
        )}
      </Result>
    </Lab>
  );
}

function Fusion() {
  const [cols, setCols] = useState(256);
  const [mask, setMask] = useState<'Counts only' | 'Keep mask'>('Counts only');
  const keep = mask === 'Keep mask';
  const { separate, fused, saved } = traffic(counts.length, cols, keep);
  const elements = counts.length * cols;
  return (
    <Lab>
      <Range
        label="Scores per row"
        min={32}
        max={1024}
        step={32}
        value={cols}
        onChange={setCols}
      />
      <Choice
        label="What does the next kernel need?"
        options={['Counts only', 'Keep mask']}
        value={mask}
        onChange={setMask}
      />
      <p className="sys-caption">
        Row 1 starts with 7, 3, 9, 8. Testing for scores above 5 gives flags 1,
        0, 1, 1. Add them to count three winners.
      </p>
      <p className="sys-caption">
        Global reads and writes across eight rows · bytes
      </p>
      <Bars values={[separate, fused]} names={['Separate', 'Fused']} />
      <p>
        Both read {elements} × 4 = {elements * 4} bytes of scores and write{' '}
        {counts.length * 4} bytes of counts.
      </p>
      <table className="coop-mask">
        <thead>
          <tr>
            <th>Mask bytes</th>
            <th>Write</th>
            <th>Read back</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>Separate</th>
            <td>{elements}</td>
            <td>{elements}</td>
          </tr>
          <tr>
            <th>Fused</th>
            <td>{keep ? elements : 0}</td>
            <td>0</td>
          </tr>
        </tbody>
      </table>
      <Result>
        Fusion saves {keep ? 1 : 2} × {elements} = {saved} bytes.{' '}
        {keep
          ? 'The packing step still needs the mask, so only the read disappears.'
          : 'The mask stays inside the kernel. Neither trip to global memory is needed.'}
      </Result>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'reduction',
      label: 'Reduction',
      title: (
        <>
          How much space <em>do we need?</em>
        </>
      ),
      intro:
        'Now we have eight rows. The first two still keep three scores and one score. The next six keep 4, 1, 5, 9, 2 and 6. To reserve space in one list, we need their total. A single worker could add the counts one by one. Can several workers share those seven additions?',
      tryThis:
        'How many pairs can add alongside 3 + 1? Step forward once. Predict how many rounds it will take to reach one total.',
      Lab: Tree,
      caption:
        'Follow the highlighted pair in each round. Lines show which values feed the next sum. Every pair in a round can work independently.',
      takeaway:
        'A reduction combines many inputs into one. Pairing neighbours halves the work left after each round. We know the total space, but where can each row start writing?',
      explain: 'When is it safe to regroup the additions?',
      deeper: (
        <p>
          Integer addition is associative here and the counts fit in range. With
          floating point, rounding can change the result when you regroup. A GPU
          implementation also has to share partial sums. Threads can exchange
          values within a warp or coordinate through shared memory and a block
          barrier. Across blocks you might launch another reduction over their
          partial sums. Rounds count dependencies, not clock cycles.
        </p>
      ),
    },
    {
      id: 'scan',
      label: 'Prefix scan',
      title: (
        <>
          Where does <em>each row start?</em>
        </>
      ),
      intro:
        'Label the rows 1 to 8 and count output slots from zero. Row one owns the first three slots. Row two starts at address 3. Each row needs the sum of all earlier counts. A prefix scan keeps a running sum at every position. To build those sums in parallel, add the value one place left, then two, then four. Always read the previous round.',
      tryThis:
        'Follow row 5 to the end. Which rows contributed to its starting address? Now check row 1.',
      Lab: () => <Tree scan />,
      caption:
        'After each round the sums cover up to twice as many rows. Addresses start at zero. A row with no winners would take no space.',
      takeaway:
        'The last sum still gives the total. Shifting all sums right and inserting a zero gives each row a separate slice. To fill it, we still need to know which scores passed.',
      explain: 'How much extra work did the scan do?',
      deeper: (
        <p>
          The inclusive scan includes the current row. Shifting produces the
          exclusive scan. Here the Hillis–Steele algorithm does 7 + 6 + 4 = 17
          additions over three rounds. A sequential scan can do seven. A tree
          with an upward and a downward pass can keep work linear in the input
          size. Each row can also scan its own zero-or-one flags to assign local
          positions to winners.
        </p>
      ),
    },
    {
      id: 'fusion',
      label: 'Kernel fusion',
      title: (
        <>
          Do we have to <em>save every flag?</em>
        </>
      ),
      intro:
        'Go back to the counts. One kernel can compare every score with the cutoff and write a mask, one byte per score. A second kernel sums those flags per row. Fuse the comparison and sum into one kernel and each flag can feed the sum immediately.',
      tryThis:
        'Double the row width. Then keep the mask for packing. Which saving survives?',
      Lab: Fusion,
      caption:
        'Eight rows × scores per row gives the number of flags. Each score and each count takes four bytes. We count reads and writes before cache effects and leave out the later packing pass.',
      takeaway:
        'Fusion can remove an intermediate array. When another step needs it, deleting it would force that step to redo work. Next, consider the cost of moving the scores onto the GPU in the first place.',
      explain: 'How would this look in PyTorch and Triton?',
      deeper: (
        <>
          <p>
            In PyTorch, write{' '}
            <code>(scores &gt; cutoff).sum(dim=1, dtype=torch.int32)</code>. A
            compiler may already fuse these operations. Inside a Triton program
            holding one row, the equivalent reduction is{' '}
            <code>tl.sum((row &gt; cutoff).to(tl.int32), axis=0)</code>. Mask
            out any padding first.
          </p>
          <p>
            Large rows can exhaust registers or need several partial reductions.
            Caches may absorb some reads. Saving logical bytes alone cannot
            predict runtime.
          </p>
        </>
      ),
    },
  ],
  <p>
    Filtering and packing selected elements is called stream compaction. The
    same idea of keeping intermediate values local also drives{' '}
    <a href="/systems/flash#traffic">FlashAttention</a>, which avoids storing a
    full matrix of attention probabilities.
  </p>,
  [
    [
      'GPU Gems 3 · Parallel Prefix Sum (Scan) with CUDA',
      'https://developer.nvidia.com/gpugems/gpugems3/part-vi-gpu-computing/chapter-39-parallel-prefix-sum-scan-cuda',
    ],
    [
      'PyTorch · torch.sum',
      'https://docs.pytorch.org/docs/stable/generated/torch.sum.html',
    ],
    [
      'Triton · Fused Softmax',
      'https://triton-lang.org/main/getting-started/tutorials/02-fused-softmax.html',
    ],
  ],
);
