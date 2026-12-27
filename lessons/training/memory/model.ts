// A layer's backward rule uses its input. Count saved inputs, excluding
// the current output, its adjoint and the parameter gradient accumulator.
const layer = (x: number, w: number) => 0.5 * x * x + w;
export function checkpoints(span: number, w = 0.4) {
  const depth = 8;
  if (![1, 2, 4, 8].includes(span))
    throw new RangeError('Segment must divide 8');
  const live = new Map<number, number>();
  const frames: {
    live: number[];
    phase: 'Forward' | 'Restore' | 'Backward';
    start: number;
    end: number;
    extra: number;
    gradient: number;
    input: number;
    output: number;
    incoming: number;
    outgoing: number;
  }[] = [];
  let extra = 0,
    gradient = 0,
    x = 1;
  let adjoint = 1;
  function record(
    phase: (typeof frames)[number]['phase'],
    start: number,
    input: number,
    end = start,
  ) {
    frames.push({
      live: [...live.keys()],
      phase,
      start,
      end,
      extra,
      gradient,
      input,
      output: layer(input, w),
      incoming: adjoint,
      outgoing: adjoint * input,
    });
  }
  for (let i = 0; i < depth; i++) {
    if (i % span === 0) live.set(i, x);
    record('Forward', i, x);
    x = layer(x, w);
  }
  for (let start = depth - span; start >= 0; start -= span) {
    let value = live.get(start)!;
    for (let i = start + 1; i < start + span; i++) {
      value = layer(value, w);
      live.set(i, value);
      extra++;
    }
    if (span > 1)
      record('Restore', start + 1, live.get(start + 1)!, start + span - 1);
    for (let i = start + span - 1; i >= start; i--) {
      gradient += adjoint;
      record('Backward', i, live.get(i)!);
      adjoint *= live.get(i)!;
      live.delete(i);
    }
  }
  return {
    frames,
    peak: Math.max(...frames.map((f) => f.live.length)),
    gradient,
    extra,
    output: x,
  };
}

// One caption, the first image is correct. The encoder is scalar so
// the vector-Jacobian product in a replay is a simple multiplication.
export function contrastive(w: number, rival: number, count: 2 | 4 = 4) {
  const features = [1, -1, rival, 0].slice(0, count);
  const scores = features.map((x) => w * x);
  const maximum = Math.max(...scores);
  const exp = scores.map((s) => Math.exp(s - maximum));
  const total = exp.reduce((s, e) => s + e, 0);
  const probabilities = exp.map((e) => e / total);
  const cache = probabilities.map((p, i) => p - Number(i === 0));
  const full =
    probabilities.reduce((s, p, i) => s + p * features[i], 0) - features[0];
  let replay = 0;
  const steps = cache.map((g, i) => {
    const contribution = g * features[i];
    replay += contribution;
    return { contribution, gradient: replay };
  });
  return {
    features,
    scores,
    probabilities,
    cache,
    loss: -Math.log(probabilities[0]),
    full,
    steps,
  };
}

// A fixed logit for 5 and a single trainable bias for 4. GPU A gets
// examples labelled 4, GPU B examples labelled 5. Both begin at the same bias.
export function replicas(bias: number, examplesB: number, weighted: boolean) {
  const probability = 1 / (1 + Math.exp(-bias));
  const means = [probability - 1, probability];
  const counts = [2, examplesB];
  const total = counts[0] + counts[1];
  const sent = means.map((g, i) =>
    weighted ? (g * 2 * counts[i]) / total : g,
  );
  const gradient = (sent[0] + sent[1]) / 2;
  return {
    probability,
    means,
    counts,
    sent,
    gradient,
    updated: bias - 0.5 * gradient,
  };
}

export const stages = ['DDP', 'ZeRO 1', 'ZeRO 2', 'ZeRO 3'] as const;
// Original ZeRO mixed-precision accounting, decimal GB for a billion parameters.
// With R ranks an ideal ring sends (R-1)/R of a tensor per rank per phase.
export function shards(stage: (typeof stages)[number], ranks: number) {
  const level = stages.indexOf(stage);
  const state = [2, 2, 12].map((gb, i) => gb / (level >= 3 - i ? ranks : 1));
  const partial = (2 * (ranks - 1)) / ranks;
  const sends =
    level === 3
      ? [
          'Gather weights for forward',
          'Gather weights for backward',
          'Reduce and scatter gradients',
        ]
      : level === 0
        ? ['Reduce and scatter gradients', 'Gather averaged gradients']
        : ['Reduce and scatter gradients', 'Gather updated weights'];
  return {
    state,
    total: state.reduce((a, b) => a + b, 0),
    sends,
    partial,
    traffic: partial * sends.length,
  };
}
