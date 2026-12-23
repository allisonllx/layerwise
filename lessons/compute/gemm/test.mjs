import test from 'node:test';
import assert from 'node:assert/strict';
import { dot, traffic, resources, shapes, compare } from './model.ts';
test('matrix product and partial sum', () => {
  assert.deepEqual(
    [0, 1, 2].map((i) => [0, 1, 2].map((j) => dot(i, j).sum)),
    [
      [4, 13, 7],
      [4, 4, 1],
      [7, 10, 4],
    ],
  );
  assert.deepEqual(
    [0, 1, 2, 3].map((t) => dot(0, 1, t).sum),
    [0, 1, 7, 13],
  );
});
test('two-by-two reuse, partial loads and masked stores', () => {
  const t = { h: 2, w: 2, depth: 2 };
  const r = traffic({ m: 4, n: 4, k: 4 }, t);
  assert.equal(r.reads, 64);
  assert.equal(r.bytes, 192);
  assert.equal(r.issued, 128);
  const edge = traffic({ m: 3, n: 5, k: 3 }, t);
  assert.equal(edge.reads, 27 + 30);
  assert.equal(edge.bytes, 174);
  assert.equal(edge.useful, 90);
  assert.equal(edge.issued, 192);
  assert.equal(traffic({ m: 1, n: 1, k: 1 }, t).bytes, 8);
});
test('one extra buffer can rule out a tile', () => {
  const t = { h: 128, w: 128, depth: 128 };
  assert.equal(resources(t, 1).shared, 64);
  assert.equal(resources(t, 1).blocks, 1);
  assert.equal(resources(t, 2).blocks, 0);
  assert.equal(resources({ ...t, depth: 16 }, 1).blocks, 3);
});
test('exact square bounds and exhaustive search invariants', () => {
  const c = compare(shapes.Square, 32, 1, 64, 1)[8];
  assert.equal(c.time, 37.748736);
  assert.equal(c.occupancy, 12 / 64);
  for (const shape of Object.values(shapes))
    for (const depth of [16, 32, 64, 128])
      for (const b of [1, 2])
        for (const peak of [16, 64, 128])
          for (const bw of [1, 2, 4]) {
            const rows = compare(shape, depth, b, peak, bw);
            assert.equal(rows.length, 9);
            assert.ok(rows.some((r) => r.time !== null));
            for (const r of rows) {
              assert.ok(r.issued >= r.useful && r.occupancy <= 1);
              assert.ok(
                r.blocks * r.registers * 128 <= 65536 &&
                  r.blocks * r.shared <= 64,
              );
              assert.equal(r.time === null, !r.blocks);
              if (r.time !== null)
                assert.ok(r.time >= r.math && r.time >= r.memory);
            }
          }
});
