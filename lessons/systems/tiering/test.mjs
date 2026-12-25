import assert from 'node:assert/strict';
import test from 'node:test';
import { trace, costs, price, traces, paths } from './model.ts';

test('LRU moves every hit to the front; a miss only evicts when full', () => {
  const events = trace(traces.Returning, 2);
  assert.deepEqual(
    events.map((r) => r.cache.join('')),
    ['A', 'BA', 'AB', 'CA', 'AC', 'BA', 'DB', 'AD', 'BA'],
  );
  assert.equal(events.at(-1).hits, 2);
  assert.equal(events.map((e) => e.evicted || '-').join(''), '---B-CABD');
  assert.equal(trace(traces.Returning, 4).at(-1).hits, 5);
  assert.deepEqual(trace('', 1), []);
  for (const input of [traces.Returning, traces.Unique, 'AAAAA']) {
    for (let capacity = 1; capacity <= 4; capacity++) {
      for (const [i, event] of trace(input, capacity).entries()) {
        const recent = [
          ...new Set(
            input
              .slice(0, i + 1)
              .split('')
              .reverse(),
          ),
        ].slice(0, capacity);
        assert.deepEqual(event.cache, recent);
        assert.equal(
          event.hit,
          recent[0] === input[i] &&
            [...new Set(input.slice(0, i).split('').reverse())]
              .slice(0, capacity)
              .includes(input[i]),
        );
      }
    }
  }
});

test('times include a fixed setup on each link, binary byte conversion and prefill', () => {
  assert.deepEqual(costs(512, 16), {
    mib: 64,
    host: 4.10625,
    storage: 16.625,
    rebuild: 20,
  });
  assert.equal(costs(16, 64).host, 0.230517578125);
  assert.equal(costs(2048, 2).host, 125.2);
  assert.ok(costs(16, 4).host > costs(16, 4).rebuild);
  assert.ok(costs(512, 4).host < costs(512, 4).rebuild);
  assert.ok(costs(2048, 2).host > costs(2048, 2).rebuild);
});

test('a retained backing copy avoids paying twice for the same eviction', () => {
  const events = trace(traces.Returning, 2);
  const discard = price(events, 'Discard', 16),
    host = price(events, 'Host', 16),
    storage = price(events, 'Storage', 16);
  assert.equal(discard.total, 140);
  assert.deepEqual([host.reads, host.writes, host.builds], [3, 4, 4]);
  assert.equal(host.total, 80 + 7 * 4.10625);
  assert.ok(Math.abs(storage.total - (80 + 7 * (4.10625 + 16.625))) < 1e-9);
  assert.ok(price(events, 'Host', 2).total > discard.total);
  for (const policy of paths) {
    const allMiss = price(trace(traces.Unique, 2), policy, 32);
    assert.equal(allMiss.reads, 0);
    assert.equal(allMiss.writes, policy === 'Discard' ? 0 : 7);
    assert.equal(allMiss.builds, 9);
    assert.equal(price(trace(traces.Returning, 4), policy, 2).total, 80);
    assert.equal(price(trace('AAAA', 1), policy, 2).total, 20);
  }
});

test('per-request offload costs reconcile with the policy total', () => {
  const events = trace(traces.Returning, 2);
  const { ledger } = price(events, 'Host', 16);
  assert.deepEqual(
    ledger.map((e) => e.action),
    [
      'Build',
      'Build',
      'GPU hit',
      'Build',
      'GPU hit',
      'Read',
      'Build',
      'Read',
      'Read',
    ],
  );
  assert.deepEqual(
    ledger.filter((e) => e.write).map((e) => e.evicted),
    ['B', 'C', 'A', 'D'],
  );
  assert.equal(ledger[7].evicted, 'B');
  assert.equal(ledger[7].cost, 4.10625);
  for (const path of paths)
    for (const sequence of [traces.Returning, traces.Unique, 'AA', ''])
      for (const bandwidth of [2, 16, 32]) {
        const run = price(trace(sequence, 2), path, bandwidth);
        assert.ok(
          Math.abs(
            run.ledger.reduce((total, e) => total + e.cost, 0) - run.total,
          ) < 1e-10,
        );
      }
});
