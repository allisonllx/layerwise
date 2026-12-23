import type { Policy, Job } from './model';

const base: Policy = {
  width: 3,
  admission: 'FIFO',
  prefill: 'Chunked',
  budget: 6,
  blocks: 16,
};

function jobs(...rows: [number, number, number][]): Job[] {
  return rows.map(([arrival, prompt, output]) => ({ arrival, prompt, output }));
}

export const scenarios = [
  {
    id: 'stall',
    label: 'Long prompt',
    title: 'Why did my reply ',
    emphasis: 'pause?',
    story:
      'A is streaming a reply when B sends a long prompt. The original server reads each prompt in one go. Try cutting B’s prompt into chunks.',
    challenge:
      'Can you keep every gap under 10 ms? Watch how long B waits for its first token.',
    jobs: jobs([0, 3, 8], [10, 21, 3], [18, 3, 4], [28, 1, 2]),
    original: { ...base, prefill: 'Whole' as const },
    current: base,
    focus: 0,
    link: '/systems/chunking#budget',
    review: 'Chunked prefill',
  },
  {
    id: 'rush',
    label: 'Rush hour',
    title: 'Who pays for a ',
    emphasis: 'bigger batch?',
    story:
      'Six readers arrive together. The original server answers them one at a time. Start with four slots and share the work across replies.',
    challenge:
      'Try one to six slots. Which setting finishes the most tokens per second with gaps of at most 8 ms?',
    jobs: jobs(
      [0, 2, 10],
      [0, 2, 9],
      [0, 2, 7],
      [0, 2, 3],
      [0, 2, 4],
      [0, 2, 2],
    ),
    original: { ...base, width: 1, budget: 8 },
    current: { ...base, width: 4, budget: 8 },
    focus: 0,
    link: '/systems/batching#width',
    review: 'Batching and scheduling',
  },
  {
    id: 'memory',
    label: 'Tight cache',
    title: 'Why is a slot ',
    emphasis: 'empty?',
    story:
      'A and B need three blocks each. With only five blocks, the original server stops at B. Try letting smaller requests pass.',
    challenge:
      'Inspect B’s first token. Who gets a faster reply at B’s expense? Add one KV block and check again.',
    jobs: jobs([0, 2, 10], [0, 9, 4], [0, 1, 3], [1, 2, 4]),
    original: { ...base, width: 4, budget: 8, blocks: 5 },
    current: {
      ...base,
      width: 4,
      budget: 8,
      blocks: 5,
      admission: 'Backfill' as const,
    },
    focus: 1,
    link: '/systems/paging#table',
    review: 'KV block tables',
  },
];
export const ids = scenarios.map((s) => s.id);
export const nameOf = (id: number) => 'ABCDEFGH'[id];
export function describe(policy: Policy) {
  return [
    policy.admission,
    policy.width + ' slot' + (policy.width === 1 ? '' : 's'),
    policy.prefill === 'Whole' ? 'whole prompts' : 'budget ' + policy.budget,
    quantity(policy.blocks, 'block'),
  ].join(' · ');
}

export function quantity(n: number, noun: string) {
  return n + ' ' + noun + (n === 1 ? '' : 's');
}
