# Layerwise

**How AI works, layer by layer.**

How does a model decide which word comes next? And when a hundred people ask it a question at once, who gets an answer first?

Layerwise is a collection of 14 interactive lessons about neural networks and the systems that run them. Change an input, step through a calculation or replay a queue of requests. Everything runs in your browser.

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

### 02 · Inference systems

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

**Try both tracks together.** Follow [self-attention](https://learn-layerwise.vercel.app/transformer#attention) for one token. Then open [FlashAttention](https://learn-layerwise.vercel.app/systems/flash) to see how the same calculation can move less data.

## Visual preview

[![Layerwise homepage with both learning tracks in Journal mode](docs/inference/home-Journal.png)](https://learn-layerwise.vercel.app/)

[Preview Playbook mode](docs/inference/home-Playbook.png) · [Mobile view](docs/inference/mobile-home-Journal.png)

## Technical notes

The lessons use small examples so you can inspect individual calculations. Systems timings and speedups come from illustrative models. They are not hardware benchmarks.

- [Model notes](docs/MODEL-NOTES.md) cover training examples, recorded data, assumptions and validation scripts.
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

Open [localhost:3000](http://localhost:3000). The app uses Next.js, React and TypeScript. The lesson indexes live in [lesson-catalog.ts](lib/lesson-catalog.ts) and [systems-catalog.ts](lib/systems-catalog.ts).

| Command | Purpose |
| --- | --- |
| `npm run build` | Generate the production pages. |
| `npm start` | Serve the production build locally. |
| `npm test` | Run the simulation tests and numerical checks for both tracks. |
| `npm run lint` | Run the repository linter. |

[GitHub Actions](https://github.com/allisonllx/layerwise/actions/workflows/ci.yml) runs lint, tests and a production build on every push and pull request. It also checks the built site in Chromium at desktop and phone widths. See the [browser check instructions](docs/inference/README.md) to run those locally.

Vercel publishes pushes to `main` automatically. Other branches get preview deployments.
