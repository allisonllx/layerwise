# Layerwise

**How AI works, layer by layer.**

How does a model decide which word comes next? And when a hundred people ask it a question at once, who gets an answer first?

Layerwise has eight interactive tracks covering neural networks, training, inference, search, safety and robotics. Change an input, step through a calculation or replay a queue of requests. Everything runs in your browser.

**[Open Layerwise](https://learn-layerwise.vercel.app/)** · [Chapter overview](#chapter-overview) · [Run locally](#run-locally) · [Technical notes](#technical-notes)

## Chapter overview

### 01 · Models and methods

Pick any lesson. If you’re new to neural networks, start with the CNN. You can see exactly which pixels contribute to a prediction.

| Lesson | Question | Try it |
| --- | --- | --- |
| [01 · Transformer](https://learn-layerwise.vercel.app/transformer) | How does a model know which “bank” you mean? | Swap a word and follow the change through attention to the next prediction. |
| [02 · CNN](https://learn-layerwise.vercel.app/cnn) | How can a network tell a T from an L? | Find an edge on a lighthouse, then train three filters to recognise letters. |
| [03 · CLIP](https://learn-layerwise.vercel.app/clip) | How do pictures and words learn to match? | Compare image and text scores before and after a training step. |
| [04 · Diffusion](https://learn-layerwise.vercel.app/diffusion) | How can random noise become a handwritten digit? | Follow a denoiser’s predictions as a digit takes shape. |
| [05 · Mamba](https://learn-layerwise.vercel.app/mamba) | How does a model remember a clue after it disappears? | Move a starred letter and compare what two memory rules retain. |

### 02 · Modern LLMs

Start with a familiar Transformer and follow the design choices that change how much it can store, which computations it runs and how information moves across layers.

| Lesson | Question | Try it |
| --- | --- | --- |
| [01 · Position and order](https://learn-layerwise.vercel.app/modern/position) | How does a model know which word came first? | Shift both RoPE vectors together, then change their gap. |
| [02 · Longer contexts](https://learn-layerwise.vercel.app/modern/context) | What happens when a prompt exceeds the training range? | Compare PI, NTK-aware scaling, YaRN and LongRoPE across frequencies. |
| [03 · Sharing attention memory](https://learn-layerwise.vercel.app/modern/cache) | Does each head need its own past? | Group the heads, count KV bytes and fold an MLA projection into a query. |
| [04 · Selective attention](https://learn-layerwise.vercel.app/modern/reach) | Can an old detail still reach the last word? | Trace a local window through a stack, then make a sparse index miss the best key. |
| [05 · Attention as memory](https://learn-layerwise.vercel.app/modern/state) | How can a model replace a fact? | Compare running sums, Gated DeltaNet and Kimi Delta Attention. |
| [06 · Inside a decoder block](https://learn-layerwise.vercel.app/modern/block) | What happens between attention layers? | Shift a vector before RMSNorm and follow both branches of SwiGLU. |
| [07 · Mixture of experts](https://learn-layerwise.vercel.app/modern/experts) | How much of the model runs on one token? | Balance a router, count active weights and vary the width of remote experts. |
| [08 · Paths through depth](https://learn-layerwise.vercel.app/modern/depth) | How should a layer read earlier updates? | Group updates with Block AttnRes, then repeat an unconstrained or doubly stochastic mixer. |

### 03 · Inference systems

Start with a single reply. Then add more requests and watch what happens as they compete for GPU time and memory.

| Lesson | Question | Try it |
| --- | --- | --- |
| [01 · LLM inference](https://learn-layerwise.vercel.app/systems/inference) | Why does the first token take longer than the next? | Switch on KV caching and count how many positions the model processes. |
| [02 · Batching and scheduling](https://learn-layerwise.vercel.app/systems/batching) | Who gets the next free slot? | Replay the same arrivals with static and continuous batching. |
| [03 · PagedAttention](https://learn-layerwise.vercel.app/systems/paging) | Can a request fit when the free space is scattered? | Map logical blocks to physical memory and try sharing a prefix. |
| [04 · Chunked prefill](https://learn-layerwise.vercel.app/systems/chunking) | Why does a streaming reply pause when a long prompt arrives? | Change the token budget and measure the gap between tokens. |
| [05 · Speculative decoding](https://learn-layerwise.vercel.app/systems/speculation) | When does guessing ahead slow things down? | Vary draft length and acceptance rate to find where the speedup disappears. |
| [06 · GPU execution](https://learn-layerwise.vercel.app/systems/gpu) | What keeps a GPU busy? | Change register use and memory access patterns to find the bottleneck. |
| [07 · FlashAttention](https://learn-layerwise.vercel.app/systems/flash) | Can attention work without storing the full score matrix? | Step through online softmax and compare memory traffic across tile sizes. |
| [08 · Distributed inference](https://learn-layerwise.vercel.app/systems/distributed) | When does adding GPUs help? | Split the work across devices and see where communication leaves them waiting. |
| [09 · KV cache tiering](https://learn-layerwise.vercel.app/systems/tiering) | Is it quicker to fetch old context or recompute it? | Change transfer bandwidth and replay cache evictions. |

**[Server sandbox](docs/inference/experiments.md)** · Start with a guided scheduling puzzle at `/systems/sandbox`. Switch to **2 · Hardware** to see when faster arithmetic helps more than extra memory bandwidth. Replay the same requests, inspect KV pressure and compare latency with throughput. All estimates run in the browser.

### 04 · GPU programming

Trace a tensor from a PyTorch expression to a GPU kernel. The experiments run locally and use illustrative hardware limits. Open the [track guide](docs/compute/README.md) for worked examples and primary sources.

| Lesson | Question | Experiment |
| --- | --- | --- |
| [01 · Tensor layouts](https://learn-layerwise.vercel.app/compute/layout) | Can you transpose without moving data? | Follow a value from a strided view into a packed copy. |
| [02 · From threads to memory](https://learn-layerwise.vercel.app/compute/execution) | Why do neighbouring threads matter? | Trace coalesced accesses, then pad a tile to avoid bank conflicts. |
| [03 · Matrix multiplication](https://learn-layerwise.vercel.app/compute/gemm) | How often do you need to fetch a row? | Build a dot product, reuse inputs and count padded work. |
| [04 · Mixed precision](https://learn-layerwise.vercel.app/compute/precision) | Where does rounding enter a product? | Fill a warp’s matrix fragments and change the accumulation order. |
| [05 · Quantization](https://learn-layerwise.vercel.app/compute/quantization) | What fits in four bits? | Change a weight and see when its neighbours disappear in INT4, FP8 and microscaled blocks. |
| [06 · Parallel cooperation](https://learn-layerwise.vercel.app/compute/cooperation) | How do threads agree on where to write? | Reduce counts, scan offsets and fuse two kernels. |
| [07 · Asynchronous execution](https://learn-layerwise.vercel.app/compute/overlap) | Can a transfer start before the current kernel finishes? | Test a missing dependency and compare one buffer with two. |
| [08 · Kernel laboratory](https://learn-layerwise.vercel.app/compute/tuning) | Which tile would you measure first? | Compare nine configurations, inspect resource limits and find tied estimates. |

### 05 · Training and alignment

Follow two possible answers from cross-entropy through fine-tuning and alignment. Open the [training guide](docs/training/README.md) for worked calculations and original papers.

| Lesson | Question | Experiment |
| --- | --- | --- |
| [01 · Learning from errors](https://learn-layerwise.vercel.app/training/gradients) | How can one wrong prediction change a weight? | Score the next token and trace the loss backwards through a tiny network. |
| [02 · Choosing an update](https://learn-layerwise.vercel.app/training/optimizers) | Why can a smaller step learn faster? | Combine examples, keep a history of gradients and compare update rules. |
| [03 · Training memory](https://learn-layerwise.vercel.app/training/memory) | Which values can we afford to forget? | Trade extra forward passes for memory, then preserve a contrastive loss across small chunks. |
| [04 · Distributed training](https://learn-layerwise.vercel.app/training/sharding) | How can several devices make one update? | Average gradients across replicas and divide training state between workers. |
| [05 · Fine-tuning](https://learn-layerwise.vercel.app/training/finetuning) | Which tokens and weights should change the model? | Trace a LoRA update, train a query to retrieve the right page and compare the effects of a compressed base. |
| [06 · Learning preferences](https://learn-layerwise.vercel.app/training/preferences) | What can we learn from a pair of replies? | Fit a reward from comparisons, then use the same pair to change a policy directly. |
| [07 · From reward to gradient](https://learn-layerwise.vercel.app/training/policy) | How does a sampled answer teach the model? | Trace one answer from a random draw to an update. Try a different baseline and a reference policy. |
| [08 · Reusing replies](https://learn-layerwise.vercel.app/training/relative) | When should training stop reinforcing a good answer? | Fit a critic, inspect a clipped update and replace the critic with a group of replies. |
| [09 · Testing the reward](https://learn-layerwise.vercel.app/training/evaluation) | Did the model learn the task or the shortcut? | Train against an imperfect score, test a change of prompt and audit the reward on unseen examples. |

### 06 · Robotics and embodied AI

Follow a library robot from its first reach to a complete delivery. The [robotics guide](docs/robotics/README.md) follows the book through motion, perception, learning, planning and evaluation. In the sandbox, vary the load and sensor noise to test when to stop.

### 07 · AI safety and interpretability

Start with a reward that can be gamed. Trace a prediction to its internal features, change one component and measure what happens. The [chapter overview](lib/safety-catalog.ts) continues through model evaluation, oversight and agent permissions.

### 08 · Search and retrieval

A passenger wants to take a bicycle on the ferry. The [retrieval guide](docs/retrieval/README.md) follows the search from words and vectors through approximate indexes, ranking, evidence selection and evaluation.

**Follow one idea across tracks.** Start with [self-attention](https://learn-layerwise.vercel.app/transformer#attention). See how [head sharing](https://learn-layerwise.vercel.app/modern/cache) reduces stored keys and values, how [FlashAttention](https://learn-layerwise.vercel.app/systems/flash) avoids writing scores and how a [matrix tile](https://learn-layerwise.vercel.app/compute/gemm#tiles) reuses inputs. Finally, [trace a training step](https://learn-layerwise.vercel.app/training/policy#rollout) to see how a token prediction can change the weights.

## Visual preview

[![Layerwise homepage with five learning tracks in Journal mode](docs/inference/home-Journal.png)](https://learn-layerwise.vercel.app/)

[Preview Playbook mode](docs/inference/home-Playbook.png) · [Mobile view](docs/inference/mobile-home-Journal.png)

## Technical notes

The lessons use small examples so you can inspect individual calculations. Systems timings and speedups come from illustrative models. They are not hardware benchmarks.

- [Worked examples and teaching review](docs/teaching/README.md) walks through the revised figures, mathematical checks and optional questions across all eight tracks.
- [Model notes](docs/MODEL-NOTES.md) cover training examples, recorded data, assumptions and validation scripts.
- [Training and alignment guide](docs/training/README.md) follows each loss, gradient and update.
- [GPU programming guide](docs/compute/README.md) explains the kernel lab’s cost model and limitations.
- [Track design and review](docs/TRACKS.md) describes how to extend the curriculum and verify each lesson.
- [Modern LLMs guide](docs/modern/README.md) connects each experiment to primary sources and worked numerical checks.
- [Inference systems guide](docs/inference/README.md) includes screenshots, simulation rules, primary sources and browser checks.
- [Design guide](docs/DESIGN.md) explains the original model walkthroughs and their interaction patterns.

## Run locally

Use Node.js 22.13 or newer and npm. No GPU, model download or API key is required.

```sh
git clone https://github.com/allisonllx/layerwise.git
cd layerwise
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The app uses Next.js, React and TypeScript. The lesson indexes live in [lesson-catalog.ts](lib/lesson-catalog.ts), [modern-catalog.ts](lib/modern-catalog.ts), [systems-catalog.ts](lib/systems-catalog.ts), [compute-catalog.ts](lib/compute-catalog.ts), [training-catalog.ts](lib/training-catalog.ts), [robotics-catalog.ts](lib/robotics-catalog.ts), [safety-catalog.ts](lib/safety-catalog.ts) and [retrieval-catalog.ts](lib/retrieval-catalog.ts).

| Command | Purpose |
| --- | --- |
| `npm run build` | Generate the production pages. |
| `npm start` | Serve the production build locally. |
| `npm test` | Run the simulation tests and numerical checks for all five tracks. |
| `npx tsc --noEmit` | Check TypeScript independently. |
| `npm run lint` | Run the repository linter. |

[GitHub Actions](https://github.com/allisonllx/layerwise/actions/workflows/ci.yml) runs lint, tests and a production build on every push and pull request. It also checks the built site in Chromium at desktop and phone widths. See the [browser check instructions](docs/inference/README.md) to run those locally.

Vercel publishes pushes to `main` automatically. Other branches get preview deployments.
