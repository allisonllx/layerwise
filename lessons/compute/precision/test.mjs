import test from 'node:test';
import assert from 'node:assert/strict';
import {
  tileWork,
  inspectFloat,
  microBlock,
  half,
  dotTrace,
  fp8,
  fields,
  encode,
  weights,
} from './model.ts';

test('one extra term introduces 15 zero products per output', () => {
  assert.deepEqual(tileWork(16), {
    widths: [16],
    useful: 4096,
    total: 4096,
    padding: 0,
  });
  assert.deepEqual(tileWork(17), {
    widths: [16, 1],
    useful: 4352,
    total: 8192,
    padding: 3840,
  });
  for (let k = 1; k <= 48; k++) {
    const work = tileWork(k);
    assert.equal(
      work.widths.reduce((a, b) => a + b),
      k,
    );
    assert.equal(work.useful + work.padding, work.total);
    assert.equal(work.padding, ((16 - (k % 16)) % 16) * 256);
  }
});

test('half rounds subnormal, tie and overflow cases', () => {
  assert.equal(half(2 ** -25), 0);
  assert.equal(half(3 * 2 ** -25), 2 ** -23);
  assert.equal(half(2049), 2048);
  assert.equal(half(2051), 2052);
  assert.equal(half(-65519), -65504);
  assert.equal(half(65520), Infinity);
});

test('addition order and input rounding have distinct effects', () => {
  assert.deepEqual(dotTrace(2048, false).at(-1), {
    term: 1,
    stored: 1,
    exact: 2063,
    narrow: 2048,
    wide: 2063,
  });
  assert.deepEqual(dotTrace(2049, true).at(-1), {
    term: 2049,
    stored: 2048,
    exact: 2064,
    narrow: 2064,
    wide: 2063,
  });
  for (let n = 2046; n <= 2052; n++) {
    for (const last of [true, false]) {
      const trace = dotTrace(n, last);
      assert.equal(trace.length, 16);
      assert.equal(trace.at(-1).exact, n + 15);
      assert.equal(
        trace.at(-1).wide,
        [2046, 2047, 2048, 2048, 2050, 2052, 2052][n - 2046] + 15,
      );
    }
  }
});

test('signed codes use symmetric clipping and round halfway to even', () => {
  const sample = encode([-8, -1.5, -0.5, 0.5, 2.5, 8], 'INT4', 6, 1);
  assert.deepEqual(
    sample.rows.map((r) => r.code),
    [-7, -2, 0, 0, 2, 7],
  );
  assert.deepEqual(
    sample.rows.map((r) => r.clipped),
    [true, false, false, false, false, true],
  );
  assert.equal(sample.error, 4 / 6);
  assert.equal(sample.bytes, 7);
  assert.deepEqual(
    encode([128, -128], 'INT8', 2, 1).rows.map((r) => r.code),
    [127, -127],
  );
});

test('per-group maxima change reconstruction and metadata', () => {
  const row = [-7, 1, 0, 0, 56, 8, 0, 0];
  const packed = encode(row, 'INT4', 8);
  assert.deepEqual(packed.scales, [8]);
  assert.equal(packed.error, 0.25);
  assert.equal(packed.bytes, 8);
  const split = encode(row, 'INT4', 4);
  assert.deepEqual(split.scales, [1, 8]);
  assert.equal(split.error, 0);
  assert.equal(split.bytes, 12);
  const pairs = encode(row, 'INT4', 2);
  assert.deepEqual(pairs.scales, [1, 1, 8, 1]);
  assert.equal(pairs.bytes, 20);
});

test('all finite E4M3FN patterns and signed adjacent midpoints', () => {
  // Decode a table from ONNX bit patterns independently of log-based encoding.
  const positive = Array.from({ length: 127 }, (_, code) => {
    const exponent = code >> 3,
      fraction = code & 7;
    return exponent === 0
      ? fraction / 512
      : (1 + fraction / 8) * 2 ** (exponent - 7);
  });
  for (const sign of [-1, 1]) {
    positive.forEach((x, i) => {
      const signed = x * sign;
      assert.equal(fp8(signed), signed);
      assert.equal(
        parseInt(fields(signed).join(''), 2),
        i + (sign < 0 ? 128 : 0),
      );
      if (i === 126) return;
      const halfway = (x + positive[i + 1]) / 2;
      assert.equal(fp8(sign * halfway), sign * positive[i + (i % 2)]);
    });
  }
  assert.equal(fp8(460), 448);
  assert.equal(fp8(-500), -448);
});

