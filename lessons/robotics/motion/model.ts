// Distances in metres. Joint angles in degrees, counterclockwise from +x.
export type Point = { x: number; y: number };
const first = 0.6,
  second = 0.4,
  rad = Math.PI / 180;
export const outer = first + second,
  inner = first - second;

export function transform(p: Point, base: Point, heading: number): Point {
  const c = Math.cos(heading * rad),
    s = Math.sin(heading * rad);
  return { x: base.x + c * p.x - s * p.y, y: base.y + s * p.x + c * p.y };
}

export function forward(q1: number, q2: number) {
  const elbow = transform({ x: first, y: 0 }, { x: 0, y: 0 }, q1);
  return { elbow, tip: transform({ x: second, y: 0 }, elbow, q1 + q2) };
}

export function inverse(book: Point, bend: 1 | -1) {
  const r = Math.hypot(book.x, book.y);
  const c = (r * r - first * first - second * second) / (2 * first * second);
  // Outside the annulus, display the closest pose on that ray. At zero
  // all rays tie. Use +x. Snap boundaries to avoid two nearly equal poses.
  const elbow = bend * Math.acos(Math.abs(c) >= 1 - 1e-12 ? Math.sign(c) : c);
  const shoulder =
    (r === 0 ? 0 : Math.atan2(book.y, book.x)) -
    Math.atan2(second * Math.sin(elbow), first + second * Math.cos(elbow));
  return {
    q1: ((shoulder / rad + 540) % 360) - 180,
    q2: elbow / rad,
    reachable: r >= inner - 1e-12 && r <= outer + 1e-12,
    single: Math.abs(Math.sin(elbow)) < 1e-12,
  };
}

// One kilogram, no friction. Exact integration between samples.
export type Cart = { x: number; v: number };
export const dt = 0.1;
export function advance({ x, v }: Cart, force: number): Cart {
  return { x: x + v * dt + 0.5 * force * dt * dt, v: v + force * dt };
}

export type Controller =
  | { kind: 'tracking'; feedback: boolean; push: number }
  | { kind: 'pid'; p: number; i: number; d: number }
  | { kind: 'mpc'; horizon: number; limit: number };

// Exhaustive search of the bounded action tree. Tie order is coast,
// brake, accelerate. Only the first action of a winning plan is used.
export function predict(state: Cart, horizon: number, limit: number) {
  let best = Infinity;
  let action = 0;
  const choices = [0, -limit, limit];
  function visit(cart: Cart, depth: number, cost: number, start: number) {
    if (depth === horizon) {
      if (cost < best - 1e-12) {
        best = cost;
        action = start;
      }
      return;
    }
    for (const u of choices) {
      const next = advance(cart, u);
      visit(next, depth + 1, cost + (1 - next.x) ** 2, depth === 0 ? u : start);
    }
  }
  visit(state, 0, 0, 0);
  return { action, cost: best };
}

export function drive(controller: Controller) {
  let cart = { x: 0, v: 0 },
    integral = 0;
  let reference = { x: controller.kind === 'tracking' ? 0 : 1, v: 0 };
  const trace = [];
  for (let t = 0; t <= 60; t++) {
    const tracking = controller.kind === 'tracking';
    if (tracking && t === 10) cart.v += controller.push;
    const error = reference.x - cart.x;
    const feedforward = tracking && t < 20 ? (t < 10 ? 1 : -1) : 0;
    const limit = controller.kind === 'mpc' ? controller.limit : 2;
    let request: number;
    if (tracking) {
      request =
        feedforward +
        (controller.feedback ? 4 * error + 4 * (reference.v - cart.v) : 0);
    } else if (controller.kind === 'pid') {
      request =
        controller.p * error + controller.i * integral - controller.d * cart.v;
    } else {
      request = predict(cart, controller.horizon, controller.limit).action;
    }
    const force = Math.min(limit, Math.max(-limit, request));
    trace.push({
      ...cart,
      target: reference.x,
      error,
      force,
      request,
      integral,
    });
    integral += error * dt;
    cart = advance(cart, force - (controller.kind === 'pid' ? 0.4 : 0));
    reference = advance(reference, feedforward);
  }
  const peak = Math.max(...trace.map((s) => s.x));
  const brake = trace.slice(0, -1).findIndex((s) => s.force < -1e-9);
  return { trace, overshoot: Math.max(0, peak - 1), brake };
}

// One-dimensional position filter with independent additive variances.
export function correct(
  prediction: number,
  variance: number,
  z: number,
  noise: number,
) {
  const gain = variance / (variance + noise);
  return {
    x: prediction + gain * (z - prediction),
    variance: (1 - gain) * variance,
    gain,
  };
}

export function traverse(slipPercent: number, tagSD: number, gap: boolean) {
  // Fixed synthetic errors in metres. Vary the filter's *assumed* noise
  // without secretly changing the observations it receives.
  const offsets = [
    0, -0.1, 0.2, -0.2, 0.1, 0.12, -0.22, 0.25, -0.12, -0.15, 0.03, 0.09, -0.24,
  ];
  let x = 0,
    variance = 0;
  return offsets.map((offset, t) => {
    const wheel = t * 0.5;
    const truth = wheel * (1 - slipPercent / 100);
    const prediction = x + (t ? 0.5 : 0);
    const prior = variance + (t ? 0.08 ** 2 : 0);
    const tag = !t || (gap && t >= 5 && t <= 8) ? null : truth + offset;
    const posterior =
      tag === null
        ? { x: prediction, variance: prior, gain: 0 }
        : correct(prediction, prior, tag, tagSD ** 2);
    x = posterior.x;
    variance = posterior.variance;
    return { ...posterior, prediction, prior, wheel, truth, tag };
  });
}

// A single measurement update with equal prior particles, then systematic
// resampling at fixed CDF midpoints for replayable results.
export function particles(sd: number, tag: boolean) {
  const count = 25;
  const samples = Array.from({ length: count }, (_, i) => {
    const x = i * 0.25;
    const residual = Math.abs(x - 3) - 1.5;
    const energy = (residual / sd) ** 2 + (tag ? ((x - 4.5) / 0.35) ** 2 : 0);
    return { x, weight: Math.exp(-energy / 2), copies: 0 };
  });
  const total = samples.reduce((sum, p) => sum + p.weight, 0);
  for (const p of samples) p.weight /= total;
  let index = 0,
    cdf = samples[0].weight;
  for (let i = 0; i < count; i++) {
    while ((i + 0.5) / count > cdf && index < count - 1)
      cdf += samples[++index].weight;
    samples[index].copies++;
  }
  const mean = samples.reduce((sum, p) => sum + p.x * p.weight, 0);
  const right = samples.reduce((sum, p) => sum + (p.x > 3 ? p.weight : 0), 0);
  return { samples, mean, right };
}

// 1D pose graph with fixed start and optional hard end constraint.
// Equal edge variances imply the same least-squares correction on each edge.
export function mapAisle(bias: number, closure: number | null) {
  const drift = 8 * bias;
  const correction = closure === null ? 0 : (closure - drift) / 8;
  const poses = Array.from({ length: 9 }, (_, i) => {
    const truth = i <= 4 ? i : 8 - i;
    const wheel = truth + i * bias;
    return { truth, wheel, x: wheel + i * correction };
  });
  return { poses, correction, landmark: poses[4].x + 0.5 };
}
