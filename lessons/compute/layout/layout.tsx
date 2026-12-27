import { useState } from 'react';
import type { Story } from '../../systems/types';
import type { Question } from '../../../components/prediction';
import { Choice, Lab, Result, lesson } from '../../modern/ui';
import { tensor, type View } from './model';

export const story: Story = {
  title: (
    <>
      Which reading starts <em>Tuesday?</em>
    </>
  ),
  setup:
    'A sensor records four temperatures a day. Here are twelve readings in time order, starting Monday morning. Which is Tuesday’s first reading?',
  options: ['13°', '16°'],
  responses: [
    '13° is the second reading on Monday. Skip all four Monday readings to land on Tuesday morning.',
    'Yes. Skipping four readings takes you from Monday morning to Tuesday morning. That jump is called a stride.',
  ],
  Visual: ({ choice }) => (
    <div className="cl-display">
      <b>
        {choice === null
          ? 'Sensor log · oldest first'
          : 'Four readings per day'}
      </b>
      {(choice === null ? ['a', 'b'] : ['Mon', 'Tue', 'Wed']).map((day, i) => (
        <div
          className="cl-cells cl-log"
          key={day}
          data-reveal={choice !== null}
        >
          {choice !== null && <b>{day}</b>}
          {Array.from({ length: choice === null ? 6 : 4 }, (_, j) => {
            const value = 12 + (choice === null ? 6 : 4) * i + j;
            return (
              <span
                key={j}
                data-pick={choice === 0 && value === 13}
                data-row={choice !== null && value === 16}
              >
                {value}°
              </span>
            );
          })}
        </div>
      ))}
      <small>
        {choice === null
          ? 'Read left to right, then continue on the next line.'
          : 'Morning readings go 12° → 16° → 20°.'}
      </small>
    </div>
  ),
};

export const transfer: Question = [
  'A new sensor stores six readings per day starting at slot 3. You transpose the table to compare mornings, without copying. Which slots hold the first three mornings?',
  ['0, 6, 12', '3, 4, 5', '3, 9, 15'],
  2,
  'The first slot stays 3. One day still spans six readings in storage, so add six twice. A transposed view changes the way we look up each reading.',
];

function Inspector({ views = false }: { views?: boolean }) {
  const widths = { '3 × 4': 4, '2 × 6': 6, '4 × 3': 3 };
  const [shape, setShape] = useState<keyof typeof widths>('3 × 4');
  const [offset, setOffset] = useState(2);
  const [index, setIndex] = useState(views ? 1 : 0);
  const [view, setView] = useState<View>(views ? 'Transpose' : 'Original');
  const t = tensor(widths[shape], offset, index, view);
  const { row, col, slot, value } = t.selected;
  const rowSlots = t.cells
    .filter((cell) => cell.row === row)
    .map((cell) => cell.slot);
  return (
    <Lab>
      {views ? (
        <Choice
          label="Read the same twelve values"
          options={['Original', 'Transpose', 'Packed copy']}
          value={view}
          onChange={(next) => {
            // Follow the same reading when row and column swap.
            const originalRow = view === 'Original' ? row : col;
            const originalCol = view === 'Original' ? col : row;
            setIndex(
              next === 'Original'
                ? originalRow * widths[shape] + originalCol
                : originalCol * (12 / widths[shape]) + originalRow,
            );
            setView(next);
          }}
        />
      ) : (
        <>
          <Choice
            label="Shape · rows × columns"
            options={['3 × 4', '2 × 6', '4 × 3']}
            value={shape}
            onChange={setShape}
          />
          <Choice
            label="Storage offset · first slot"
            options={['0', '1', '2', '3', '4']}
            value={String(offset)}
            onChange={(n) => setOffset(Number(n))}
          />
        </>
      )}
      <p className="sys-caption">
        Pick a value in the table. Count rows, columns and storage slots from
        zero.
      </p>
      <div className="cl-display">
        <div className="cl-label">
          <b>
            {t.height} × {t.width} tensor
          </b>
          <span>
            Strides · down {t.rowStride}, right {t.colStride}
          </span>
        </div>
        <div
          className="cl-cells"
          style={{ gridTemplateColumns: 'repeat(' + t.width + ', 1fr)' }}
        >
          {t.cells.map((cell, i) => (
            <button
              key={i}
              aria-label={
                cell.value + ' at row ' + cell.row + ', column ' + cell.col
              }
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              data-row={cell.row === row}
              data-pick={cell.slot === slot}
            >
              {cell.value}
            </button>
          ))}
        </div>
        {views && (
          <div className="cl-route">
            <span>Storage slots for this row</span>
            {rowSlots.map((s, i) => (
              <span key={s}>
                {i ? '→ ' : ''}
                {s}
              </span>
            ))}
            <b>
              Jump {t.colStride} {t.colStride === 1 ? 'slot' : 'slots'}
            </b>
          </div>
        )}
        <div className="cl-label">
          <b>{view === 'Packed copy' ? 'New' : 'Original'} storage</b>
          <span>Slot above value</span>
        </div>
        <div
          className="cl-cells cl-slots"
          style={{
            gridTemplateColumns: 'repeat(' + t.storage.length / 2 + ', 1fr)',
          }}
        >
          {t.storage.map((n, i) => (
            <span
              key={i}
              data-row={rowSlots.includes(i)}
              data-pick={i === slot}
            >
              <small>{i}</small>
              {n}
            </span>
          ))}
        </div>
        <div className="cl-label">
          <span>
            {views ? (
              <>
                A row of {t.width} values spans{' '}
                {rowSlots.at(-1)! - rowSlots[0] + 1} storage slots.
              </>
            ) : (
              <>
                Row {row} visits slots {rowSlots.join(' → ')}
              </>
            )}
          </span>
        </div>
      </div>
      <Result>
        <strong>
          [{row}, {col}] holds {value}.
        </strong>{' '}
        Slot {t.offset} + {row} × {t.rowStride} + {col} × {t.colStride} = {slot}
        . At 4 bytes per value that’s {slot} × 4 = {slot * 4} bytes from the
        start.{' '}
        {views &&
          (view === 'Transpose'
            ? 'The view skips across storage within each row.'
            : view === 'Original'
              ? 'The slice starts at slot 2 and is still contiguous.'
              : 'The transpose now occupies consecutive slots in its own buffer.')}
      </Result>
    </Lab>
  );
}
function Addresses() {
  return <Inspector />;
}
function Views() {
  return <Inspector views />;
}

