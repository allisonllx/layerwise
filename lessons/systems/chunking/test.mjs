import { run } from './model.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
test('12 prompt tokens then 6 decodes, charging 2 per launch', () => {
  const r = run(12, 4, 'Whole prompt');
  assert.equal(r.ttft, 14);
  assert.equal(r.gap, 17);
  assert.equal(r.duration, 32);
  assert.equal(r.rate, 218.75);
});
test('four mixed steps then two decode-only steps', () => {
  const r = run(12, 4, 'Decode first');
  assert.deepEqual(
    r.calls.map((c) => c.prompt),
    [3, 3, 3, 3, 0, 0],
  );
  assert.equal(r.ttft, 24);
  assert.equal(r.gap, 6);
  assert.equal(r.duration, 30);
});
test('one-token budget forces complete serialization', () => {
  const a = run(12, 1, 'Decode first'),
    b = run(12, 1, 'Prompt first');
  assert.deepEqual([a.gap, b.gap, a.ttft, b.ttft], [3, 39, 54, 36]);
  assert.equal(a.rate, b.rate);
  assert.throws(() => run(12, 0, 'Decode first'), RangeError);
});
test('conserve prompt, outputs, time and limits', () => {
  for (const p of ['Whole prompt', 'Decode first', 'Prompt first'])
    for (let n = 1; n <= 24; n++)
      for (let b = 1; b <= 14; b++) {
        const { calls, ttft, gap, duration } = run(n, b, p);
        const times = [0];
        let now = 0,
          remaining = n,
          emitted = 0;
        for (const c of calls) {
          assert.equal(c.start, now);
          assert.ok(c.prompt >= 0 && c.decode <= 1 && c.decode >= 0);
          if (p !== 'Whole prompt') assert.ok(c.prompt + c.decode <= b);
          if (c.decode) times.push(c.end);
          now += 2 + c.prompt + c.decode;
          assert.equal(c.end, now);
          remaining -= c.prompt;
          if (c.first) {
            emitted++;
            assert.equal(remaining, 0);
            assert.equal(ttft, now);
          }
        }
        assert.equal(emitted, 1);
        assert.equal(remaining, 0);
        assert.equal(times.length, 7);
        assert.equal(
          gap,
          Math.max(...times.slice(1).map((t, i) => t - times[i])),
        );
        assert.equal(duration, n + 6 + 2 * calls.length);
      }
});
