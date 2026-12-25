// The base advances half a metre per tick. Only the lateral component is controlled.
// World coordinates are metres, +x along the aisle, +y towards the top of the map.
export type Point = { x: number; y: number };
export type Drive = { gain: number; drift: number };
export type Room = { goal: number; trolley: number | null; radius: number };
export type Settings = Room & {
  actual: Drive;
  model: Drive;
  noise: number;
  seed: number;
  horizon: number;
  feedback: boolean;
  spread: number;
  guard: boolean;
};

export const ideal: Drive = { gain: 1, drift: 0 };
export const floor: Drive = { gain: 0.8, drift: 0.04 };
export const start: Point = { x: 0, y: 0 };
export const end = 8;
export const dx = 0.5;
export const wall = 2;
export const tolerance = 0.2;
export const limit = (a: number) => Math.max(-0.5, Math.min(0.5, a));
export function move(p: Point, a: number, d: Drive): Point {
  return { x: p.x + dx, y: p.y + d.gain * limit(a) + d.drift };
}
export function inverse(dy: number, d: Drive) {
  return limit((dy - d.drift) / d.gain);
}

// Synthetic training records: actions and measured lateral displacements, metres.
// A common calibration offset survives averaging. The individual measurements also have small residuals.
export function examples(offset = 0) {
  return [-0.5, -0.25, 0, 0.25, 0.5].map((a, i) => ({
    a,
    dy: [-0.35, -0.18, 0.06, 0.22, 0.45][i] + offset,
  }));
}
export function fit(samples: ReturnType<typeof examples>): Drive {
  const n = samples.length;
  const x = samples.reduce((s, r) => s + r.a, 0) / n;
  const y = samples.reduce((s, r) => s + r.dy, 0) / n;
  const v = samples.reduce((s, r) => s + (r.a - x) ** 2, 0);
  if (!v) throw new RangeError('Need at least two distinct commands');
  const gain = samples.reduce((s, r) => s + (r.a - x) * (r.dy - y), 0) / v;
  return { gain, drift: y - gain * x };
}

export const defaults: Settings = {
  actual: floor,
  model: fit(examples()),
  horizon: 8,
  feedback: true,
  noise: 0,
  seed: 1,
  trolley: 0,
  radius: 0.6,
  goal: 0,
  spread: 0,
  guard: false,
};

// First time of contact on the entire segment, including the edges. The trolley
// spans x = 3..4. Geometry is already in configuration space for a point base.
export function contact(p: Point, q: Point, room: Room, pad = 0): Point | null {
  // Count tangencies within a picometre as contact, including accumulated round-off.
  const eps = 1e-12;
  let hit = Infinity;
  const dy = q.y - p.y;
  const width = wall - pad;
  if (Math.abs(p.y) >= width - eps) hit = 0;
  else if (Math.abs(q.y) >= width - eps)
    hit = (Math.sign(q.y) * width - p.y) / dy;
  if (room.trolley !== null) {
    const enter = Math.max(0, (3 - p.x) / (q.x - p.x));
    const exit = Math.min(1, (4 - p.x) / (q.x - p.x));
    if (enter <= exit) {
      const y = p.y + enter * dy,
        last = p.y + exit * dy;
      const top = room.trolley + room.radius + pad,
        bottom = room.trolley - room.radius - pad;
      if (y >= bottom - eps && y <= top + eps) hit = Math.min(hit, enter);
      else if (y < bottom && last >= bottom - eps)
        hit = Math.min(hit, (bottom - p.y) / dy);
      else if (y > top && last <= top + eps)
        hit = Math.min(hit, (top - p.y) / dy);
    }
  }
  if (!Number.isFinite(hit)) return null;
  const t = Math.max(0, Math.min(hit, 1));
  return { x: p.x + t * (q.x - p.x), y: p.y + t * dy };
}

export function rollout(from: Point, actions: number[], drive: Drive) {
  const points = [from];
  for (const a of actions)
    points.push(move(points[points.length - 1], a, drive));
  return points;
}

export const routes = ['Direct', 'Upper', 'Lower', 'Wide ↑', 'Wide ↓'] as const;
export type Route = (typeof routes)[number];
function propose(from: Point, cfg: Settings, route: Route) {
  let p = from;
  const actions = [];
  const i = routes.indexOf(route);
  const offset = (i % 2 ? 1 : -1) * (i > 2 ? 1.32 : 0.86);
  // Open-loop proposals. Aim for a bypass lane until the base clears x = 4.
  while (p.x < end && actions.length < cfg.horizon) {
    const y =
      i && p.x <= 4 && cfg.trolley !== null ? cfg.trolley + offset : cfg.goal;
    const a = inverse(y - p.y, cfg.model);
    actions.push(a);
    p = move(p, a, cfg.model);
  }
  return actions;
}

