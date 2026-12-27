// The two rows are always in canoe (target 0), cash (target 1) order.
// A small probe on a frozen feature. Fixed preprocessing uses only the training pair.
export function fitBank(features: readonly [number, number], steps: number) {
  const midpoint = (features[0] + features[1]) / 2;
  const x = features.map((v) => (v - midpoint) * 1000);
  let weight = 0;
  const predict = () => x.map((v) => 1 / (1 + Math.exp(-weight * v)));
  for (let i = 0; i < steps; i++) {
    const p = predict();
    // Mean binary cross-entropy gradient, learning rate 1.
    weight -= (p[0] * x[0] + (p[1] - 1) * x[1]) / 2;
  }
  return { midpoint, x, weight, money: predict() };
}
