export const systems = [
  {
    id: 'inference',
    keywords:
      'autoregressive generation TTFT ITL time to first token inter-token latency KV caching memory bandwidth compute-bound',
    title: 'LLM inference',
    question: 'Why does a reply arrive one piece at a time?',
    description:
      'Follow “bank” into the next prediction. See what the model keeps in memory and where the time goes between words.',
    concepts: [
      ['Prefill and decode', 'generation'],
      ['KV caching', 'cache'],
      ['Cache size', 'memory'],
      ['Latency and throughput', 'latency'],
    ],
  },
  {
    id: 'batching',
    keywords: 'scheduler arrival latency-throughput',
    title: 'Batching and scheduling',
    question: 'Who gets the next free slot?',
    description:
      'Watch two people share a server. When one reply ends, decide who gets to go next.',
    concepts: [
      ['Static vs continuous batching', 'slots'],
      ['Head-of-line blocking', 'queue'],
      ['Latency & throughput', 'width'],
    ],
  },
  {
    id: 'paging',
    keywords:
      'paged attention memory allocation internal external fragmentation',
    title: 'PagedAttention',
    question: 'How can a full request fit in scattered gaps?',
    description:
      'Try to fit a new request into the gaps left by earlier ones. Then let two readers share the same opening sentence.',
    concepts: [
      ['Fragmentation', 'holes'],
      ['Block tables', 'table'],
      ['Prefix sharing', 'sharing'],
    ],
  },
  {
    id: 'chunking',
    keywords: 'chunked prefill scheduling',
    title: 'Chunked prefill',
    question: 'Why did a streaming reply stall?',
    description:
      'Someone sends a long prompt halfway through your reply. Decide how much of it the server should read before coming back to you.',
    concepts: [
      ['Prefill interference', 'stall'],
      ['Token budgets', 'budget'],
    ],
  },
  {
    id: 'speculation',
    keywords: 'speculation acceptance rate draft target rejection',
    title: 'Speculative decoding',
    question: 'Is it worth guessing ahead?',
    description:
      'Let a smaller model suggest the next few words. How often does it have to be right to save time?',
    concepts: [
      ['Draft and verify', 'verify'],
      ['Acceptance & speedup', 'cost'],
    ],
  },
  {
    id: 'gpu',
    keywords: 'CUDA SM registers shared memory',
    title: 'GPU execution',
    question: 'What keeps a GPU busy?',
    description:
      'Follow 32 threads as they read from memory. See when faster memory helps and when the calculations take longer.',
    concepts: [
      ['Warps & occupancy', 'occupancy'],
      ['Memory coalescing', 'coalescing'],
      ['Roofline & arithmetic intensity', 'roofline'],
    ],
  },
  {
    id: 'flash',
    keywords: 'flash attention tiling online softmax SRAM',
    title: 'FlashAttention',
    question: 'Can attention skip the giant matrix?',
    description:
      'Calculate attention a few scores at a time and check that the answer still matches the full calculation.',
    concepts: [
      ['Attention matrices', 'matrix'],
      ['Online softmax', 'online'],
      ['Tiling & memory traffic', 'traffic'],
    ],
  },
  {
    id: 'distributed',
    keywords:
      'all-reduce all-to-all collectives pipeline parallelism prefill decode',
    title: 'Distributed inference',
    question: 'What has to move between GPUs?',
    description:
      'Give two GPUs a job. Compare splitting the work with giving each GPU its own copy of the model.',
    concepts: [
      ['Data & tensor parallelism', 'placement'],
      ['Pipeline bubbles', 'pipeline'],
      ['Expert parallelism', 'experts'],
      ['Disaggregation', 'handoff'],
    ],
  },
  {
    id: 'tiering',
    keywords: 'LRU CPU host memory storage offload',
    title: 'KV cache tiering',
    question: 'Which context should you keep?',
    description:
      'Make room for new documents at a help desk. When a reader returns, decide whether to fetch a saved copy or process the document again.',
    concepts: [
      ['Prefix caching & eviction', 'eviction'],
      ['Transfer bandwidth', 'transfer'],
      ['Offloading', 'offload'],
    ],
  },
] as const;
export type SystemSlug = (typeof systems)[number]['id'];
