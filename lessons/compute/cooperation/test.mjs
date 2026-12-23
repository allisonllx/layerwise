import test from 'node:test';
import assert from 'node:assert/strict';
import { counts, rounds, traffic, schedule } from './model.ts';

test('the eight rows need seven independent additions across three rounds', () => {
  const result = rounds(counts, false);
  assert.deepEqual(result.rows, [counts, [4, 5, 14, 8], [9, 22], [31]]);
  assert.equal(result.additions, 7);
});

test('scan reads the prior round and produces disjoint start offsets', () => {
  const { rows, additions, offsets } = rounds(counts, true);
  assert.deepEqual(rows, [
    counts,
    [3, 4, 5, 5, 6, 14, 11, 8],
    [3, 4, 8, 9, 11, 19, 17, 22],
    [3, 4, 8, 9, 14, 23, 25, 31],
  ]);
  assert.deepEqual(offsets, [0, 3, 4, 8, 9, 14, 23, 25]);
  assert.equal(additions, 17);
});

test('empty rows, zeros and non-power-of-two counts preserve totals', () => {
  for (let n = 0; n <= 21; n++) {
    const input = Array.from({ length: n }, (_, i) => i % 4);
    const reduction = rounds(input, false);
    const scan = rounds(input, true);
    let prefix = 0;
    for (const [i, v] of input.entries()) {
      assert.equal(scan.offsets[i], prefix);
      prefix += v;
      assert.equal(scan.rows.at(-1)[i], prefix);
    }
    for (const row of reduction.rows)
      assert.equal(
        row.reduce((a, b) => a + b, 0),
        prefix,
      );
    assert.equal(reduction.additions, Math.max(0, n - 1));
  }
});

test('fusion saves a mask read and, unless retained, its write', () => {
  assert.deepEqual(traffic(2, 3, false), {
    separate: 44,
    fused: 32,
    saved: 12,
  });
  assert.deepEqual(traffic(2, 3, true), { separate: 44, fused: 38, saved: 6 });
  assert.equal(traffic(8, 1024, true).fused, 40992);
});

test('no timing credit for a read before a transfer completes', () => {
  for (let copy = 1; copy <= 8; copy++) {
    assert.equal(schedule(1, copy, 3, 'Unsafe').finish, null);
    assert.equal(schedule(1, copy, 3, 'Pipeline').finish, copy + 3);
  }
});

test('copy of batch three waits until batch one releases its buffer', () => {
  const { moves, kernels, finish } = schedule(3, 2, 5, 'Pipeline');
  assert.deepEqual(moves, [
    { start: 0, end: 2 },
    { start: 2, end: 4 },
    { start: 7, end: 9 },
  ]);
  assert.deepEqual(kernels, [
    { start: 2, end: 7 },
    { start: 7, end: 12 },
    { start: 12, end: 17 },
  ]);
  assert.equal(finish, 17);
});

test('full slider range agrees with pipeline fill and steady-state bounds', () => {
  for (let n = 1; n <= 4; n++)
    for (let c = 2; c <= 6; c++)
      for (let k = 2; k <= 6; k++) {
        const { moves, kernels, finish } = schedule(n, c, k, 'Pipeline');
        assert.equal(schedule(n, c, k, 'Serial').finish, n * (c + k));
        assert.equal(finish, c + k + (n - 1) * Math.max(c, k));
        for (let i = 0; i < n; i++) {
          assert.ok(kernels[i].start >= moves[i].end);
          if (i > 0) {
            assert.ok(moves[i].start >= moves[i - 1].end);
            assert.ok(kernels[i].start >= kernels[i - 1].end);
          }
          if (i > 1) assert.ok(moves[i].start >= kernels[i - 2].end);
        }
      }
});
