import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placement, pipeline, route, handoff } from './model.ts';
test('one full-duplex exchange per shard pair and job', () => {
  assert.equal(placement(1, 10).shards, 4.9);
  assert.equal(placement(3, 10).replicas, 16);
  assert.equal(placement(4, 10).replicas, 16);
  assert.ok(placement(2, 100).shards > 8);
  assert.ok(placement(1, 1).shards > 8);
});
test('pipeline stages respect all dependencies and drain', () => {
  assert.deepEqual(pipeline(2, 2).rows, [
    [0, 1, -1],
    [-1, 0, 1],
  ]);
  assert.equal(pipeline(4, 1).empty, 12);
  for (let s = 2; s <= 4; s++)
    for (let b = 1; b <= 6; b++) {
      const { ticks, rows, empty } = pipeline(s, b);
      assert.equal(rows.flat().filter((v) => v === -1).length, empty);
      assert.equal(rows.at(-1)[ticks - 1], b - 1);
      rows.forEach((row, i) => {
        assert.deepEqual(
          row.filter((v) => v >= 0),
          Array.from({ length: b }, (_, j) => j),
        );
        if (i)
          row.forEach((v, t) => {
            if (v >= 0) assert.equal(v, rows[i - 1][t - 1]);
          });
      });
    }
});
test('all expert tokens conserved including total skew', () => {
  assert.equal(route(8).idle, 0);
  assert.equal(route(16).idle, 16);
  assert.equal(route(0).remote, 8);
  assert.equal(route(1).remote, 7);
  for (let a = 0; a <= 16; a++) {
    const r = route(a);
    assert.equal(r.arrivals[0].length, a);
    assert.equal(r.arrivals[1].length, 16 - a);
    assert.deepEqual(r.arrivals.flat(), r.tokens);
    assert.equal(r.ticks * 2 - r.idle, 16);
  }
});
test('binary KV units, decimal link, 3 ms decode on both workers', () => {
  const x = handoff(1024, 10, 10);
  assert.equal(x.bytes, 134217728);
  assert.ok(Math.abs(x.transfer - 13.6217728) < 1e-9);
  assert.equal(x.local, 13);
  assert.ok(x.split > x.local);
  assert.ok(handoff(1024, 50, 10).split < x.local);
  assert.ok(handoff(8192, 100, 0).split > 3);
});
