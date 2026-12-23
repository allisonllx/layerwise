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
