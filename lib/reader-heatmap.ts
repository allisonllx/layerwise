export { heatmapScale } from './heatmap';

// Use the same scale for every row. The palette keeps even the strongest
// fills light enough to read the numbers in the reader's ink color.
export function heatmapCell(
  value: number,
  scale: number,
  probabilities: boolean,
  dimmed = false,
) {
  const end =
    probabilities || value >= 0 ? 'var(--positive)' : 'var(--negative)';
  const amount = Math.min(100, (100 * Math.abs(value)) / scale);
  return {
    color:
      'color-mix(in srgb, ' + end + ' ' + amount.toFixed(2) + '%, var(--zero))',
    opacity: dimmed ? 0.2 : 1,
  };
}