export default lesson(
  [
    {
      id: 'addresses',
      label: 'Storage addresses',
      title: (
        <>
          Where does a tensor <em>keep its values?</em>
        </>
      ),
      intro: (
        <>
          A tensor is an array of numbers. Ours has three rows of four readings.
          In memory they form one long list. Two earlier readings, 10 and 11,
          come first, so Monday starts at slot 2. That starting slot is the
          <strong> offset</strong>. The jump for one step down or right is a
          <strong> stride</strong>.
        </>
      ),
      tryThis:
        'If Monday starts at slot 2, where is Tuesday’s 16? Select it to check. Switch to 2 × 6. Did the value move in storage or just in the table?',
      Lab: Addresses,
      caption:
        'Each reading uses a 32-bit number. Eight bits make a byte, so each takes four bytes. The storage strip wraps onto two lines.',
      takeaway:
        'The offset locates the first value. The strides locate all the others. If we swap the two jumps, can we turn rows into columns without moving any data?',
      explain: 'How does PyTorch locate an element?',
      deeper: (
        <>
          <p>
            Here’s the initial slice. The first two values belong to the buffer
            but sit outside the tensor. Multiply each index by its stride and
            add the offset to get a slot in that buffer.
          </p>
          <pre className="cl-code">{`buf = torch.arange(10, 26, dtype=torch.float32)
x = buf[2:14].view(3, 4)
x.storage_offset()  # 2
x.stride()          # (4, 1)
x[1, 1]             # buf[7], value 17`}</pre>
          <p>
            These distances count elements. Changing the data type to a two-byte
            float would halve the distance in bytes for the same layout.
          </p>
        </>
      ),
    },
    {
      id: 'views',
      label: 'Views and copies',
      title: (
        <>
          Can we swap rows and columns <em>without copying?</em>
        </>
      ),
      intro: (
        <>
          Put the morning readings 12, 16 and 20 in one row. Swapping rows and
          columns this way is a <strong>transpose</strong>. PyTorch, a library
          for working with tensors, can swap the two strides to show a new view
          of the same storage. A packed copy writes those readings into a new
          list in the order you see them.
        </>
      ),
      tryThis:
        'Tuesday morning is in slot 6. Predict its slot in a packed copy, then switch. Which numbers stayed together on screen?',
      Lab: Views,
      caption:
        'Both transpose options start from the original 3 × 4 slice at offset 2. Each new buffer counts slots from zero.',
      takeaway:
        'A view is cheap to create. Reading it row by row can spread neighbouring reads apart. Next we’ll see what happens when 32 GPU threads try to read those values together.',
      explain: 'When does contiguous() actually copy?',
      deeper: (
        <>
          <p>
            In this example a tensor is contiguous if reading across successive
            rows walks through consecutive slots. A nonzero starting offset is
            fine. The transposed view shares the original storage, so writing to
            one changes the other.
          </p>
          <pre className="cl-code">{`y = x.T              # shape (4, 3)
y.stride()           # (1, 4)
z = y.contiguous()   # copies here
z.stride()           # (3, 1)
x.contiguous() is x  # True`}</pre>
          <p>
            PyTorch also supports other memory formats. These examples use its
            default contiguous format and dimensions larger than one.
          </p>
        </>
      ),
    },
  ],
  <p>
    Before packing a tensor, check the next operation. A GPU function that
    accepts arbitrary strides may use the view directly. A copy can pay off if
    many later operations benefit from the new layout.
  </p>,
  [
    [
      'PyTorch · Tensor views',
      'https://docs.pytorch.org/docs/2.9/tensor_view.html',
    ],
    [
      'PyTorch · Tensor.stride',
      'https://docs.pytorch.org/docs/2.9/generated/torch.Tensor.stride.html',
    ],
    [
      'PyTorch · Tensor.storage_offset',
      'https://docs.pytorch.org/docs/2.9/generated/torch.Tensor.storage_offset.html',
    ],
  ],
);
