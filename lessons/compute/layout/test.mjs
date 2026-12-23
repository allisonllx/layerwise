import test from 'node:test';
import assert from 'node:assert/strict';
import { banks, tensor, transpose } from './model.ts';

test('Storage offset counts floats and the row jump follows shape', () => {
  assert.deepEqual(tensor(4, 2, 5, 'Original').selected, {
    row: 1,
    col: 1,
    slot: 7,
    value: 17,
  });
  assert.deepEqual(tensor(6, 4, 11, 'Original').selected, {
    row: 1,
    col: 5,
    slot: 15,
    value: 25,
  });
  for (const width of [3, 4, 6])
    for (let offset = 0; offset <= 4; offset++) {
      const a = tensor(width, offset, 0, 'Original');
      assert.deepEqual(
        a.cells.map((c) => c.slot),
        Array.from({ length: 12 }, (_, i) => offset + i),
      );
      assert.equal(a.cells[width].row, 1);
    }
});

test('Transposing changes order, packing preserves that order but relocates elements', () => {
  const y = tensor(4, 2, 1, 'Transpose');
  const z = tensor(4, 2, 1, 'Packed copy');
  const expected = [12, 16, 20, 13, 17, 21, 14, 18, 22, 15, 19, 23];
  assert.deepEqual(
    y.cells.map((c) => c.value),
    expected,
  );
  assert.deepEqual(z.storage, expected);
  assert.deepEqual(y.storage, tensor(4, 2, 0, 'Original').storage);
  assert.deepEqual(
    [y.width, y.height, y.rowStride, y.colStride, y.selected.slot],
    [3, 4, 1, 4, 6],
  );
  assert.deepEqual(
    [z.offset, z.rowStride, z.colStride, z.selected.slot],
    [0, 3, 1, 1],
  );
});

test('Both warp mappings transpose all 4096 positions exactly once', () => {
  for (const readRows of [true, false]) {
    const reads = new Set(),
      writes = new Set();
    for (let block = 0; block < 4; block++)
      for (let warp = 0; warp < 32; warp++) {
        const m = transpose(block, warp, readRows);
        assert.deepEqual([m.reads, m.writes], readRows ? [4, 32] : [32, 4]);
        for (const l of m.lanes) {
          assert.equal(l.read % 64, Math.floor(l.write / 64));
          assert.equal(l.write % 64, Math.floor(l.read / 64));
          reads.add(l.read);
          writes.add(l.write);
        }
      }
    for (const s of [reads, writes]) {
      assert.equal(Math.min(...s), 0);
      assert.equal(Math.max(...s), 4095);
      assert.equal(s.size, 4096);
    }
  }
  assert.deepEqual(transpose(1, 9, true).lanes[22], {
    row: 9,
    col: 54,
    read: 630,
    write: 3465,
  });
});

test('Padding changes column conflicts while same-word broadcast stays conflict free', () => {
  for (let pad = 0; pad <= 4; pad++) {
    const c = banks(pad, 'Column');
    assert.equal(c.degree, [32, 1, 2, 1, 4][pad]);
    assert.equal(c.used, [1, 32, 16, 32, 8][pad]);
    assert.equal(c.bytes, 4096 + 128 * pad);
    assert.equal(Math.max(...c.lanes.map((l) => l.word)) < c.bytes / 4, true);
    assert.equal(banks(pad, 'Row').degree, 1);
    const b = banks(pad, 'Broadcast');
    assert.equal(b.degree, 1);
    assert.equal(b.used, 1);
  }
  assert.equal(banks(1, 'Column').lanes[31].word, 1023);
});
