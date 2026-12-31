export const training = [
  {
    id: 'gradients',
    title: 'Learning from errors',
    question: 'How can one wrong prediction change a weight?',
    description:
      'Trace two answer scores back through a shared hidden neuron, then check how one update affects both questions.',
    keywords:
      'backpropagation loss gradients computational graph logits softmax cross entropy derivative chain rule hidden layers multilayer gradient descent ReLU',
    concepts: [
      ['Next-token loss', 'prediction'],
      ['Reading a slope', 'slope'],
      ['Backpropagation', 'backward'],
      ['A hidden layer', 'hidden'],
      ['Two paths back', 'paths'],
      ['Through ReLU', 'relu'],
      ['One shared update', 'update'],
    ],
  },
  {
    id: 'optimizers',
    title: 'Choosing an update',
    question: 'Why can a smaller step learn faster?',
    description:
      'Combine examples, keep a history of gradients and compare update rules.',
    keywords:
      'optimisation optimization optimisers mini-batches gradient accumulation loss landscape training curve learning rate SGD momentum AdamW Lion',
    concepts: [
      ['Mini-batches', 'batch'],
      ['Loss over time', 'history'],
      ['Momentum', 'momentum'],
      ['AdamW and Lion', 'adam'],
    ],
  },
  {
    id: 'memory',
    title: 'Training memory',
    question: 'Which values can we afford to forget?',
    description:
      'Trade extra forward passes for memory, then preserve a contrastive loss across small chunks.',
    keywords:
      'activation checkpointing rematerialization caching contrastive CLIP gradients',
    concepts: [
      ['Activation checkpoints', 'checkpoints'],
      ['Gradient caching', 'gradcache'],
    ],
  },
  {
    id: 'sharding',
    title: 'Distributed training',
    question: 'How can several devices make one update?',
    description:
      'Average gradients across replicas and divide training state between workers.',
    keywords: 'PyTorch DDP FSDP ZeRO sharding all-reduce',
    concepts: [
      ['Data parallelism', 'ddp'],
      ['Sharded state', 'zero'],
    ],
  },
  {
    id: 'finetuning',
    title: 'Fine-tuning',
    question: 'Which tokens and weights should change the model?',
    description:
      'Mark the response, train an adapter and inspect the error introduced by a compressed base.',
    keywords:
      'SFT instruction masking supervised finetuning PEFT low rank adapters rank dropout alpha retriever InfoNCE QLoRA',
    concepts: [
      ['Response masking', 'masking'],
      ['A frozen model', 'correction'],
      ['LoRA', 'lora'],
      ['Adapter size', 'budget'],
      ['Training a retriever', 'retriever'],
      ['QLoRA', 'qlora'],
    ],
  },
  {
    id: 'preferences',
    title: 'Learning preferences',
    question: 'What can we learn from a pair of replies?',
    description:
      'Fit a reward from comparisons, then use the same pair to change a policy directly.',
    keywords: 'Bradley Terry direct preference optimization DPO RLHF',
    concepts: [
      ['Two learning paths', 'comparison'],
      ['Reward models', 'reward'],
      ['DPO', 'dpo'],
    ],
  },
  {
    id: 'policy',
    title: 'From reward to gradient',
    question: 'How does a sampled answer teach the model?',
    description:
      'Trace one answer from a random draw to an update. Try a different baseline and a reference policy.',
    keywords:
      'REINFORCE reinforcement learning policy gradients advantage forward reverse KL divergence Monte Carlo RLHF',
    concepts: [
      ['Training loop', 'rollout'],
      ['Advantage', 'advantage'],
      ['KL direction', 'direction'],
      ['KL penalty', 'kl'],
    ],
  },
  {
    id: 'relative',
    title: 'Reusing replies',
    question: 'When should training stop reinforcing a good answer?',
    description:
      'Fit a critic, inspect a clipped update and replace the critic with a group of replies.',
    keywords:
      'actor critic PPO GRPO clipping probability ratio verifiable rewards RLVR DAPO Dr GRPO',
    concepts: [
      ['Actor and critic', 'critic'],
      ['PPO clipping', 'clipping'],
      ['GRPO', 'group'],
    ],
  },
  {
    id: 'evaluation',
    title: 'Testing the reward',
    question: 'Did the model learn the task or the shortcut?',
    description:
      'Train against an imperfect score, test a change of prompt and audit the reward on unseen examples.',
    keywords:
      'reward hacking evaluation alignment generalisation overoptimization proxy verification held out',
    concepts: [
      ['Reward hacking', 'shortcut'],
      ['Held-out tests', 'audit'],
    ],
  },
] as const;
export type TrainingSlug = (typeof training)[number]['id'];
