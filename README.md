# Layerwise

**How AI works, layer by layer.**

How does a model decide which word comes next? And when a hundred people ask it a question at once, who gets an answer first?

Layerwise has eight interactive tracks covering neural networks, training, inference, search, safety and robotics. Change an input, step through a calculation or replay a queue of requests. Everything runs in your browser.

**[Open Layerwise](https://learn-layerwise.vercel.app/)** · [Chapter overview](#chapter-overview) · [Run locally](#run-locally) · [Technical notes](#technical-notes)

## Chapter overview

### 01 · Inside AI models

Pick any lesson, or start with two pixels on a lighthouse. Trace the jump in brightness through a neural network, then follow the same idea across a whole image. The [four foundations](docs/teaching/foundations.md) include short calculations you can check by hand.

| Lesson | Question | Try it |
| --- | --- | --- |
| [01 · Neural network](https://learn-layerwise.vercel.app/neural-network) | Why can one neuron miss an edge? | Build two detectors, switch off their activation and train the output on four pairs of pixels. |
| [02 · CNN](https://learn-layerwise.vercel.app/cnn) | How can a network tell a T from an L? | Find an edge on a lighthouse, then train three filters to recognise letters. |
| [03 · Recurrent network](https://learn-layerwise.vercel.app/rnn) | Why does it matter which day you watered a plant? | Trace two watering records, then use a Wednesday reading to adjust one shared weight. |
| [04 · Transformer](https://learn-layerwise.vercel.app/transformer) | How can context change a prediction? | Swap a clue and train a classifier on two meanings of “bank”. |
| [05 · Vision Transformer](https://learn-layerwise.vercel.app/vit) | Which balloon is higher? | Turn an image into patch tokens, remove position information and let a sunset fool the classifier. |
| [06 · CLIP](https://learn-layerwise.vercel.app/clip) | How do pictures and words learn to match? | Compare image and text scores before and after a training step. |
| [07 · Autoencoder](https://learn-layerwise.vercel.app/autoencoder) | Can one number remember two windows? | Train on two sets of cabin lights, find two scenes with the same code and try a wider code. |
| [08 · Diffusion](https://learn-layerwise.vercel.app/diffusion) | How can random noise become a handwritten digit? | Follow a denoiser’s predictions as a digit takes shape. |
| [09 · Mamba](https://learn-layerwise.vercel.app/mamba) | How does a model remember a clue after it disappears? | Move a starred letter and compare what two memory rules retain. |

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
| [01 · Learning from errors](https://learn-layerwise.vercel.app/training/gradients) | How can one wrong prediction change a weight? | Trace two answer scores back through a shared hidden neuron, then check how one update affects both questions. |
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

| Lesson | Question | Experiment |
| --- | --- | --- |
| [01 · Reaching for a book](https://learn-layerwise.vercel.app/robotics/kinematics) | How does a robot know where its hand is? | Turn two joints, rotate the base and solve for two ways to reach the same book. |
| [02 · Tracking a target](https://learn-layerwise.vercel.app/robotics/control) | Why does the robot overshoot its stop? | Replay a push, tune a PID controller and predict when to brake. |
| [03 · Finding the shelf](https://learn-layerwise.vercel.app/robotics/localisation) | Where is the robot when every shelf looks alike? | Correct drifting odometry, weigh competing positions and repair a map. |
| [04 · Imitation learning](https://learn-layerwise.vercel.app/robotics/imitation) | Why can a robot copy every example and still drift? | Fit a driver’s steering commands, collect corrections and blend overlapping action chunks. |
| [05 · Robot reinforcement learning](https://learn-layerwise.vercel.app/robotics/reinforcement) | Is the short route past the trolley worth trying? | Learn from delayed rewards, explore a missing route and test a wider robot. |
| [06 · Generating actions](https://learn-layerwise.vercel.app/robotics/generation) | Why can averaging two good routes send a robot into a trolley? | Sample an entire path with diffusion or flow, then decide how many moves to execute. |
| [07 · Vision, language and action](https://learn-layerwise.vercel.app/robotics/vla) | How does “shelve the book” turn into motion? | Ground an instruction, decode action tokens and test the same command on two robots. |
| [08 · World models](https://learn-layerwise.vercel.app/robotics/world-models) | Can a robot predict a useful future without drawing it? | Change the lighting, fit a motion model and trace a small error through a rollout. |
| [09 · Planning with world models](https://learn-layerwise.vercel.app/robotics/planning) | Which imagined route should the robot try? | Score five paths, replan after a surprise and train a policy on imagined rewards. |
| [10 · Testing a robot](https://learn-layerwise.vercel.app/robotics/robot-evaluation) | Would the same plan work in another library? | Change the test conditions, estimate success and see when a guard stops the robot. |
| [11 · Embodied AI sandbox](https://learn-layerwise.vercel.app/robotics/sandbox) | When should the robot trust a longer prediction? | Choose a model and a shelf. Replay a delivery and compare strategies on the same disturbances. |

### 07 · AI safety and interpretability

Start with a reward that can be gamed. Trace a prediction to its internal features, change one component and measure what happens. Continue through model evaluation, oversight and agent permissions.

| Lesson | Question | Experiment |
| --- | --- | --- |
| [01 · The alignment problem](https://learn-layerwise.vercel.app/safety/alignment) | Can a library close every request and deliver no books? | Set the reward at a library desk, then move a sticker to separate two rules for picking books. |
| [02 · Gaming the evaluator](https://learn-layerwise.vercel.app/safety/gaming) | Can more choice make an answer less reliable? | Grade a reply, rank more candidates and test whether the answer follows the reader’s belief or the catalogue. |
| [03 · Alignment as generalisation](https://learn-layerwise.vercel.app/safety/generalisation) | Which rule did the examples teach? | Separate four explanations for a decision, examine transfer experiments and test a proposed trait direction. |
| [04 · Looking inside a model](https://learn-layerwise.vercel.app/safety/readouts) | Who borrowed Oak, and which activation affects the answer? | Follow two attention heads through a tiny library lookup. Compare a probe with an intervention. |
| [05 · Mechanistic interpretability](https://learn-layerwise.vercel.app/safety/circuits) | Can one activation restore the original prediction? | Patch a lookup, test competing explanations for a name choice and separate overlapping features. |
| [06 · AI safety evaluations](https://learn-layerwise.vercel.app/safety/evaluations) | How many failures could a passing score hide? | Audit a flagging rule, change the mix of requests and bound the risk after a run with no failures. |
| [07 · AI control](https://learn-layerwise.vercel.app/safety/ai-control) | Which orders earn a human check? | Spend a fixed audit budget, compare trusted fallbacks and project the risk across shifts. |
| [08 · Agentic safety](https://learn-layerwise.vercel.app/safety/agents) | Who can release a reserved book? | Step through a tool call, change what the desk remembers and roll back a faulty update. |

### 08 · Search and retrieval

A passenger wants to take a bicycle on the ferry. The [retrieval guide](docs/retrieval/README.md) follows the search from words and vectors through approximate indexes, ranking, evidence selection and evaluation.

| Lesson | Question | Experiment |
| --- | --- | --- |
| [01 · From text to vectors](https://learn-layerwise.vercel.app/retrieval/vectors) | How can “ferry” find a passage that says “boat”? | Build a sentence vector, choose a similarity score and check every entry in a harbour guide. |
| [02 · Learning to retrieve](https://learn-layerwise.vercel.app/retrieval/contrastive) | Which examples teach a search model the most? | Move a query toward the right passage and watch a difficult negative change the update. |
| [03 · Searching by word](https://learn-layerwise.vercel.app/retrieval/lexical) | What if the exact wording matters? | Read posting lists and find out why repeating a query term eventually buys very little. |
| [04 · Navigating an index](https://learn-layerwise.vercel.app/retrieval/graph) | Can we find neighbours without visiting every point? | Insert entries into an HNSW graph, follow its links and catch a search that stops too soon. |
| [05 · Clusters and codes](https://learn-layerwise.vercel.app/retrieval/partitions) | Which vectors can we skip or compress? | Train a coarse index, open more lists and replace vector fragments with short codes. |
| [06 · Combining signals](https://learn-layerwise.vercel.app/retrieval/ranking) | Can two searches fix each other’s mistakes? | Fuse word and vector results. Spend more work on the best candidates and see which ones never get a chance. |
| [07 · Choosing evidence](https://learn-layerwise.vercel.app/retrieval/evidence) | Which part of a document should reach the reader? | Restrict results to one terminal, split a guide into passages and recover a rule across a boundary. |
| [08 · Measuring retrieval](https://learn-layerwise.vercel.app/retrieval/measures) | What counts as a good result? | Distinguish a missing document from a badly ranked one, then check whether the answer follows from the evidence. |
| [09 · Retrieval laboratory](https://learn-layerwise.vercel.app/retrieval/lab) | Where did the right answer disappear? | Trace text through the index and reranker. Compare a faster search plan with an exhaustive baseline on the same queries. |

**Follow one idea across tracks.** Start with [self-attention](https://learn-layerwise.vercel.app/transformer#attention). See how [head sharing](https://learn-layerwise.vercel.app/modern/cache) reduces stored keys and values, how [FlashAttention](https://learn-layerwise.vercel.app/systems/flash) avoids writing scores and how a [matrix tile](https://learn-layerwise.vercel.app/compute/gemm#tiles) reuses inputs. Finally, [trace a training step](https://learn-layerwise.vercel.app/training/policy#rollout) to see how a token prediction can change the weights.

## Visual preview

[![Layerwise homepage with eight learning tracks in Journal mode](docs/inference/home-Journal.png)](https://learn-layerwise.vercel.app/)

[Preview Playbook mode](docs/inference/home-Playbook.png) · [Mobile view](docs/inference/mobile-home-Journal.png)

## Technical notes

The lessons use small examples so you can inspect individual calculations. Systems timings and speedups come from illustrative models. They are not hardware benchmarks.

- [Teaching walkthrough](docs/teaching/learning-journey.md) includes worked examples, screenshots, review findings and a [chapter checklist](docs/teaching/coverage.md) for all eight tracks.
- [Model notes](docs/MODEL-NOTES.md) cover training examples, recorded data, assumptions and validation scripts.
- [Training and alignment guide](docs/training/README.md) follows each loss, gradient and update.
- [GPU programming guide](docs/compute/README.md) explains the kernel lab’s cost model and limitations.
- [Track design and review](docs/TRACKS.md) describes how to extend the curriculum and verify each lesson.
- [Modern LLMs guide](docs/modern/README.md) connects each experiment to primary sources and worked numerical checks.
- [Inference systems guide](docs/inference/README.md) includes screenshots, simulation rules, primary sources and browser checks.
- [Design guide](docs/DESIGN.md) covers the library, both reading themes, interactive figures and accessible controls across all eight tracks.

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
| `npm test` | Run the simulation tests and numerical checks across the tracks. |
| `npx tsc --noEmit` | Check TypeScript independently. |
| `npm run lint` | Run the repository linter. |

[GitHub Actions](https://github.com/allisonllx/layerwise/actions/workflows/ci.yml) runs lint, tests and a production build on every push and pull request. It also checks the built site in Chromium at desktop and phone widths. See the [browser check instructions](docs/inference/README.md) to run those locally.

Vercel publishes pushes to `main` automatically. Other branches get preview deployments.
