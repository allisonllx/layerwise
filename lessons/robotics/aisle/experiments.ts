import {
  dx,
  defaults,
  move,
  rollout,
  score,
  plan,
  start,
  stream,
  end,
  fit,
  examples,
} from './model.ts';
import type { Point, Settings } from './model.ts';

// A tiny orthographic image with one 2 by 2 dark patch, representing a trolley.
// One embedding localises the patch, a second pools away its position.
export function camera(row: number, light: number) {
  return Array.from({ length: 96 }, (_, i) => {
    const y = Math.floor(i / 12),
      x = i % 12;
    const mark = (x === 5 || x === 6) && (y === row || y === row + 1);
    return mark ? 30 : 150 + (i % 5) * 3 + light;
  });
}

export function compareImages(a: number[], b: number[]) {
  const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  const row = (v: number[]) =>
    mean(v.flatMap((x, i) => (x < 80 ? [Math.floor(i / 12)] : [])));
  return {
    mae: mean(a.map((x, i) => Math.abs(x - b[i]))),
    rowError: Math.abs(row(a) - row(b)),
    rows: [row(a), row(b)],
    areaError: Math.abs(
      a.filter((x) => x < 80).length - b.filter((x) => x < 80).length,
    ),
  };
}

export function forecast(bias: number, kicks: boolean, seed: number) {
  const random = stream(seed);
  const model = fit(examples(bias));
  const actual: Point[] = [start];
  const predicted = rollout(start, Array(16).fill(0), model);
  for (let i = 0; i < 16; i++) {
    const d = defaults.actual;
    actual.push(
      move(actual[i], 0, {
        ...d,
        drift: d.drift + (kicks ? (random() < 0.5 ? -0.02 : 0.02) : 0),
      }),
    );
  }
  return { actual, predicted };
}

// Two-action, one-decision policy. Evaluate both branches exactly, avoiding
// sampling variance. The learner only gets the imagined rewards.
export function imagine(bias: number, goal: number, steps: number) {
  const cfg: Settings = {
    ...defaults,
    goal,
    model: fit(examples(bias)),
    horizon: end / dx,
  };
  const choices = plan(start, cfg)
    .candidates.slice(1, 3)
    .map((c) => {
      const actual = rollout(start, c.actions, cfg.actual);
      const realised = score(actual, c.actions, cfg);
      const reward = (gap: number, blocked: boolean, effort: number) =>
        blocked ? -2 : 1 - gap - 0.1 * effort;
      return {
        ...c,
        actual,
        imagined: reward(c.nominal.gap, c.blocked, c.nominal.effort),
        realised: reward(realised.gap, realised.blocked, realised.effort),
      };
    });
  const history = [];
  let logit = 0;
  for (let i = 0; i <= steps; i++) {
    const p = 1 / (1 + Math.exp(-logit));
    const expected = p * choices[0].imagined + (1 - p) * choices[1].imagined;
    const actual = p * choices[0].realised + (1 - p) * choices[1].realised;
    const gradient = p * (1 - p) * (choices[0].imagined - choices[1].imagined);
    history.push({ p, expected, actual, gradient });
    logit += 2 * gradient;
  }
  return { choices, history };
}
