/** Pedagogical interpolation only; does not change the model recurrence. */
export function stateMotion(
  before: number,
  kept: number,
  written: number,
  phase: number,
) {
  const ease = (v: number) => {
    const t = Math.max(0, Math.min(1, v));
    return t * t * (3 - 2 * t);
  };
  const shrinking = ease(phase / 0.42);
  const adding = ease((phase - 0.46) / 0.4);
  const retained = before + (kept - before) * shrinking;
  return { retained, adding, current: retained + written * adding };
}
