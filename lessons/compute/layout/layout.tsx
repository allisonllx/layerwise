import { useState } from 'react';
import { Choice, Lab, Range, Result, lesson } from '../../modern/ui';
import { tensor, type View } from './model';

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
          onChange={setView}
        />
      ) : (
        <>
          <Choice
            label="Shape · rows × columns"
            options={['3 × 4', '2 × 6', '4 × 3']}
            value={shape}
            onChange={setShape}
          />
          <Range
            label="Storage offset"
            min={0}
            max={4}
            value={offset}
            onChange={setOffset}
          />
        </>
      )}
      <Range
        label="Element in reading order"
        min={0}
        max={11}
        value={index}
        onChange={setIndex}
      />
      <p className="sys-caption">
        Read {t.width} values per row, starting at row 0. Element {index} skips{' '}
        {row} full {row === 1 ? 'row' : 'rows'} and moves {col} places right.
      </p>
      <div className="cl-display">
        <div className="cl-label">
          <b>
            {t.height} × {t.width} tensor
          </b>
          <span>
            Strides ({t.rowStride}, {t.colStride})
          </span>
        </div>
        <div
          className="cl-cells"
          style={{ gridTemplateColumns: 'repeat(' + t.width + ', 1fr)' }}
        >
          {t.cells.map((cell) => (
            <span
              key={cell.slot}
              data-row={cell.row === row}
              data-pick={cell.slot === slot}
            >
              {cell.value}
            </span>
          ))}
        </div>
        {views && (
          <div className="cl-route">
            <span>Neighbouring values in this row</span>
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
        , or {slot * 4} bytes from the storage base.{' '}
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
          Imagine three tokens with four features each. The tensor looks like a
          table. Memory holds its values in one long sequence. To find a
          feature, start at the first token’s storage slot (the offset). Each
          stride tells you how many slots to jump for one step down or across.
        </>
      ),
      tryThis:
        'Start at element 0. Move one place right, then to the start of the next row. Change the shape and check which jump changes. All indices start at zero.',
      Lab: Addresses,
      caption:
        'Values 10 through 25 are 32-bit floats, four bytes each. The storage strip wraps onto a second line to fit.',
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
          Return to those three tokens. To read one feature across all tokens,
          swap the rows and columns. This is a transpose. PyTorch can give you
          this new view by swapping the shape and strides. A packed copy takes
          another step and writes the transposed values into fresh storage in
          reading order.
        </>
      ),
      tryThis:
        'Compare Transpose with Packed copy. Keep your eye on the first row. Which values change, and which storage slots change?',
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