test('same eight-weight calibration can favor either eight-bit format', () => {
  const error = (n, type) => encode(weights(n), type, 8).error;
  assert.ok(error(1, 'INT8') < error(1, 'FP8'));
  assert.ok(error(64, 'INT8') > error(64, 'FP8'));
  for (let n = 1; n <= 128; n++) {
    for (const format of ['FP8', 'INT8', 'INT4']) {
      const data = encode(weights(n), format, 8);
      assert.ok(data.rows.every((r) => Number.isFinite(r.restored)));
      assert.equal(data.bytes, format === 'INT4' ? 8 : 12);
    }
  }
});

test('stored bit fields and spacing match independent binary examples', () => {
  assert.deepEqual(inspectFloat(-1.5, 'FP16').bits, [
    '1',
    '01111',
    '1000000000',
  ]);
  assert.equal(inspectFloat(257, 'BF16').value, 256);
  assert.equal(inspectFloat(257, 'FP16').value, 257);
  assert.equal(inspectFloat(2049, 'FP16').step, 2);
  assert.equal(inspectFloat(65536, 'FP16').clipped, true);
  assert.equal(inspectFloat(65536, 'BF16').value, 65536);
  assert.equal(inspectFloat(1.125, 'E5M2').value, 1);
  assert.equal(inspectFloat(1.125, 'E4M3FN').value, 1.125);
  assert.equal(inspectFloat(131072, 'E5M2').value, 57344);
  for (const x of [0, 1.5, -1.5, 257, 2049, 65536, 0.25, 1 + 2 ** -24]) {
    const buf = new DataView(new ArrayBuffer(4));
    buf.setFloat32(0, x);
    assert.equal(
      inspectFloat(x, 'FP32').bits.join(''),
      buf.getUint32(0).toString(2).padStart(32, '0'),
    );
  }
  for (let code = 0; code < 127; code++) {
    const e = Math.floor(code / 8),
      m = code % 8,
      x = e === 0 ? m / 512 : (1 + m / 8) * 2 ** (e - 7);
    assert.equal(
      inspectFloat(x, 'E4M3FN').bits.join(''),
      code.toString(2).padStart(8, '0'),
    );
  }
});
test('MX uses a single byte for 32 values and discrete jumps when the peak crosses six', () => {
  const block = [...weights(1), ...weights(1), ...weights(1), ...weights(6)];
  const a = microBlock(block, 'E2M1');
  assert.equal(a.scale, 1);
  assert.equal(a.bytes, 17);
  assert.equal(a.rows[1].restored, 0.5);
  block[31] = 7;
  const b = microBlock(block, 'E2M1');
  assert.equal(b.scale, 2);
  assert.equal(b.rows[1].restored, 0);
  assert.equal(b.rows[31].restored, 8);
  const wide = microBlock(block, 'E4M3FN');
  assert.equal(wide.scale, 1 / 64);
  assert.equal(wide.rows[1].restored, 0.5);
  assert.equal(wide.bytes, 33);
  for (let peak = 2; peak <= 48; peak++) {
    block[31] = peak;
    const m = microBlock(block, 'E2M1');
    const grid = [0, 0.5, 1, 1.5, 2, 3, 4, 6].map((x) => x * m.scale);
    for (const { x, restored } of m.rows)
      assert.equal(
        Math.abs(restored - x),
        Math.min(...grid.map((y) => Math.abs(y - Math.abs(x)))),
      );
    assert.ok(m.scale * 6 >= peak && m.scale * 3 < peak);
  }
  assert.equal(microBlock(Array(32).fill(0), 'E2M1').lost, 0);
  assert.throws(() => microBlock([1], 'E2M1'), RangeError);
});
