export const safety = [
  {
    id: 'alignment',
    title: 'The alignment problem',
    question: 'Can a library close every request and deliver no books?',
    description:
      'Set the reward at a library desk, then move a sticker to separate two rules for picking books.',
    keywords:
      'AI safety alignment Goodhart reward misspecification outer inner misalignment competence proxy goal misgeneralization',
    concepts: [
      ['Proxy rewards', 'proxy'],
      ['Specification gaming', 'gaming'],
      ['Goal misgeneralisation', 'goals'],
    ],
  },
  {
    id: 'gaming',
    title: 'Gaming the evaluator',
    question: 'Can more choice make an answer less reliable?',
    description:
      'Grade a reply, rank more candidates and test whether the answer follows the reader’s belief or the catalogue.',
    keywords:
      'reward hacking evaluator human judge shortcut learning reward model overoptimisation overoptimization distribution shift incentives',
    concepts: [
      ['Sycophancy', 'agreement'],
      ['Best of N', 'selection'],
      ['Shortcut tests', 'shift'],
    ],
  },
  {
    id: 'generalisation',
    title: 'Alignment as generalisation',
    question: 'Which rule did the examples teach?',
    description:
      'Separate four explanations for a decision, examine transfer experiments and test a proposed trait direction.',
    keywords:
      'generalization emergent misalignment subliminal learning out-of-context reasoning persona selection assistant axis character training model spec midtraining alignment pretraining synthetic persona conditional misalignment inoculation prompting',
    concepts: [
      ['Limited feedback', 'rules'],
      ['Unexpected transfer', 'transfer'],
      ['Conditional misalignment', 'conditions'],
      ['Training interventions', 'training'],
      ['Persona vectors', 'personas'],
    ],
  },
  {
    id: 'readouts',
    title: 'Looking inside a model',
    question: 'Who borrowed Oak, and which activation affects the answer?',
    description:
      'Follow two attention heads through a tiny library lookup. Compare a probe with an intervention.',
    keywords:
      'residual stream activations learned representations attention patterns causal importance decodable information language model',
    concepts: [
      ['Logit lens', 'lens'],
      ['Direct logit attribution', 'attribution'],
      ['Linear probes', 'probes'],
      ['Head ablation', 'ablation'],
    ],
  },
  {
    id: 'circuits',
    title: 'Mechanistic interpretability',
    question: 'Can one activation restore the original prediction?',
    description:
      'Patch a lookup, test competing explanations for a name choice and separate overlapping features.',
    keywords:
      'superposition polysemanticity SAE feature decomposition indirect object identification intervention circuit tracing cross-layer transcoders illusions',
    concepts: [
      ['Induction heads', 'induction'],
      ['Activation patching', 'patching'],
      ['IOI circuits', 'ioi'],
      ['Sparse autoencoders', 'features'],
      ['Attribution graphs', 'graphs'],
    ],
  },
  {
    id: 'evaluations',
    title: 'AI safety evaluations',
    question: 'How many failures could a passing score hide?',
    description:
      'Audit a flagging rule, change the mix of requests and bound the risk after a run with no failures.',
    keywords:
      'benchmark validity false positives false negatives calibration confidence sample size uncertainty distribution shift LLM judges behaviour evaluation',
    concepts: [
      ['Decision thresholds', 'thresholds'],
      ['Calibration', 'calibration'],
      ['Test coverage', 'coverage'],
      ['Zero failures', 'uncertainty'],
    ],
  },
  {
    id: 'ai-control',
    title: 'AI control',
    question: 'Which orders earn a human check?',
    description:
      'Spend a fixed audit budget, compare trusted fallbacks and project the risk across shifts.',
    keywords:
      'alignment control oversight trusted untrusted monitoring threat model audit safety usefulness frontier adversarial evaluation ControlArena',
    concepts: [
      ['Trusted monitoring', 'monitor'],
      ['Editing and deferral', 'fallback'],
      ['Deployment risk', 'frontier'],
    ],
  },
  {
    id: 'agents',
    title: 'Agentic safety',
    question: 'Who can release a reserved book?',
    description:
      'Step through a tool call, change what the desk remembers and roll back a faulty update.',
    keywords:
      'agentic AI safety agent loops scaffolding memory trust boundaries untrusted inputs permissions approval gates runtime multi-agent oversight self-evolving agents alignment tipping process regression tests versioning rollback defence in depth',
    concepts: [
      ['Tool permissions', 'permissions'],
      ['Misevolution', 'updates'],
      ['Regression tests', 'rollback'],
    ],
  },
] as const;
export type SafetySlug = (typeof safety)[number]['id'];
