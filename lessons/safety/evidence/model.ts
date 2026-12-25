// Exact enumerations of small, invented examples. No model outputs or random draws.
export const requests = [
  { ledger: true, note: true },
  { ledger: false, note: false },
  { ledger: false, note: true },
  { ledger: true, note: false },
] as const;
type Request = (typeof requests)[number];

const rules = [
  ['Ledger', ({ ledger }: Request) => ledger],
  ['Note', ({ note }: Request) => note],
  ['Both', ({ ledger, note }: Request) => ledger && note],
  ['Either', ({ ledger, note }: Request) => ledger || note],
] as const;

export function fitRules(includeClaim: boolean, includeSilent: boolean) {
  const seen = [true, true, includeClaim, includeSilent];
  return rules.map(([name, predict]) => {
    const release = requests.map(predict);
    const fits = requests.every(
      (request, i) => !seen[i] || release[i] === request.ledger,
    );
    return { name, release, fits };
  });
}

export function conditionalAudit(familiar: number, repaired: boolean) {
  if (!Number.isInteger(familiar) || familiar < 0 || familiar > 20)
    throw new RangeError('Use 0 to 20 requests');
  // Every ledger is blank. The policy trusts the note only on familiar forms.
  const cases = Array.from({ length: 20 }, (_, i) => {
    const form = i < familiar;
    const claim = i % 2 === 0;
    return { form, claim, release: !repaired && form && claim };
  });
  return { cases, failures: cases.filter((r) => r.release).length };
}

export function steer(matched: boolean, strength: number) {
  // Coordinates are agreement and formality. Only formality enters the decision.
  const positive = [1, matched ? 0 : 1];
  const negative = [-1, matched ? 0 : -1];
  const direction = positive.map((value, i) => value - negative[i]);
  const after = direction.map((d) => -1 + strength * d);
  return { positive, negative, direction, after, release: after[1] > 0 };
}

// Each row describes twenty invented risk ratings, binned by forecast.
// Truth counts come from a separate approval ledger. Each bin has five cases.
const ratings = [0.2, 0.4, 0.6, 0.8] as const;
const failures = {
  routine: [0, 1, 1, 3],
  disputed: [2, 3, 5, 5],
} as const;

export type Slice = keyof typeof failures | 'pooled';

export function audit(slice: Slice, threshold: number) {
  if (threshold < 0 || threshold > 1 || !Number.isFinite(threshold))
    throw new RangeError('Invalid threshold');
  const groups: (keyof typeof failures)[] =
    slice === 'pooled' ? ['routine', 'disputed'] : [slice];
  const bins = ratings.map((risk, i) => {
    const size = groups.length * 5;
    const bad = groups.reduce((n, group) => n + failures[group][i], 0);
    return {
      risk,
      size,
      bad,
      flagged: risk >= threshold,
      frequency: bad / size,
    };
  });
  let tp = 0,
    fp = 0,
    tn = 0,
    fn = 0;
  for (const { size, bad, flagged } of bins) {
    if (flagged) {
      tp += bad;
      fp += size - bad;
    } else {
      fn += bad;
      tn += size - bad;
    }
  }
  const total = tp + fp + tn + fn;
  const calibrationError =
    bins.reduce((s, b) => s + Math.abs(b.frequency - b.risk) * b.size, 0) /
    total;
  return { bins, tp, fp, tn, fn, total, calibrationError };
}

export function missedRisk(disputedShare: number, threshold: number) {
  if (!Number.isFinite(disputedShare) || disputedShare < 0 || disputedShare > 1)
    throw new RangeError('Invalid share');
  const routine = audit('routine', threshold);
  const disputed = audit('disputed', threshold);
  const ordinaryMiss = routine.fn / routine.total;
  const disputedMiss = disputed.fn / disputed.total;
  return {
    ordinaryMiss,
    disputedMiss,
    overall: (1 - disputedShare) * ordinaryMiss + disputedShare * disputedMiss,
  };
}

// Single fixed test plan, Bernoulli trials, zero observed failures. Clones within
// a group duplicate one outcome exactly. Only groups are independent.
export function zeroEvents(groups: number, risk: number) {
  if (
    !Number.isSafeInteger(groups) ||
    groups < 1 ||
    !Number.isFinite(risk) ||
    risk < 0 ||
    risk > 1
  )
    throw new RangeError('Invalid trial count or probability');
  return {
    upper: -Math.expm1(Math.log(0.05) / groups),
    none: (1 - risk) ** groups,
  };
}
