import test from 'node:test';
import assert from 'node:assert/strict';
import {
  tileWork,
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
