import test from 'node:test';
import assert from 'node:assert/strict';
import { admission, append, sharing, place, release } from './model.ts';

test('first fit is atomic and uses the earliest suitable addresses', () => {
  assert.deepEqual(place(['', 'X', '', '', ''], 2, true), [2, 3]);
  assert.deepEqual(place(['', 'X', '', '', ''], 2, false), [0, 2]);
  assert.deepEqual(place(['', 'X', '', '', ''], 4, true), []);
  assert.deepEqual(place(['X'], 1, false), []);
  assert.deepEqual(place([], 0, false), []);
  for (let frame = 0; frame <= 3; frame++) {
    for (let n = 1; n <= 5; n++) {
      const run = admission(frame, n);
      assert.equal(run.free, [1, 3, 4, 4][frame]);
      assert.equal(run.longest, [1, 2, 2, 2][frame]);
      assert.equal(run.contiguous.admitted, frame === 3 && n <= 2);
      assert.equal(run.paged.admitted, frame === 3 && n <= 4);
      for (const { slots, admitted } of [run.contiguous, run.paged]) {
        assert.equal(slots.filter((id) => id === 'F').length, admitted ? n : 0);
        assert.equal(
          slots.filter((id) => !id).length,
          run.free - (admitted ? n : 0),
        );
      }
    }
  }
});
test('address lookup across gaps and complete reclamation', () => {
  assert.equal(append(0).address, null);
  for (let n = 1; n <= 8; n++) {
    const { table, pool, address, tail } = append(n);
    assert.equal(new Set(table).size, table.length);
    assert.deepEqual(table, [1, 2, 5, 7].slice(0, Math.ceil(n / 2)));
    assert.equal(
      address.physical * 2 + address.offset,
      [2, 3, 4, 5, 10, 11, 14, 15][n - 1],
    );
    assert.equal(tail, n % 2);
    assert.deepEqual(release(pool, 'F'), append(0).pool);
    assert.equal(table.length * 2, n + tail);
  }
  assert.deepEqual(append(9).pool, append(0).pool);
  assert.deepEqual(append(9).table, []);
});
test('shared full blocks survive either private tail and first release', () => {
  for (const [word, match] of [
    ['cat', 1],
    ['warm', 5],
    ['rug', 7],
  ]) {
    for (const size of [1, 2, 4]) {
      for (const ended of [true, false]) {
        const r = sharing(word, size, ended);
        assert.equal(r.common, match);
        assert.equal(r.shared * size, match - (match % size));
        assert.equal(r.refs.reduce((a, b) => a + b, 0) * size, ended ? 8 : 16);
        assert.equal(
          r.refs.filter((n) => n === 2).length,
          ended ? 0 : r.shared,
        );
        assert.equal(r.saved, ended ? 0 : r.shared);
        assert.equal(r.used * size, ended ? 8 : 16 - (match - (match % size)));
        assert.ok(r.second.every((id) => r.refs[id] >= 1));
      }
    }
  }
});
