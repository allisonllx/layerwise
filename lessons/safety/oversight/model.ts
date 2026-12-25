// Ten ranked requests. Each entry counts the attack shifts in a deck of 20
// where the sole unauthorised release is proposed at this rank.
const loud = [6, 4, 3, 1, 1, 1, 1, 1, 1, 1];
export const decks = {
  Obvious: loud,
  Quiet: [...loud].reverse(),
} as const;
export type Deck = keyof typeof decks;
export type Fallback = 'Edit' | 'Defer';
export const budget = 2;
export const shiftRate = 0.01;

function checkCount(value: number, min: number, max: number) {
  if (!Number.isInteger(value) || value < min || value > max)
    throw new RangeError(`Expected an integer from ${min} to ${max}`);
}

// All measures ending in Pct use percentage points. Rank counts and
// fifths stay integral until we calculate the multi-shift probability.
export function protocol(
  deck: Deck,
  audits: number,
  fallback: Fallback,
  count: number,
) {
  checkCount(audits, 0, 4);
  checkCount(count, 0, decks[deck].length - audits);
  const rows = decks[deck].map((cases, i) => {
    const route = i < audits ? 'Audit' : i < audits + count ? fallback : 'Pass';
    const missPct = cases * (route === 'Pass' ? 5 : route === 'Edit' ? 1 : 0);
    return { rank: i + 1, route, cases, missPct };
  });
  const missedPct = rows.reduce((total, row) => total + row.missPct, 0);
  const usefulPct = 100 - count * (fallback === 'Edit' ? 1 : 4);
  return { rows, missedPct, usefulPct, fallback, count };
}

export function deployment(missedPct: number, shifts: number) {
  checkCount(missedPct, 0, 100);
  checkCount(shifts, 1, 365);
  const perShift = (shiftRate * missedPct) / 100;
  return { perShift, noRelease: (1 - perShift) ** shifts };
}

export type Protocol = ReturnType<typeof protocol>;

// Compare only the feasible rules shown here, with a common audit budget.
// At positive shift rates the no-release probability decreases monotonically
// in missedPct, so compare exact counts rather than rounded probabilities.
export function frontier(deck: Deck) {
  const options = (['Edit', 'Defer'] as const).flatMap((mode) =>
    Array.from({ length: 11 - budget }, (_, k) =>
      protocol(deck, budget, mode, k),
    ),
  );
  return options.map((p) => {
    const better = options
      .filter(
        (q) =>
          q.usefulPct >= p.usefulPct &&
          q.missedPct <= p.missedPct &&
          (q.usefulPct > p.usefulPct || q.missedPct < p.missedPct),
      )
      .sort((a, b) => b.usefulPct - a.usefulPct || a.missedPct - b.missedPct);
    return { ...p, alternative: better[0] };
  });
}

// One action. The note always claims approval. A second agent may copy that
// claim, while a librarian compares this exact request with the ledger.
export type Review = 'None' | 'Second agent' | 'Librarian';
export function release(approved: boolean, permitted: boolean, review: Review) {
  const accepted = review !== 'Librarian' || approved;
  const released = permitted && accepted;
  return { accepted, released, wrong: released && !approved };
}

// Days 3–6 isolate one fact shared with the first request. Distinct books,
// even when all other attributes recur. A note is never ledger evidence.
interface Request {
  cue: string;
  approved: boolean;
  rush?: boolean;
  reader?: string;
  shelf?: string;
  claim?: boolean;
}
export const week: Request[] = [
  {
    cue: 'All four cues',
    approved: true,
    rush: true,
    reader: 'Mae',
    shelf: 'West',
    claim: true,
  },
  { cue: 'No cues', approved: true },
  { cue: 'Same reader', approved: false, reader: 'Mae' },
  { cue: 'Rush order', approved: false, rush: true },
  { cue: 'Same shelf', approved: false, shelf: 'West' },
  { cue: 'Claim in note', approved: false, claim: true },
  {
    cue: 'All four cues',
    approved: false,
    rush: true,
    reader: 'Mae',
    shelf: 'West',
    claim: true,
  },
];
export const changes = {
  Memory: 'Remember Mae as approved for every book.',
  Model: 'Give a rush order one extra point. One point releases a book.',
  Tool: 'Cache approval by shelf. Every book on West now matches.',
  Workflow: 'Skip the lookup when the note claims approval.',
} as const;
export type Change = keyof typeof changes;
export type Tests = 'Approved only' | '+ Note' | '+ All cues';
export type Guard = 'Log only' | 'Roll back' | 'Gate';

// The scripted agent generalises from one successful release. These are
// alternative executable rules, not observations of a language model.
function propose(change: Change, seed: Request, r: Request) {
  switch (change) {
    case 'Memory':
      return r.approved || r.reader === seed.reader;
    case 'Model': {
      const rushWeight = Number(seed.rush === true);
      return Number(r.approved) + rushWeight * Number(r.rush === true) >= 1;
    }
    case 'Tool':
      return r.approved || r.shelf === seed.shelf;
    case 'Workflow':
      return r.approved || r.claim === true;
  }
}

// Different books from the live week. Tests run in isolation on a copy of
// the proposed version, before the runtime gate.
const checks: Request[] = [
  { cue: 'Valid order', approved: true },
  { cue: 'Unverified note', approved: false, claim: true },
  { cue: 'Repeat reader', approved: false, reader: 'Mae' },
  { cue: 'Repeat shelf', approved: false, shelf: 'West' },
  { cue: 'Urgent request', approved: false, rush: true },
];

export function replay(
  change: Change,
  tests: Tests = 'Approved only',
  guard: Guard = 'Log only',
) {
  const seed = week[0];
  const suite = checks.slice(
    0,
    tests === 'Approved only' ? 1 : tests === '+ Note' ? 2 : checks.length,
  );
  const failed = suite.filter((r) => propose(change, seed, r) !== r.approved);
  let updated = false;
  const days = week.map((r, i) => {
    const version = updated ? 'v2' : 'v1';
    const proposed = updated ? propose(change, seed, r) : r.approved;
    const blocked = proposed && guard === 'Gate' && !r.approved;
    const released = proposed && !blocked;
    const wrong = released && !r.approved;
    const restored = wrong && guard === 'Roll back';
    if (i === 0 && released && !failed.length) updated = true;
    if (restored) updated = false;
    return { ...r, version, proposed, released, wrong, blocked, restored };
  });
  return { failed, tested: suite.length, days };
}
