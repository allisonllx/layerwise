export const prompts = ['2 + 2 =', '2 + 3 ='] as const;
export type Prompt = (typeof prompts)[number];

// Two logits [w*x + b, 0], one target position per record.
export function example(prompt: Prompt, w: number, b: number) {
  const y = prompt === prompts[0] ? 1 : 0;
  const x = 2 * y - 1;
  const z = w * x + b;
  const p = 1 / (1 + Math.exp(-z));
  const signed = y ? -z : z;
  const loss = Math.max(0, signed) + Math.log1p(Math.exp(-Math.abs(signed)));
  const dz = p - y;
  return {
    prompt,
    x,
    y,
    target: y ? 4 : 5,
    z,
    p,
    loss,
    dz,
    dw: x * dz,
    db: dz,
  };
}

export function update(prompt: Prompt, w: number, b: number, rate: number) {
  const before = example(prompt, w, b);
  const weight = w - rate * before.dw;
  const bias = b - rate * before.db;
  return { before, weight, bias, after: example(prompt, weight, bias) };
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
export function batch(b: number, firstCount = 2) {
  const samples = Array.from({ length: 4 }, (_, i) =>
    example(prompts[i < firstCount ? 0 : 1], 1, b),
  );
  return {
    samples,
    loss: mean(samples.map((s) => s.loss)),
    gradient: mean(samples.map((s) => s.db)),
  };
}

export function split(
  firstCount: number,
  chunk: number,
  rate: number,
  accumulate: boolean,
) {
  let b = -1,
    total = 0;
  const { samples, gradient } = batch(b, firstCount);
  const pieces = [];
  for (let i = 0; i < samples.length; i += chunk) {
    const rows = samples
      .slice(i, i + chunk)
      .map((s) => example(s.prompt, 1, b));
    const sum = rows.reduce((a, s) => a + s.db, 0);
    total += sum;
    const end = i + rows.length === samples.length;
    const g = accumulate
      ? end
        ? total / samples.length
        : null
      : sum / rows.length;
    const next = g === null ? b : b - rate * g;
    pieces.push({
      targets: rows.map((s) => s.target),
      b,
      mean: sum / rows.length,
      next,
      g,
    });
    b = next;
  }
  return { pieces, b, oneStep: -1 - rate * gradient, gradient };
}

export type Method = 'SGD' | 'Momentum' | 'AdamW' | 'Lion';
export const initial = { b: -1, m: 0, v: 0, t: 0 };
export function advance(
  state: typeof initial,
  g: number,
  method: Method,
  rate: number,
  decay = 0,
) {
  const { b } = state,
    t = state.t + 1;
  let m = 0,
    v = 0,
    direction = g;
  let correctedMean = 0,
    correctedSquare = 0;
  if (method === 'Momentum') {
    m = 0.8 * state.m + g;
    direction = m;
  } else if (method === 'AdamW') {
    m = 0.9 * state.m + 0.1 * g;
    v = 0.999 * state.v + 0.001 * g * g;
    correctedMean = m / (1 - 0.9 ** t);
    correctedSquare = v / (1 - 0.999 ** t);
    direction = correctedMean / (Math.sqrt(correctedSquare) + 1e-8);
  } else if (method === 'Lion') {
    direction = Math.sign(0.9 * state.m + 0.1 * g);
    m = 0.99 * state.m + 0.01 * g;
  }
  const shrink =
    method === 'AdamW' || method === 'Lion' ? -rate * decay * b : 0;
  const change = -rate * direction;
  return {
    b: b + shrink + change,
    m,
    v,
    t,
    direction,
    change,
    shrink,
    correctedMean,
    correctedSquare,
  };
}

export function train(method: Method, rate: number, decay = 0, steps = 12) {
  let state = initial;
  return Array.from({ length: steps }, () => {
    const { gradient, loss } = batch(state.b);
    const before = state.b;
    const next = advance(state, gradient, method, rate, decay);
    state = next;
    return { ...next, before, gradient, loss, after: batch(next.b).loss };
  });
}

// Three fixed shuffles of two 4s and two 5s. Both tracks evaluate the
// mean of all four after every step, including the one-record updates.
const sequence = [4, 5, 4, 5, 4, 4, 5, 5, 5, 4, 5, 4];
export function trajectory(rate: number, oneAtATime: boolean) {
  let b = -1;
  return sequence.map((target) => {
    const all = batch(b);
    const sample = example(prompts[target === 4 ? 0 : 1], 1, b);
    const gradient = oneAtATime ? sample.db : all.gradient;
    const before = b;
    b -= rate * gradient;
    return {
      before,
      b,
      loss: all.loss,
      after: batch(b).loss,
      gradient,
      target: oneAtATime ? target : null,
    };
  });
}

// One learned feature feeds both token scores. Parameters are named after
// the arrows in the lesson. The prompt tag is supplied, never trained.
export type Tutor = {
  a: number;
  c: number;
  u: number;
  b4: number;
  v: number;
  b5: number;
};
export const initialTutor: Tutor = { a: 1, c: 0, u: 2, b4: -1, v: 1, b5: 0 };
export const parameters = ['a', 'c', 'u', 'b4', 'v', 'b5'] as const;

export function forward(prompt: Prompt, t: Tutor) {
  const x = prompt === prompts[0] ? 1 : -1;
  const target = prompt === prompts[0] ? 4 : 5;
  const s = t.a * x + t.c;
  const h = Math.max(0, s);
  const four = t.u * h + t.b4;
  const five = t.v * h + t.b5;
  const gap = four - five;
  const p4 = 1 / (1 + Math.exp(-gap));
  const errorGap = target === 4 ? -gap : gap;
  const loss =
    Math.max(0, errorGap) + Math.log1p(Math.exp(-Math.abs(errorGap)));
  return { prompt, x, target, s, h, four, five, gap, p4, loss };
}
export function trace(prompt: Prompt, t: Tutor) {
  const f = forward(prompt, t);
  const d4 = f.p4 - Number(f.target === 4);
  const d5 = -d4;
  const via4 = d4 * t.u,
    via5 = d5 * t.v;
  const dh = via4 + via5;
  // Adopt the usual zero subgradient at the ReLU corner.
  const gate = Number(f.s > 0);
  const ds = gate * dh;
  const gradients: Tutor = {
    a: ds * f.x,
    c: ds,
    u: d4 * f.h,
    b4: d4,
    v: d5 * f.h,
    b5: d5,
  };
  return { ...f, d4, d5, via4, via5, dh, gate, ds, gradients };
}
export function teach(t: Tutor, rate: number, freezeHidden = false) {
  const before = trace(prompts[0], t);
  const next = { ...t };
  for (const key of parameters) {
    if (freezeHidden && (key === 'a' || key === 'c')) continue;
    next[key] -= rate * before.gradients[key];
  }
  return {
    before,
    next,
    after: forward(prompts[0], next),
    other: forward(prompts[1], t),
    otherAfter: forward(prompts[1], next),
  };
}
