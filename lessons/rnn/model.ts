// One ReLU unit. The input weight is 1, the bias is 0 and each pot starts dry.
export const pots = {
  Monday: [4, 0, 0],
  Tuesday: [0, 4, 0],
} as const;

export function update(previous: number, input: number, weight: number) {
  const carried = weight * previous;
  const sum = carried + input;
  return { previous, input, carried, sum, state: Math.max(0, sum) };
}

export function run(inputs: readonly number[], weight = 0.5) {
  let state = 0;
  return inputs.map((input) => {
    const step = update(state, input, weight);
    state = step.state;
    return step;
  });
}

export function readout(state: number, scale = 2) {
  return scale * state;
}

// Only the final reading is supervised. Accumulate every use of the shared
// weight before changing it. Choose zero as the ReLU derivative at the kink.
export function train(
  inputs: readonly number[],
  weight: number,
  target: number,
) {
  const steps = run(inputs, weight);
  const scale = 2;
  const prediction = readout(steps.at(-1)?.state ?? 0, scale);
  const miss = prediction - target;
  const loss = miss * miss;
  let signal = 2 * miss * scale;
  const backward = steps
    .slice()
    .reverse()
    .map(({ previous, sum }) => {
      const stateGradient = signal;
      const throughRelu = sum > 0 ? signal : 0;
      const contribution = previous * throughRelu;
      signal = throughRelu * weight;
      return { previous, stateGradient, contribution };
    })
    .reverse();
  const gradient = backward.reduce((total, day) => total + day.contribution, 0);
  const nextWeight = weight - gradient / 160;
  return { steps, prediction, miss, loss, backward, gradient, nextWeight };
}

// Follow only the state-to-state path, with the ReLU active throughout.
export function traceSignal(weight: number, days: number) {
  const values = [1];
  for (let i = 0; i < days; i++) values.push(values[i] * weight);
  return values;
}

// Isolate the update gate blend from a GRU. The proposal is supplied by
// the example, instead of calculating a full GRU candidate or reset gate.
export function blend(previous: number, proposal: number, keep: number) {
  const kept = keep * previous;
  const added = (1 - keep) * proposal;
  return { kept, added, state: kept + added };
}
