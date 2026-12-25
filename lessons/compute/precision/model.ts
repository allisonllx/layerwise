// Each full warp-level matrix multiply adds 16 terms to 256 dot products.
export function tileWork(k: number) {
  const count = Math.ceil(k / 16);
  const widths = Array.from({ length: count }, (_, i) =>
    Math.min(16, k - i * 16),
  );
  const useful = 256 * k;
  const total = 4096 * count;
  return { widths, useful, total, padding: total - useful };
}

function nearestEven(x: number) {
  const lower = Math.floor(x);
  return x - lower === 0.5 && lower % 2 === 0 ? lower : Math.round(x);
}

// For a finite magnitude the spacing doubles with each power of two,
// except below the smallest normal, where spacing stays constant.
function roundFloat(x: number, fractionBits: number, minExponent: number) {
  const spacing =
    2 **
    (Math.max(minExponent, Math.floor(Math.log2(Math.abs(x)))) - fractionBits);
  return nearestEven(x / spacing) * spacing;
}

export function half(x: number) {
  if (Math.abs(x) >= 65520) return Math.sign(x) * Infinity;
  return roundFloat(x, 10, -14);
}

export function dotTrace(large: number, smallFirst: boolean) {
  const row = [large, ...Array<number>(15).fill(1)];
  if (smallFirst) row.reverse();
  let exact = 0,
    narrow = 0,
    wide = 0;
  return row.map((term) => {
    const stored = half(term);
    exact += term;
    narrow = half(narrow + stored);
    wide = Math.fround(wide + stored);
    return { term, stored, exact, narrow, wide };
  });
}

export function fp8(x: number) {
  return roundFloat(Math.min(448, Math.max(-448, x)), 3, -6);
}

// Only finite, already rounded E4M3FN values are inspected.
export function fields(x: number) {
  const magnitude = Math.abs(x);
  const exponent = Math.max(0, Math.floor(Math.log2(magnitude)) + 7);
  const fraction =
    magnitude / 2 ** (Math.max(1, exponent) - 10) - (exponent ? 8 : 0);
  return [
    x < 0 || Object.is(x, -0) ? '1' : '0',
    exponent.toString(2).padStart(4, '0'),
    fraction.toString(2).padStart(3, '0'),
  ];
}

export function weights(peak: number) {
  return [-1.25, 0.5, 0.25, -0.125, 1, -0.75, 0.375, peak];
}

export type Format = 'INT4' | 'INT8' | 'FP8';
export const limits = { INT4: 7, INT8: 127, FP8: 448 };

export function encode(
  values: number[],
  format: Format,
  groupSize: number,
  fixedScale?: number,
) {
  const limit = limits[format];
  const scales: number[] = [];
  const rows = values.map((input, index) => {
    if (index % groupSize === 0) {
      const peak = Math.max(
        ...values.slice(index, index + groupSize).map(Math.abs),
      );
      scales.push(Math.fround(fixedScale ?? (peak === 0 ? 1 : peak / limit)));
    }
    const scale = scales[scales.length - 1];
    const normalized = input / scale;
    const rounded =
      format === 'FP8' ? fp8(normalized) : nearestEven(normalized);
    const code =
      format === 'FP8'
        ? rounded
        : Math.max(-limit, Math.min(limit, rounded)) || 0;
    const restored = code * scale;
    return {
      input,
      scale,
      code,
      restored,
      error: Math.abs(input - restored),
      clipped: rounded !== code,
    };
  });
  const payload = format === 'INT4' ? Math.ceil(rows.length / 2) : rows.length;
  const error = rows.reduce((sum, row) => sum + row.error, 0) / rows.length;
  return { scales, rows, error, payload, bytes: payload + 4 * scales.length };
}

export const formats = {
  FP32: { e: 8, f: 23, max: (2 - 2 ** -23) * 2 ** 127 },
  FP16: { e: 5, f: 10, max: 65504 },
  BF16: { e: 8, f: 7, max: (2 - 2 ** -7) * 2 ** 127 },
  E4M3FN: { e: 4, f: 3, max: 448 },
  E5M2: { e: 5, f: 2, max: 57344 },
  E2M1: { e: 2, f: 1, max: 6 },
} as const;
export type FloatKind = keyof typeof formats;

// Teaching casts use the nearest finite code with an explicit overflow flag.
// This differs from e.g. IEEE infinity on overflow. The presets are exact binary inputs.
export function inspectFloat(input: number, format: FloatKind) {
  const { e, f, max } = formats[format],
    bias = 2 ** (e - 1) - 1;
  const mag = Math.abs(input);
  const rounded = roundFloat(mag, f, 1 - bias);
  const stored = Math.min(max, rounded);
  const exp = Math.max(1 - bias, Math.floor(Math.log2(stored)));
  const normal = stored >= 2 ** (1 - bias);
  const step = 2 ** (exp - f);
  const mantissa = stored / step - (normal ? 2 ** f : 0);
  const sign = Number(input < 0 || Object.is(input, -0));
  const bits = [
    String(sign),
    (normal ? exp + bias : 0).toString(2).padStart(e, '0'),
    mantissa.toString(2).padStart(f, '0'),
  ];
  return {
    bits,
    sign,
    exp,
    bias,
    f,
    e,
    max,
    step,
    normal,
    mantissa,
    clipped: rounded > max,
    value: sign ? -stored : stored,
  };
}

// Explicit round-up scale convention, on 32 finite weights.
// Each block is stored as one shared power of two and 32 mini-floats.
export function microBlock(values: number[], kind: 'E4M3FN' | 'E2M1') {
  if (values.length !== 32 || !values.every(Number.isFinite))
    throw RangeError('Expected 32 finite weights');
  const peak = Math.max(...values.map(Math.abs));
  const exponent =
    peak === 0
      ? 0
      : Math.min(
          127,
          Math.max(-127, Math.ceil(Math.log2(peak / formats[kind].max))),
        );
  const scale = 2 ** exponent;
  const rows = values.map((x) => {
    const code = inspectFloat(x / scale, kind).value;
    return { x, code, restored: code * scale };
  });
  return {
    rows,
    exponent,
    scale,
    peak,
    bytes: 1 + (kind === 'E2M1' ? 16 : 32),
    lost: rows.filter((r) => r.x !== 0 && r.code === 0).length,
  };
}
