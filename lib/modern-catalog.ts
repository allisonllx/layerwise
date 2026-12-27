export const modern = [
  {
    id: 'position',
    title: 'Position and order',
    question: 'How does a model know which word came first?',
    description:
      'Move two words together. See what stays the same when you add a position, score a distance or rotate a vector.',
    keywords: 'absolute learned sinusoidal relative bias RoFormer T5',
    concepts: [
      ['Absolute positions', 'absolute'],
      ['Sinusoidal positions', 'waves'],
      ['Relative bias', 'relative'],
      ['Heads and buckets', 'biases'],
      ['Rotary embeddings · RoPE', 'rotation'],
      ['A full head', 'frequencies'],
    ],
  },
  {
    id: 'context',
    title: 'Longer contexts',
    question: 'Can we fit a longer story on the same scale?',
    description:
      'Stretch the distance between tokens and inspect the cost of compressing different frequencies.',
    keywords: 'long context interpolation NTK aware RoPE scaling',
    concepts: [
      ['Position Interpolation', 'stretch'],
      ['NTK-aware scaling', 'base'],
      ['YaRN', 'bands'],
      ['LongRoPE', 'longrope'],
      ['Checking the clues', 'clues'],
    ],
  },
  {
    id: 'cache',
    title: 'Sharing attention memory',
    question: 'Does every head need its own copy of the past?',
    description:
      'Wire query heads to fewer keys and values. Then compress both into a single latent vector.',
    keywords:
      'multi head latent attention multi query grouped query KV cache DeepSeek',
    concepts: [
      ['One attention head', 'read'],
      ['MHA, MQA and GQA', 'groups'],
      ['Latent attention · MLA', 'latent'],
      ['Matrix absorption', 'absorption'],
      ['The MLA cache', 'packing'],
    ],
  },
  {
    id: 'reach',
    title: 'Selective attention',
    question: 'Which words can still reach the last token?',
    description:
      'Cut edges in the attention matrix, trace information across layers and retrieve older blocks by content.',
    keywords:
      'sliding window hybrid sparse local global attention sinks compressed sparse Gemma Mistral',
    concepts: [
      ['Sliding windows', 'window'],
      ['Hybrid layers', 'paths'],
      ['Sparse retrieval', 'sparse'],
    ],
  },
  {
    id: 'state',
    title: 'Attention as memory',
    question: 'Can a fixed-size state remember a changing fact?',
    description:
      'Fold a list of tokens into a running sum. Use a correction to replace a fact without forgetting its neighbours.',
    keywords:
      'linear attention KDA Kimi Delta Attention Gated DeltaNet Qwen3 Next recurrent',
    concepts: [
      ['Linear attention', 'linear'],
      ['Gated DeltaNet', 'delta'],
      ['Kimi Delta Attention', 'kda'],
    ],
  },
  {
    id: 'block',
    title: 'Inside a decoder block',
    question: 'What happens between attention layers?',
    description:
      'Change the scale of a hidden vector, then trace two branches of a gated feed-forward network.',
    keywords:
      'layernorm pre norm normalization Llama MLP activation ReLU GELU SiLU GEGLU residual stream',
    concepts: [
      ['Residual stream', 'branches'],
      ['RMSNorm', 'norm'],
      ['Activations and gates', 'activation'],
      ['SwiGLU', 'gate'],
    ],
  },
  {
    id: 'experts',
    title: 'Mixture of experts',
    question: 'How much of a large model runs for one token?',
    description:
      'Send tokens through a router. Track traffic at each expert and count the weights used on each path.',
    keywords:
      'MoE sparse top k load balancing shared experts activated parameters Kimi K3 Stable LatentMoE',
    concepts: [
      ['Top-k routing', 'route'],
      ['Balancing load', 'balance'],
      ['Shared experts', 'capacity'],
      ['LatentMoE', 'latent-experts'],
    ],
  },
  {
    id: 'depth',
    title: 'Paths through depth',
    question: 'What should a layer inherit from earlier layers?',
    description:
      'Replace a running sum with attention over depth. Try several parallel streams and see when a mixer amplifies its inputs.',
    keywords:
      'attention residuals Block AttnRes skip connections manifold constrained hyper connections mHC Sinkhorn Kimi K3 DeepSeek V4',
    concepts: [
      ['Residual addition', 'sum'],
      ['Attention Residuals', 'residual'],
      ['Block AttnRes', 'blocks'],
      ['Hyper-Connections and mHC', 'streams'],
    ],
  },
] as const;
export type ModernSlug = (typeof modern)[number]['id'];
