import { test } from 'node:test';
import assert from 'node:assert/strict';
import { residence, sectors, roofline } from './model.ts';

test('one SM admits complete blocks until a resource runs out', () => {
  assert.equal(residence(64, 32, 2).occupancy, 0.5);
  assert.equal(residence(128, 32, 4).blocks, 16);
  assert.equal(residence(256, 64, 4).blocks, 4);
  assert.equal(residence(512, 128, 64).blocks, 1);
  for (const t of [64, 128, 256, 512])
    for (let r = 16; r <= 128; r += 8)
      for (let k = 2; k <= 64; k += 2) {
        const { blocks, occupancy } = residence(t, r, k);
        const fits = (b) =>
          b * t <= 2048 && b * k <= 64 && b * t * r <= 65536 && b <= 16;
        assert.ok(fits(blocks) && !fits(blocks + 1) && occupancy <= 1);
      }
});

test('warp load preserves every lane and counts aligned sectors', () => {
  assert.equal(sectors(1, 0).requested, 128);
  assert.equal(sectors(1, 1).requested, 160);
  assert.equal(sectors(8, 7).requested, 1024);
  for (let s = 1; s <= 8; s++)
    for (let o = 0; o < 8; o++) {
      assert.deepEqual(
        sectors(s, o)
          .rows.flatMap(([, words]) => words)
          .filter((l) => l >= 0),
        Array.from({ length: 32 }, (_, i) => i),
      );
    }
});

test('roofline saturates at peak', () => {
  assert.equal(roofline(8, 2).bound, 16);
  assert.equal(roofline(32, 2).bound, 64);
  assert.equal(roofline(128, 2).bound, 64);
  assert.equal(roofline(128, 2).ridge, 32);
});
