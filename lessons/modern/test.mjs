import test from 'node:test';
import assert from 'node:assert/strict';
import {
  expertCost,
  rotate,
  sinusoid,
  dot,
  relative,
  bands,
  retained,
  kv,
  latentScores,
  mask,
  reach,
  sparse,
  linear,
  delta,
  norm,
  swiglu,
  route,
  capacity,
  depth,
  streams,
  balance,
} from './model.ts';
test('latent expert exchange counts both directions but projects once per token', () => {
  const r = expertCost(4096, 1024, 2048, 2);
  assert.deepEqual(r, {
    plainBytes: 32768,
    latentBytes: 16384,
    plainMacs: 25165824,
    latentMacs: 29360128,
  });
  const many = expertCost(4096, 1024, 2048, 8);
  assert.ok(many.latentMacs < many.plainMacs);
});
function close(x, y) {
  assert.ok(Math.abs(x - y) < 1e-9, x + ' ≠ ' + y);
}
function vector(x, y) {
  assert.equal(x.length, y.length);
  x.forEach((v, i) => close(v, y[i]));
}
test('absolute pairs and a tie at the exact distance penalty', () => {
  vector(sinusoid(0), [0, 1, 0, 1, 0, 1, 0, 1]);
  vector(sinusoid(Math.PI / 2, 2), [1, 0]);
  const w = relative([2, 0, 0, 1, 0], 1 / 3);
  close(w[0], w[3]);
  assert.ok(relative([1, 1], 1)[1] > 0.7);
});
test('RoPE agrees with an expanded cross term for any common shift', () => {
  // q=(2,1) k=(-1,3). dot=1. (Jq) dot k = 7.
  for (const start of [0, 1, 17, 10000])
    for (const gap of [0, 1, 3, 8, 12])
      for (const omega of [Math.PI / 6, 0.01, 1]) {
        const a = rotate([2, 1], (start + gap) * omega),
          b = rotate([-1, 3], start * omega);
        close(dot(a, a), 5);
        close(dot(b, b), 10);
        close(dot(a, b), Math.cos(gap * omega) + 7 * Math.sin(gap * omega));
      }
});
test('fixed NTK base, PI endpoints, continuous YaRN ramp and retained prefix', () => {
  const high = bands(0, 8),
    low = bands(3, 8);
  close(high.ntk, 1);
  close(high.pi, 0.125);
  close(high.yarn, 1);
  close(low.ntk, 0.001 / 8);
  close(low.yarn, low.pi);
  close(bands(1, 8).ntk, 0.05);
  close(bands(0, 4, 8, 16.5 * 2 * Math.PI).yarn, 0.625);
  assert.deepEqual(
    [0, 3, 4, 8].map((p) => retained(p, 4, 4)),
    [0, 3, 1, 2],
  );
});
test('head grouping and KV bytes for K and V versus a latent and one rotary key', () => {
  const r = kv(8, 2, 4096, 128, 32, 128, 64);
  assert.deepEqual(r.mapping, [0, 0, 0, 0, 1, 1, 1, 1]);
  assert.equal(r.mha, 512 * 2 ** 20);
  assert.equal(r.grouped, 128 * 2 ** 20);
  assert.equal(r.mla, 48 * 2 ** 20);
  assert.equal(kv(8, 1, 4096, 128, 32, 128, 64).grouped, 64 * 2 ** 20);
  assert.throws(() => kv(8, 3, 8, 4, 1, 1, 1), RangeError);
});
test('rectangular MLA projection can be folded into a query', () => {
  const r = latentScores(
    [1, -1, 2],
    [
      [1, 2],
      [0, -1],
      [1, 0],
    ],
    [2, 1],
  );
  assert.deepEqual(r.key, [4, -1, 2]);
  assert.deepEqual(r.absorbed, [3, 3]);
  assert.equal(r.expanded, 9);
  assert.equal(r.compressed, 9);
});
test('sliding masks, retained keys and composed reach obey causality', () => {
  assert.deepEqual(mask(5, 2, 1)[3], [true, false, true, true, false]);
  const a = reach(12, [3, 3, 3]);
  assert.deepEqual(
    a.history.map((r) => r.filter(Boolean).length),
    [1, 3, 5, 7],
  );
  assert.equal(a.edges, 99);
  assert.deepEqual(reach(12, [1, 1, 12]).history[3], Array(12).fill(true));
  assert.equal(reach(12, [12]).edges, 78);
});
test('mean retrieval can miss the highest score', () => {
  const keys = [[4], [-4], [2], [1], [0], [1]];
  const r = sparse(keys, [1], 1);
  assert.deepEqual(r.pools, [0, 1.5, 0.5]);
  assert.deepEqual(r.ids, [1]);
  assert.equal(r.best, 0);
  keys[1] = [0];
  assert.deepEqual(sparse(keys, [1], 1).ids, [0]);
});
test('linear state matches explicit pair weighting, including zero mass', () => {
  const r = linear(
    [
      [1, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ],
    [2, 8, 6, 3],
    [0.25, 0.75],
  );
  vector(r.state, [11, 11]);
  vector(r.normalizer, [3, 2]);
  close(r.output, (0.5 + 6 + 1.5 + 3) / 2.25);
  assert.equal(linear([[1, 0]], [2], [0, 1]).output, null);
});
test('gated delta fades before correcting, KDA preserves independent channels', () => {
  vector(delta([2, 8], [1, 0], 6, 0.5, [0.5, 0.5]).next, [3.5, 4]);
  vector(delta([2, 8], [1, 0], 6, 1, [0, 1]).next, [6, 8]);
  const r = delta([2, 8], [0.6, 0.8], 6, 0.5, [1, 0.5]);
  // F=[2,4], prediction=4.4, residual=1.6
  vector(r.next, [2.48, 4.64]);
  close(r.after, 5.2);
  close(delta([2, 8], [0.6, 0.8], 6, 1, [1, 1]).after, 6);
});
test('normalisation and signed SwiGLU with explicit matrices', () => {
  vector(norm([3, 4], false, 0), [3 / Math.sqrt(12.5), 4 / Math.sqrt(12.5)]);
  vector(norm([3, 4], true, 0), [-1, 1]);
  vector(norm([0, 0]), [0, 0]);
  const h = swiglu(
    [-1, 2],
    [
      [1, 0],
      [0, 1],
    ],
    [
      [1, 1],
      [1, -1],
    ],
    [
      [1, 1],
      [1, -1],
    ],
  );
  vector(h.product, [-0.26894142137, -5.28478246787]);
  vector(h.out, [-5.55372388924, 5.0158410465]);
});
test('selection bias leaves combination affinities alone, including ties', () => {
  const r = route([Math.log(4), Math.log(2), 0], 2, [-0.5, 0, 0]);
  assert.deepEqual(r.selected, [1, 2]);
  vector(r.weights, [0, 2 / 3, 1 / 3]);
  assert.deepEqual(route([1, 1, 1], 1).selected, [0]);
  vector(route([1000, 1000], 2).weights, [0.5, 0.5]);
  assert.deepEqual(capacity(8, 1, 2, 10, 20), { stored: 110, active: 50 });
});
test('depth scores use normalised keys, raw values, partial blocks and a separate embedding', () => {
  const rows = [
    [1, 0],
    [0, 1],
    [3, 0],
    [-1, 0],
  ];
  vector(depth(rows, [0, 0]).out, [0.75, 0.25]);
  const b = depth(rows, [0, 0], 2);
  assert.deepEqual(b.groups, [
    [1, 0],
    [3, 1],
    [-1, 0],
  ]);
  vector(b.out, [1, 1 / 3]);
  const u = depth(
    [
      [1, 0],
      [0, 2],
    ],
    [1, 0],
  );
  const w = 1 / (1 + Math.exp(-1 / Math.sqrt(0.500001)));
  vector(u.out, [w, 2 * (1 - w)]);
});
test('positive 2×2 scaling preserves both sums and repeated mixing preserves the mean', () => {
  const raw = [
      [2, 1],
      [1, 2],
    ],
    m = balance(raw);
  vector(m[0], [2 / 3, 1 / 3]);
  vector(streams([1, 2], raw, 2), [13, 14]);
  for (const a of [0.25, 1, 2]) {
    const b = balance([
      [a, 0.5],
      [0.25, 1],
    ]);
    for (const row of b) close(row[0] + row[1], 1);
    close(b[0][0] + b[1][0], 1);
    const y = streams([1, 2], b, 6);
    close(y[0] + y[1], 3);
    assert.ok(y.every((v) => v >= 1 && v <= 2));
  }
});
