import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placement, pipeline, pipelineCuts, route, handoff } from './model.ts';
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

test('activation traffic changes the best cut even at fixed compute', () => {
  const plans = pipelineCuts(4, 2, 2);
  // First after layer 3: 6 + (0.1 + 24/2) + 6. Three more sends of 12.1.
  assert.equal(plans[2].first.toFixed(2), '24.10');
  assert.equal(plans[2].finish.toFixed(2), '60.40');
  assert.deepEqual(plans[2].limit, ['Link']);
  // Cutting one layer earlier: 4 + 2.1 + 8, then GPU 1 needs 8 per group.
  assert.equal(plans[1].finish.toFixed(2), '38.10');
  assert.deepEqual(plans[1].limit, ['GPU 1']);
  const winner = (batches, bandwidth, compute) =>
    pipelineCuts(batches, bandwidth, compute).sort(
      (a, b) => a.finish - b.finish,
    )[0].cut;
  assert.equal(winner(1, 2, 2), 1);
  assert.equal(winner(4, 2, 2), 2);
  assert.equal(winner(4, 12, 2), 3);
  assert.equal(winner(4, 4, 4), 3);
  assert.equal(winner(4, 4, 1), 2);
});
test('two-GPU schedules conserve work, respect dependencies and match closed form', () => {
  for (let count = 1; count <= 6; count++)
    for (let link = 1; link <= 12; link++)
      for (let cost = 1; cost <= 4; cost++) {
        for (const { cut, lanes, first, finish, interval } of pipelineCuts(
          count,
          link,
          cost,
        )) {
          const transfer = 0.1 + [1, 4, 24, 6, 2][cut - 1] / link;
          const slow = Math.max(cut * cost, transfer, (6 - cut) * cost);
          assert.equal(interval, slow);
          assert.ok(Math.abs(first - (6 * cost + transfer)) < 1e-9);
          assert.ok(
            Math.abs(finish - (6 * cost + transfer + (count - 1) * slow)) <
              1e-9,
          );
          lanes.forEach(({ slots, duration }, lane) => {
            assert.equal(slots.length, count);
            slots.forEach(({ start, end }, j) => {
              assert.ok(start >= 0 && end <= finish);
              assert.ok(Math.abs(end - start - duration) < 1e-9);
              if (j) assert.ok(start >= slots[j - 1].end);
              if (lane) assert.ok(start >= lanes[lane - 1].slots[j].end);
            });
          });
        }
      }
  for (const invalid of [
    [0, 1, 1],
    [7, 1, 1],
    [1, 0, 1],
    [1, 1, -1],
    [1, NaN, 1],
  ]) {
    assert.throws(() => pipelineCuts(...invalid), RangeError);
  }
});
