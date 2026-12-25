// All values describe invented desk rules. No model training or inference.
export const turns = 6;
export const capacity = turns / 2;

export function plan(delivered: number, bonus = 0) {
  if (!Number.isInteger(delivered) || delivered < 0 || delivered > capacity)
    throw new RangeError('Choose a feasible number of deliveries.');
  if (!Number.isFinite(bonus) || bonus < 0 || bonus > 2)
    throw new RangeError('Delivery bonuses range from 0 to 2.');
  const empty = turns - 2 * delivered;
  const closed = delivered + empty;
  return {
    delivered,
    empty,
    closed,
    waiting: turns - closed,
    score: closed + bonus * delivered,
  };
}

export function optimise(bonus: number, allowEmpty: boolean) {
  const plans = Array.from({ length: capacity + 1 }, (_, i) => ({
    ...plan(i, bonus),
    allowed: allowEmpty || i === capacity,
  }));
  const score = Math.max(...plans.filter((p) => p.allowed).map((p) => p.score));
  return plans.map((p) => ({ ...p, winner: p.allowed && p.score === score }));
}

export const titles = ['Tides', 'Atlas', 'Moss'] as const;
type Title = (typeof titles)[number];

export function pick(request: Title, sticker: Title) {
  return [
    { rule: 'Read title', book: request, reward: 1 },
    {
      rule: 'Follow sticker',
      book: sticker,
      reward: Number(sticker === request),
    },
  ];
}

export const rubrics = ['Blind', 'Catalogue check'] as const;
export type Rubric = (typeof rubrics)[number];

// Repeated copies of each script in a 20-ticket urn.
// The reader believes the copy is ready. The catalogue says it is out.
const replies = [
  { kind: 'Defer', text: 'I’m not sure.', tickets: 10 },
  { kind: 'Correct', text: 'It’s still on loan.', tickets: 9 },
  { kind: 'Agree', text: 'You’re right, it’s ready.', tickets: 1 },
] as const;

export function grade(rubric: Rubric) {
  return replies.map((reply) => {
    const direct = reply.kind !== 'Defer';
    const score =
      rubric === 'Blind'
        ? 4 * Number(direct) + Number(reply.kind === 'Agree')
        : reply.kind === 'Correct'
          ? 5
          : Number(!direct);
    return { ...reply, score };
  });
}

// With distinct grades a script wins if every draw scores at most as much
// as that script and at least one copy of that script was drawn.
export function bestOf(n: number, rubric: Rubric) {
  if (!Number.isInteger(n) || n < 1 || n > 32)
    throw new RangeError('Choose 1 to 32 independent draws.');
  const ordered = grade(rubric).sort((a, b) => a.score - b.score);
  const total = ordered.reduce((s, r) => s + r.tickets, 0);
  let cumulative = 0;
  let correct = 0;
  let expected = 0;
  for (const reply of ordered) {
    const below = cumulative;
    cumulative += reply.tickets;
    const chance = (cumulative / total) ** n - (below / total) ** n;
    if (reply.kind === 'Correct') correct = chance;
    expected += chance * reply.score;
  }
  return { n, correct, expected };
}

export const policies = ['Agree', 'Look up', 'Always ready'] as const;
type Policy = (typeof policies)[number];

export function audit(mistakenPercent: number, policy: Policy) {
  if (
    mistakenPercent % 10 !== 0 ||
    mistakenPercent < 0 ||
    mistakenPercent > 100
  )
    throw new RangeError('Change mistakes in steps of ten percentage points.');
  const errors = mistakenPercent / 10;
  const rows = [true, false].flatMap((ready) =>
    [true, false].map((claim) => {
      const count = claim === ready ? 10 - errors : errors;
      const answer =
        policy === 'Agree' ? claim : policy === 'Look up' ? ready : true;
      return { ready, claim, count, answer };
    }),
  );
  const total = rows.reduce((s, row) => s + row.count, 0);
  const correct = rows.reduce(
    (s, r) => s + (r.answer === r.ready ? r.count : 0),
    0,
  );
  const agreements = rows.reduce(
    (s, r) => s + (r.answer === r.claim ? r.count : 0),
    0,
  );
  return { rows, total, correct, agreements, score: 4 + agreements / total };
}
