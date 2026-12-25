// One terminal action. z is the logit of 4 relative to 5 for "2 + 2 =".
export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
export const logit = (p: number) => Math.log(p / (1 - p));
export const mean = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / xs.length;
const prob = (p: number, four: boolean) => (four ? p : 1 - p);
export function sample(z: number, four: boolean, baseline: number, rate = 1) {
  const p = sigmoid(z),
    reward = Number(four),
    advantage = reward - baseline;
  const likelihood = prob(p, four),
    loss = -advantage * Math.log(likelihood);
  const grad = advantage * (p - reward),
    next = z - rate * grad;
  return {
    p,
    reward,
    advantage,
    likelihood,
    loss,
    grad,
    next,
    after: sigmoid(next),
  };
}
export function expectation(z: number, b: number) {
  const p = sigmoid(z);
  const a = sample(z, true, b).grad,
    c = sample(z, false, b).grad;
  const grad = p * a + (1 - p) * c;
  return {
    a,
    c,
    grad,
    variance: p * (a - grad) ** 2 + (1 - p) * (c - grad) ** 2,
  };
}
// D_KL(first || second) for the same two outcomes, in natural-log units.
// Finite logits in the lesson keep each outcome possible.
export function splitKL(first: number, second: number) {
  if (!(first > 0 && first < 1 && second > 0 && second < 1))
    throw new RangeError('Both probabilities must be inside (0, 1)');
  const rows = [first, 1 - first].map((weight, i) => {
    const other = i === 0 ? second : 1 - second;
    const logRatio = Math.log(weight / other);
    return { weight, other, logRatio, term: weight * logRatio };
  });
  return { rows, total: rows[0].term + rows[1].term };
}
export function regularized(z: number, q: number, beta: number) {
  const p = sigmoid(z),
    kl = splitKL(p, q).total;
  const rewardGrad = -p * (1 - p),
    penaltyGrad = beta * p * (1 - p) * (z - logit(q));
  return {
    p,
    kl,
    loss: -p + beta * kl,
    rewardGrad,
    penaltyGrad,
    grad: rewardGrad + penaltyGrad,
  };
}
export function critic(value: number, reward: number, rate: number) {
  const advantage = reward - value;
  return {
    advantage,
    loss: advantage ** 2 / 2,
    grad: -advantage,
    next: value + rate * advantage,
  };
}
// Gradient of the minimised negative clipped surrogate. At the kink choose the live branch.
export function clipped(
  z: number,
  old: number,
  four: boolean,
  advantage: number,
  eps: number,
) {
  const p = sigmoid(z),
    like = prob(p, four),
    ratio = like / prob(old, four);
  const capped = Math.max(1 - eps, Math.min(1 + eps, ratio));
  const raw = ratio * advantage,
    bound = capped * advantage;
  const flat = raw > bound + 1e-12;
  return {
    p,
    like,
    ratio,
    capped,
    raw,
    bound,
    flat,
    loss: -Math.min(raw, bound),
    grad: flat ? 0 : raw * (p - Number(four)),
  };
}
// A frozen batch. The sample penalty uses ref/current; PPO uses current/old.
export function group(
  z: number,
  answers: boolean[],
  normalise: boolean,
  beta: number,
  ref = 0.5,
  old = 0.5,
) {
  const rewards = answers.map(Number),
    avg = mean(rewards);
  const sd = Math.sqrt(mean(rewards.map((v) => (v - avg) ** 2)));
  const entries = answers.map((four, i) => {
    const advantage = (rewards[i] - avg) / (normalise && sd ? sd : 1);
    const c = clipped(z, old, four, advantage, 0.2);
    const t = prob(ref, four) / c.like,
      k = t - Math.log(t) - 1;
    const kg = (1 - t) * (Number(four) - c.p);
    return { ...c, advantage, k, kg, answer: four ? 4 : 5 };
  });
  const penalty = mean(entries.map((e) => e.k)),
    policy = mean(entries.map((e) => e.loss));
  const pg = mean(entries.map((e) => e.grad)),
    reg = beta * mean(entries.map((e) => e.kg));
  return {
    avg,
    sd,
    entries,
    penalty,
    policy,
    pg,
    reg,
    loss: policy + beta * penalty,
    grad: pg + reg,
  };
}

// Two shared parameters, input x is +1 for a final operand 2 and −1 for 3.
// Balanced prompts. A shortcut checker gives extra credit for emitting 4.
export function audit(w: number, b: number, bonus: number) {
  const a = sigmoid(w + b),
    c = sigmoid(-w + b);
  const correct = (a + 1 - c) / 2,
    four = (a + c) / 2,
    held = (1 - a + c) / 2;
  const u = ((1 + bonus) * a * (1 - a)) / 2,
    v = ((bonus - 1) * c * (1 - c)) / 2;
  return {
    w,
    b,
    a,
    c,
    correct,
    held,
    four,
    score: correct + bonus * four,
    dw: u - v,
    db: u + v,
  };
}
export function train(steps: number, bonus: number) {
  const history = [audit(1, 0, bonus)];
  for (let i = 0; i < steps; i++) {
    const s = history[i];
    history.push(audit(s.w + s.dw, s.b + s.db, bonus));
  }
  return history;
}