export function score(points: Point[], actions: number[], room: Room) {
  const blocked = points
    .slice(1)
    .some((p, i) => contact(points[i], p, room) !== null);
  const gap = Math.abs(points[points.length - 1].y - room.goal);
  const effort = actions.reduce((sum, a) => sum + Math.abs(a), 0);
  return { blocked, gap, effort, cost: gap + 0.2 * effort };
}

export function plan(from: Point, cfg: Settings) {
  const candidates = routes.map((route) => {
    const actions = propose(from, cfg, route);
    const points = rollout(from, actions, cfg.model);
    const nominal = score(points, actions, cfg);
    const cases = [nominal];
    if (cfg.spread > 0) {
      for (const offset of [-cfg.spread, cfg.spread]) {
        const d = { ...cfg.model, drift: cfg.model.drift + offset };
        cases.push(score(rollout(from, actions, d), actions, cfg));
      }
    }
    const blocked = cases.some((c) => c.blocked);
    const cost = Math.max(...cases.map((c) => c.cost));
    return { route, points, actions, nominal, blocked, cost };
  });
  // Keep the first in proposal order on ties (including round-off).
  const valid = candidates.filter((c) => !c.blocked);
  const best = valid.length
    ? valid.reduce((a, b) => (b.cost < a.cost - 1e-9 ? b : a))
    : null;
  return { candidates, best };
}

export type Outcome =
  | 'Delivered'
  | 'Missed'
  | 'Contact'
  | 'Guard stop'
  | 'No route';
export type Frame = {
  p: Point;
  observed: Point;
  plan: ReturnType<typeof plan>;
  index: number;
  outcome?: Outcome;
};

// Mulberry32. Keep random draws tied to tick, independent of planner cadence.
export function stream(seed: number) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function simulate(cfg: Settings) {
  const random = stream(cfg.seed);
  const frames: Frame[] = [];
  let p = start;
  let batch: ReturnType<typeof plan> | undefined;
  let index = 0;
  let outcome: Outcome | undefined;
  while (!outcome) {
    const observed = { x: p.x, y: p.y + (random() * 2 - 1) * cfg.noise };
    if (
      !batch ||
      cfg.feedback ||
      !batch.best ||
      index === batch.best.actions.length
    ) {
      batch = plan(observed, cfg);
      index = 0;
    }
    const frame: Frame = { p, observed, plan: batch, index };
    frames.push(frame);
    const best = batch.best;
    if (!best) {
      outcome = 'No route';
      frame.outcome = outcome;
      break;
    }
    const next = move(p, best.actions[index], cfg.actual);
    // Ideal independent one-tick monitor: knows the swept segment exactly.
    if (cfg.guard && contact(p, next, cfg, 0.12)) {
      outcome = 'Guard stop';
      frame.outcome = outcome;
      break;
    }
    const hit = contact(p, next, cfg);
    p = hit ?? next;
    index++;
    if (hit) outcome = 'Contact';
    else if (p.x >= end)
      outcome =
        Math.abs(p.y - cfg.goal) <= tolerance + 1e-9 ? 'Delivered' : 'Missed';
    if (outcome)
      frames.push({
        p,
        observed: { x: p.x, y: p.y + (random() * 2 - 1) * cfg.noise },
        plan: batch,
        index,
        outcome,
      });
  }
  return { frames, outcome, final: p };
}

export function wilson(success: number, n: number) {
  const p = success / n,
    z = 1.96,
    u = (z * z) / n;
  const mean = (p + u / 2) / (1 + u);
  const half = (z * Math.sqrt((p * (1 - p) + u / 4) / n)) / (1 + u);
  return [Math.max(0, mean - half), Math.min(1, mean + half)];
}

export function evaluate(cfg: Settings, n: number) {
  const outcomes: Record<Outcome, number> = {
    Delivered: 0,
    Missed: 0,
    Contact: 0,
    'Guard stop': 0,
    'No route': 0,
  };
  const trials = [];
  for (let i = 0; i < n; i++) {
    const seed = cfg.seed + i;
    const result = simulate({ ...cfg, seed });
    outcomes[result.outcome]++;
    trials.push(result.outcome);
  }
  return { outcomes, trials, interval: wilson(outcomes.Delivered, n) };
}
