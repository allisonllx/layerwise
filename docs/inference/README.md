# Inference systems

The library offers eight tracks in Journal and Playbook. These [Journal](home-Journal.png) and [Playbook](home-Playbook.png) screenshots show the earlier five-track release. See the [current walkthrough](../teaching/README.md) for updated examples.

Choose **Models and methods** at `/#models` to follow words and images through a model. Choose **Inference systems** at `/#systems` to [browse the systems lessons](library.png) and explore how requests share time and memory on a GPU. [Modern LLMs](../modern/README.md) at `/#modern` connects model design to the costs in these experiments. [GPU programming](../compute/README.md) at `/#compute` traces operations down to the kernel. [Training and alignment](../training/README.md) at `/#training` follows loss and reward back to the parameters. Search also covers robotics, safety and retrieval. Selecting a track clears the search so you can see its full list.

## Beyond the guided lessons

Open `/systems/sandbox` to compare schedules with a simple clock, or `/systems/sandbox#hardware` for a [hardware-aware simulation](hardware.png). The [experiment guide](experiments.md) explains the six challenges, the model and its limits, and the optional tile and pipeline investigations. Inside each of the nine lessons, expand **Read the code** to trace a specific decision in a versioned implementation.

## Review the lessons

Each lesson title below opens a screenshot. Each source list in the reader also includes links to the relevant research and implementations.

| Lesson and route | What to try | Model boundary and check |
| --- | --- | --- |
| [LLM inference](inference.png) · `/systems/inference` | Replay the same sentence with and without cache reuse. Vary context length and KV heads. Move the compute limit and compare first-token time, gaps and output rate. | Fixed tokens and causal attention. Six prompt positions and six outputs require 11 cached positions or 51 recomputed positions in total. The time model isolates dense work and one weight read per pass. |
| [Batching and scheduling](batching.png) · `/systems/batching` | Change arrival time and the longest job, let a request bypass the queue, then maximize total throughput within a gap limit. | Two decode slots and fixed reservations for admission. One token per occupied slot per tick. The separate width experiment uses 4 ms shared cost plus 1 ms per stream. |
| [PagedAttention](paging.png) · `/systems/paging` | Release two requests and admit a third. Follow token offsets through a block table. Change a word and finish the original request while another still shares blocks. | No compaction. Four blocks are free but the longest run is two. Count unused tail slots separately. Shared full blocks survive until the last reference disappears. |
| [Chunked prefill](chunking.png) · `/systems/chunking` | Mix an incoming prompt with a live stream, then compare priorities at the same token budget. | Every call costs 2 ms plus 1 ms per input. Six live decodes and a 12-token prompt produce seven outputs. With decode priority and budget four, the new user sees a token at 24 ms. |
| [Speculative decoding](speculation.png) · `/systems/speculation` | Inspect early, late and absent disagreements. Change acceptance, draft length and both costs to find a slowdown. | Scripted greedy verification. The speed model uses constant conditional acceptance, a linear surcharge and no stop tokens. A round advances at least one token, at most draft length plus one. Sampling needs the separate correction rule described in the lesson. |
| [GPU execution](gpu.png) · `/systems/gpu` | Fit blocks on an SM, shift or stride a warp load and move a point along a roofline. | Fictional resource budgets. Count whole blocks, 32-byte sectors and the smaller of the compute and bandwidth ceilings. Occupancy does not establish actual utilization. |
| [FlashAttention](flash.png) · `/systems/flash` | Grow the score matrix, change the last score while stepping through tiles and compare traffic for different query tile sizes. | One unmasked head. Scalar values for the online calculation. Each prefix is checked against ordinary stable softmax. The byte counts describe specific global-memory requests and omit cache behavior. |
| [Distributed inference](distributed.png) · `/systems/distributed` | Compare replicas to tensor shards, fill a pipeline, unbalance two experts and price a prefill-to-decode transfer. | Two-way full-duplex exchange, equal forward stages, top-one routing and a serialized handoff. S stages and M equal microbatches need S + M − 1 ticks. Transfer units here are decimal. |
| [KV cache tiering](tiering.png) · `/systems/tiering` | Replay LRU eviction. Compare retrieval with recomputation, then price all reads and writes for returning and unique documents. | Equal inactive prefixes, binary units and serial transfers. A 512-token entry occupies 64 MiB. Host and storage copies persist. No reuse means writes cannot avoid a build. |

## Why a second reader?

The library and both readers share one Journal and Playbook theme switcher and remember the same preference. The architecture reader renders a sequence of stages with an opening scene, stage-specific calculations and a scroll tracker. A scheduler can repeat an iteration, pause waiting for work, or compare two decisions over the same interval. Treating those events as lesson chapters would entangle playback with navigation.

