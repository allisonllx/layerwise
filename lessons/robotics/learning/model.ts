// Lateral errors in centimetres. Each command also advances x by 25 cm.
export type Example = { y: number; a: number };
export const moves = 8;

function teacher(y: number): Example {
  return { y, a: Math.max(-4, Math.min(4, -y)) };
}

export const straight = [teacher(0)];
export const recovery = [...straight, ...[2, -2, 4, -4].map(teacher)];

// One-nearest-neighbour regression. Keep the earlier example on a tie.
function predict(data: Example[], y: number) {
  return data.reduce((best, row) =>
    Math.abs(y - row.y) < Math.abs(y - best.y) ? row : best,
  );
}

export function drive(data: Example[], drift: number) {
  let y = 0;
  const path = [y];
  const steps = Array.from({ length: moves }, () => {
    const row = predict(data, y);
    const next = y + row.a + drift;
    const step = { y, row, next };
    y = next;
    path.push(y);
    return step;
  });
  const mae =
    data.reduce(
      (sum, row) => sum + Math.abs(predict(data, row.y).a - row.a),
      0,
    ) / data.length;
  return { steps, path, mae };
}

// Expert labels states after a pure learner rollout, without changing that rollout.
export function aggregate(rounds: number) {
  let data = straight;
  for (const drift of [2, -2].slice(0, rounds)) {
    const { steps } = drive(data, drift);
    data = data.concat(steps.map(({ y }) => teacher(y)));
  }
  return data;
}

// Each synthetic "chunk" holds the just-observed absolute target for 3 ticks.
// Rows are forecasts and columns are action times. null means no forecast.
export function ensemble(glitch: boolean, decay: number) {
  const rows = Array.from({ length: 6 }, (_, i) =>
    Array.from({ length: 6 }, (_, t) => {
      if (i > t || t >= i + 3) return null;
      return i === 2 || (i > 2 && !glitch) ? -4 : 0;
    }),
  );
  return rows.map((row, t) => {
    const votes = rows.map((r) => r[t]).filter((v) => v !== null);
    const weights = votes.map((_, i) => Math.exp(-decay * i));
    const total = weights.reduce((a, b) => a + b, 0);
    const command =
      votes.reduce<number>((sum, v, i) => sum + v * weights[i], 0) / total;
    return { row, votes, weights: weights.map((w) => w / total), command };
  });
}

// A two-action fork followed by forced moves. Each move costs one point.
// A stop before the trolley or successful delivery terminates an episode.
export type Route = 'Gap' | 'Detour';
export const routes: Route[] = ['Gap', 'Detour'];
export function trip(route: Route, clear: boolean, discount = 1) {
  const steps = route === 'Gap' ? 2 : 4;
  const delivered = route === 'Detour' || clear;
  const rewards = Array.from({ length: steps }, (_, i) =>
    i === steps - 1 && delivered ? 9 : -1,
  );
  const value = rewards.reduceRight<number>((v, r) => r + discount * v, 0);
  return { delivered, rewards, value };
}

// Each non-terminal state after the fork has just one legal action, so its
// state value equals the corresponding action value. A route is acyclic.
// Table entries (route, step) identify state-action pairs unambiguously.
export function learn(probe: boolean, passes: number) {
  const q: Record<Route, number[]> = { Gap: [], Detour: [] };
  type Transition = { reward: number; next: number | null };
  const model: Record<Route, Transition[]> = { Gap: [], Detour: [] };
  const plan: Record<Route, number[]> = { Gap: [], Detour: [] };
  const log: Partial<Record<Route, number[]>> = {};
  let interactions = 0;
  let route: Route = 'Detour';
  for (let pass = 1; pass <= passes; pass++) {
    route = probe && pass >= 5 ? 'Gap' : 'Detour';
    let sample = log[route];
    if (!sample) {
      sample = trip(route, true).rewards;
      log[route] = sample;
      interactions += sample.length;
    }
    sample.forEach((reward, i, chain) => {
      const next = i === chain.length - 1 ? null : i + 1;
      // One forward Q-learning pass (alpha = gamma = 1, zero initial values).
      q[route][i] = reward + (next === null ? 0 : (q[route][next] ?? 0));
      model[route][i] = { reward, next };
    });
    // Exact planning in the observed chain, from the shelf back to the fork.
    for (let i = model[route].length - 1; i >= 0; i--) {
      const { reward, next } = model[route][i];
      plan[route][i] = reward + (next === null ? 0 : plan[route][next]);
    }
  }
  return { route, q, plan, interactions };
}

export const gapWidth = 60;
export const trainingWidth = 50;
export function fits(width: number, shift: number) {
  return width + 2 * Math.abs(shift) <= gapWidth;
}

export function transfer(maxShift: number, width: number, drift: number) {
  const training = Array.from({ length: maxShift + 1 }, (_, d) =>
    trip('Gap', fits(trainingWidth, d)),
  );
  const expected =
    training.reduce((v, trial) => v + trial.value, 0) / training.length;
  const detour = trip('Detour', true);
  const chosen: Route = expected > detour.value ? 'Gap' : 'Detour';
  const clear = fits(width, drift);
  return {
    training,
    expected,
    chosen,
    detour,
    clear,
    actual: trip(chosen, clear),
  };
}