The systems reader mounts one experiment at a time. Changing chapters resets its local state. Each experiment owns its timeline, controls and visual representation. The shared controls implement range inputs, choices and paused playback, with no automatic chapter advancement. The reader reuses the existing typography, themes, theme preference, layout styles and hash helpers. It gives each question a cue, takeaway, optional worked explanation and links. Adjacent lessons connect through the next-lesson action. The models and methods track retains its original reader and routes.

The curriculum introduces a single request before multiple requests. Admission motivates allocation. Chunking then combines queueing with token accounting. Speculation revisits the single-request dependency. GPU execution supplies the memory hierarchy for FlashAttention. Distributed placement introduces link costs before the final decision about keeping, moving or rebuilding state. Readers can skip directly to any experiment. Hardware and timing assumptions are local to each experiment. Timing, throughput and speedup figures cannot be compared across lessons.

- [Route](../../app/systems/%5Bslug%5D/page.tsx) and [search catalog](../../lib/systems-catalog.ts)
- [Reader](../../lessons/systems/reader.tsx), [controls](../../lessons/systems/controls.tsx) and [shared types](../../lessons/systems/types.ts)
- Design notes for [inference](../../lessons/systems/inference/DESIGN.md), [scheduling and speculation](../../lessons/systems/batching/DESIGN.md), [memory](../../lessons/systems/paging/DESIGN.md) and [hardware](../../lessons/systems/gpu/DESIGN.md)

The route loads the scoped figure styles on entry and loads each lesson’s JavaScript on demand. Each lesson directory has a pure TypeScript model, its tests and a React presentation. No new application dependencies, inference services or GPU are required.

## Primary sources

- **LLM inference** · [Hugging Face Transformers · How caching works](https://huggingface.co/docs/transformers/en/cache_explanation) · [Kwon et al. · PagedAttention, §2](https://arxiv.org/abs/2309.06180) · [Ainslie et al. · Grouped-query attention](https://arxiv.org/abs/2305.13245) · [Pope et al. · Efficiently Scaling Transformer Inference](https://arxiv.org/abs/2211.05102) · [NVIDIA · LLM benchmarking metrics](https://docs.nvidia.com/nim/benchmarking/llm/metrics)
- **Batching and scheduling** · [Yu et al. · Orca, iteration-level scheduling](https://www.usenix.org/conference/osdi22/presentation/yu) · [Kwon et al. · PagedAttention and KV memory](https://arxiv.org/abs/2309.06180) · [Holmes et al. · DeepSpeed-FastGen, latency and throughput](https://arxiv.org/abs/2401.08671)
- **PagedAttention** · [Kwon et al. · PagedAttention](https://arxiv.org/abs/2309.06180) · [vLLM · How blocks are shared](https://vllm.ai/blog/2023-06-20-vllm) · [vLLM · Automatic prefix caching](https://docs.vllm.ai/en/latest/design/prefix_caching/)
- **Chunked prefill** · [Agrawal et al. · SARATHI](https://arxiv.org/abs/2308.16369) · [Holmes et al. · Dynamic SplitFuse](https://arxiv.org/abs/2401.08671) · [vLLM · Chunked prefill and performance tuning](https://docs.vllm.ai/en/stable/configuration/optimization/#chunked-prefill)
- **Speculative decoding** · [Leviathan et al. · Fast Inference from Transformers via Speculative Decoding, algorithm 1 and §3](https://proceedings.mlr.press/v202/leviathan23a/leviathan23a.pdf) · [vLLM · Speculative decoding](https://docs.vllm.ai/en/stable/features/speculative_decoding/)
- **GPU execution** · [NVIDIA · CUDA Best Practices, §§10.2.1 and 11.1](https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html) · [NVIDIA · Nsight Compute profiling guide, roofline charts](https://docs.nvidia.com/nsight-compute/ProfilingGuide/index.html)
- **FlashAttention** · [Dao et al. · FlashAttention](https://arxiv.org/abs/2205.14135) · [Dao · FlashAttention-2](https://arxiv.org/abs/2307.08691) · [Milakov and Gimelshein · Online normalizer](https://arxiv.org/abs/1805.02867) · [Triton · Fused attention kernel](https://triton-lang.org/main/getting-started/tutorials/06-fused-attention.html)
- **Distributed inference** · [NVIDIA · Megatron Core parallelism strategies](https://docs.nvidia.com/megatron/parallelism-guide) · [NVIDIA · NCCL collective operations](https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/usage/collectives.html) · [Harlap et al. · PipeDream](https://arxiv.org/abs/1806.03377) · [vLLM · Expert parallel deployment](https://docs.vllm.ai/en/latest/serving/expert_parallel_deployment/) · [Zhong et al. · DistServe](https://arxiv.org/abs/2401.09670) · [vLLM · Disaggregated prefilling](https://docs.vllm.ai/en/latest/features/disagg_prefill/)
- **KV cache tiering** · [vLLM · Prefix cache eviction](https://docs.vllm.ai/en/latest/design/prefix_caching/) · [SGLang · HiCache tiers and prefetch policies](https://docs.sglang.io/docs/advanced_features/hicache_best_practices)

## Running locally

Use Node 22.13 or newer. From the repository directory containing `prototype`, run the following commands. Skip `npm ci` if the lockfile dependencies are already installed.

```sh
npm ci
npm run dev
```

Open the printed local URL and choose **Inference systems**. Try the four chapters of LLM inference in order. Return to the library, search for “all-reduce”, then follow the data and tensor parallelism link. To serve the production build locally instead, use these commands from the repository root.

```sh
npm run build
npm run start -- --port 8796 --hostname 127.0.0.1
```

## Verification record

The hardware mode was checked against the working guided sandbox and nine-lesson track. Commands run from the repository root with Node 26.6.0.

| Check | Before | After |
| --- | --- | --- |
| `npm run lint` | Passed | Passed |
| `npm test` | 49 passed | 62 passed |
| `node_modules/.bin/tsc --noEmit --incremental false` | Passed | Passed |
| `npm run build` | Passed | Passed |

The [hardware tests](../../lessons/systems/sandbox/hardware/test.mjs) check arithmetic and memory traffic, causal tiles, stage overlap, arrivals during calls, exact output times, preemption and replay, warmed prefixes, seeded generation, deadlines, invalid inputs and a sweep of 96 policy and workload combinations. A separate technical review checked 1,600 generated workloads. It caught an issue where static slots awaiting their first input could be counted as evictions. The allocator now defers those slots without allocating private blocks and the regression test covers cold and warm cohorts.

The [server tests](../../lessons/systems/sandbox/test.mjs) include independently calculated cases and a sweep of 324 configurations. They check admissions, active slots, prompt and output conservation, release timing, capacity and the decomposition of every first-token wait and subsequent gap. The [pipeline tests](../../lessons/systems/distributed/test.mjs) compare resource timelines against the closed form. The [tile tests](../../lessons/systems/flash/test.mjs) cover exact fits, partial tiles and the cost of narrowing a tile.

The optional [browser check](../../scripts/check-systems-browser.mjs) uses Playwright separately from application dependencies. Run it with a local server running. Set `BASE_URL` to the actual origin if using the development server. The commands below install the test runner in a temporary directory if needed.

```sh
review_dir=$(mktemp -d)
npm install --prefix "$review_dir" playwright@1.63.0
"$review_dir/node_modules/.bin/playwright" install chromium
export NODE_PATH="$review_dir/node_modules"
export BASE_URL=http://127.0.0.1:8796
node --experimental-strip-types scripts/check-systems-browser.mjs
QUICK=1 WIDTHS=320,860 node --experimental-strip-types scripts/check-systems-browser.mjs
```

Chromium exercised all 27 chapters at 1440 and 375 CSS pixels on the local production build. The check covers range endpoints, choices, playback where present, scrubbing, stepping, pause, replay, reset, disclosures, theme changes, next, back, restart, and overflow. It checks that all five track links fit on the first screen, that a track hidden by search can still be opened, and that the theme persists on return. In LLM inference, on the second pass of the canoe example it checks that “bank” becomes input, “and” is predicted, and switching to KV reuse cuts cumulative positions processed from 13 to 7. It opens all five earlier lessons, changes chapter, checks catalog links, searches and follows a cross-lesson transition. The sandbox checks cover the three guided workloads, editing, baseline changes, keyboard controls, selecting tokens, replay and navigation. Hardware checks cover switching levels without losing the selected scenario, the three hardware presets, single-call and mixed workloads, changing model and device assumptions, extreme workload sizes, latency limits, cache pressure, recovery and direct URL entry. Additional 320 and 860 pixel checks cover the sandbox and both expanded lessons. Screenshots default to `/tmp/layerwise-review`. Set `SHOTS` to change that directory.

The original lesson review covered technical correctness, teaching and usability. The review checked 26 distinct source URLs, clarified the first rejected draft word, moved worked solutions out of two exercise prompts, distinguished live decode gaps from new prompt latency, and corrected figure alignment and chapter controls. Early browser runs exposed a race between server-rendered markup and client readiness. The checks now wait for the hydrated reader and the route supplies figure CSS before interaction. The completed production pass recorded no page or console errors.

Independent review of the new experiments identified stale scenario descriptions, a slider limit after changing workloads, a mismatch between token selection and replay, and focus loss after submitting the form. These were corrected before production-build checks.

### Limits and next steps

The screenshots and automated runs use Chromium viewports. Physical phones, Safari, Firefox, assistive technology and a learner study remain unverified. A useful next pass would test keyboard and screen-reader narration of the timelines with learners, then evaluate whether a shared trace could also teach cache offloading without hiding transfer costs. These illustrative models have no hardware calibration.
