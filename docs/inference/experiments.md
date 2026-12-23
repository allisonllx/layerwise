# Inference experiments

Start a local build and open `/systems/sandbox`. The sandbox is a capstone for the nine lessons. It shares their theme and playback controls, with one difference that matters for comparisons. The schedule can change while the requests stay fixed.

**1 · Guided** starts with a small editable queue and fixed per-token costs. **2 · Hardware** adds model dimensions, GPU rates and a growing KV cache. Switching between levels preserves your work for the session. Reloading opens the preset for the current URL. Compare servers within a level, since the clocks and memory rules differ.

## Level 1 · Three questions to try

1. **Can a smoother reply make another reader wait longer?** Open `/systems/sandbox#stall`. The first stream starts at 7 ms and emits again at 12 ms. In the original schedule, the next two calls read B’s 21 tokens and C’s 3. After another 7 ms for a decode call, A’s third token arrives at 51 ms. Its gap is 25 + 7 + 7 = 39 ms. A six-token budget fits one decode and five prompt tokens in the next call, so the same gap drops to 10 ms. Select B and compare the wait for token one. Try reducing the budget again.
2. **How many slots would you allow?** Open `/systems/sandbox#rush`. Keep the longest gap at or below 8 ms while maximising throughput. With the other controls unchanged, three slots deliver about 376 tokens/s. Four deliver 432 but introduce a 9 ms gap. Save your choice as the baseline, then change one arrival. Does the same limit still work?
3. **Can the server have space and still leave people waiting?** Open `/systems/sandbox#memory`. A takes three of five KV blocks. B needs three, but C needs just one. In strict arrival order C waits behind B. Backfill lets C through. Inspect the first GPU call and B’s first token, then add a block. Try more slots without adding memory.

These numbers are deterministic outputs of the teaching rules. They do not predict performance on hardware.

[Two schedules](sandbox.png) · [A token and its GPU calls](sandbox-replay.png) · [Cache pressure](sandbox-cache.png) · [Mobile comparison](sandbox-mobile.png)

## Build a counterexample

Choose **Edit requests** and set arrival time, prompt length and output length for one to eight requests. Try a short request arriving 1 ms after a long one, then make both arrive together. Apply edits to both schedules. The minimum cache size rises if necessary so every request can eventually run alone. **Save as baseline** copies just the policy. Each change replays the same input trace on both servers. Switching workloads or resetting restores a preset.

The [scheduler](../../lessons/systems/sandbox/model.ts) produces the events used for playback, token timing, queue explanations and the reservation map. Each iteration proceeds as follows.

1. Advance an idle clock to the next arrival. Consider requests in arrival order, breaking ties by letter. Static batches refill only when empty. FIFO refills at every call boundary. Both stop at the first request that cannot fit. Backfill keeps scanning for smaller requests.
2. Reserve a slot and enough four-position blocks for the whole request. A prompt of length P and an output of length N use P + N − 1 positions. The last sampled token never becomes an input. Reserved capacity and actually written KV are shown separately. The block display groups owners without simulating physical addresses.
3. Whole mode reads one entire pending prompt in isolation. Otherwise it decodes all ready streams. Chunked mode serves ready decoders first in admission order, then fills any remaining token budget with prompt work. An admitted request can be idle. Budget below batch width can delay even a ready stream.
4. Each call costs 4 ms plus 1 ms per input position. A final prefill chunk emits the first token. A decode consumes the preceding token and emits one new token. Samples appear at call end. Release complete requests before the next admission.
5. Compare from the first arrival through the last completion. The total input work is invariant. Only call count and idle time can change throughput here. Every first-token wait includes queueing before admission. The reported tail is the maximum observed wait or gap over this trace. Single-token replies have no inter-token gap.

This model extends the [batching lesson](../../lessons/systems/batching/model.ts) cost law. The standalone [chunking example](../../lessons/systems/chunking/model.ts) uses a different intercept to isolate interference. The guided level deliberately treats output lengths as known and has no network delay, cache sharing, offload, speculation, preemption or kernel-level cost prediction. Mixing those in without more workload and device assumptions would make timing harder to interpret.

Compare [SARATHI](https://arxiv.org/abs/2308.16369), which pairs a prefill chunk with decodes, and [PagedAttention](https://arxiv.org/abs/2309.06180), which supports dynamic block allocation. In [vLLM’s scheduler](https://github.com/vllm-project/vllm/blob/v0.10.1/vllm/v1/core/sched/scheduler.py#L191-L284), watch the token budget and the response to allocation failure. The guided level can accept several prompts per mixed call and reserves all required blocks at admission.

## Level 2 · Which upgrade helps?

Open `/systems/sandbox#hardware`. These are deterministic estimates for a hypothetical GPU. All three experiments use the same [event simulator](../../lessons/systems/sandbox/hardware/server.ts) and [cost model](../../lessons/systems/sandbox/hardware/roofline.ts).

1. **One reply** starts with a 512-token prompt. The first call processes 256 tokens without sampling an output. It takes an estimated 4.86 ms. Doubling compute brings that to 2.55 ms. Doubling bandwidth alone gives 4.79 ms. Jump to **Decode**. This single row still needs the weights. Doubling compute leaves the time at 1.64 ms, while doubling bandwidth brings it to 0.85 ms. Open **Where does the time go?** to check the arithmetic. The three bars hold the inputs fixed. Moving a slider reruns the queue, so even the next batch can change.
2. **Rush hour** uses 32 requests with exponentially distributed gaps and varying lengths. Compare one slot with eight. Save eight as the baseline, then change the budget from 256 to 128 tokens. In this trace, the longest pause falls from 5.15 to 2.72 ms while throughput rises from 2,071 to 2,261 output tokens/s. Try a different seed before treating 128 as a rule.
3. **Shared prompts** puts 224 identical opening tokens in every request. Turn reuse off. At **Eviction**, the bar shows the blocks held after a request gave up its cache. Its output survives. Find its number under **Follow one request** and compare what happens with Reserve. Turn reuse back on and restore Grow. In this workload, 31 later admissions each skip 224 inputs. That saves 6,944 prefill positions. The decoder still attends to those positions.

[First prefill](hardware.png) · [Decode on a phone](hardware-decode.png) · [Eviction](hardware-pressure.png) · [Whole-run comparison](hardware-comparison.png)

### How the clock works

The [roofline model](https://docs.nersc.gov/tools/performance/roofline/) compares arithmetic work with data movement. We estimate each stage separately, then add the results. An aggregate maximum across the entire pass would allow a compute-heavy stage to hide the memory cost of an unrelated stage.

```text
stage ms = max(FLOPs / (TFLOP/s × 10⁹), bytes / (TB/s × 10⁹))
call ms  = 0.05 + sum(stage ms)
```

The 0.05 ms start cost, example shapes and effective rates are teaching parameters. Compact uses 16 layers, width 2,048, 16 query heads, four KV heads and an MLP width of 5,632. Large uses 32 layers, width 4,096, 32 query heads, eight KV heads and an MLP width of 11,008. Both have 128 dimensions per head and a tied vocabulary of 32,000 tokens.

- **Dense work.** A batch of N rows multiplies by an X × Y matrix in 2NXY operations. Count one read of the weight matrix and one read and write of the respective input and output activations. Rows share projections across prefill and decode. Only sampled rows use the vocabulary projection. The two feed-forward branches are projected together. Gating counts two reads and one write. Reducing weight storage to eight bits changes weight traffic alone. We ignore conversion, accuracy and arithmetic-rate changes.
- **Attention.** For C cached tokens and N new inputs, causal attention has NC + N(N + 1)/2 visible pairs. Scoring and value accumulation cost four operations per pair per model dimension per layer. Prefill and decode attention run separately. A group of up to 64 queries reads KV once through its final visible position. Count query reads and output writes, without materialising scores. The QKV projection already includes new KV writes. For background, see [grouped-query attention](https://arxiv.org/abs/2305.13245) and [All About Transformer Inference](https://jax-ml.github.io/scaling-book/inference/).
- **Worked byte check.** Compact stores 16 × 2 × 4 × 128 × 2 = 32,768 KV bytes per position. In a one-row call producing a token with no previous context, 1,573,912,576 weight bytes, 1,673,728 other activation bytes and 32,768 bytes each for KV reads and writes total 1,575,651,840 bytes. At 80 TFLOP/s and 1 TB/s, every stage is bandwidth limited. Add startup for 1.62565184 ms.
- **Limits.** Fixed effective rates assume full overlap within a stage and no overlap between stages. The clock omits shape-dependent utilisation, actual cache hits within kernels, padding, softmax, normalisation, most elementwise arithmetic, sampling costs and networking. It assumes weights, a separate KV pool and temporary buffers fit. There is no measured calibration, trace import, multi-GPU execution or offload.

### What the server counts

Each comparison uses one array of requests. A seeded 32-bit linear congruential generator draws an arrival variate and two independent length variates per request, even if a control makes one unused. The first request arrives at zero. Arrivals can coincide, be evenly spaced or follow exponential gaps. Varied lengths draw integer values from half the limit, rounded up, through the limit. The interface caps runs at 64 requests, 1,024 prompt tokens and 64 outputs per request.

The virtual clock jumps to the next arrival when idle. Admissions occur at call boundaries. Both levels share the token planner. Continuous admission defers a new job until it can take a turn. Static cohorts may include waiting slots. In Grow, untouched slots consume no private KV. Block counts are measured before finished requests release their pages. The pool minimum rounds up in 16 MiB steps to allow any one request to finish alone.

Each block holds 16 tokens. Reserve assumes known reply lengths. Grow handles a shortage by preempting the newest active work and returning it to the front of the queue. Replaying the prompt plus prior outputs regenerates its context. Only the next token is emitted. The recomputation metric counts positions actually processed a second time, including partial prompts. Reuse keeps a single full-block common prefix. Concurrent misses can have private copies. A retained prefix with no users can be dropped under pressure. Compare the more general [vLLM prefix cache](https://docs.vllm.ai/en/v0.13.0/design/prefix_caching/) and [preemption rules](https://docs.vllm.ai/en/v0.14.0/configuration/optimization/).

First-token time starts at arrival. Each subsequent pair of outputs contributes one gap. A single-token reply contributes none. Percentiles use nearest ranks within the sample. Goodput counts requests meeting both the first-token limit and every gap limit, divided by time from first arrival through final completion. Throughput uses all emitted tokens over that same duration. These small samples describe only the generated trace.

## Two more experiments

- [FlashAttention tile planner](tiles.png) at `/systems/flash#traffic`. For a 64 KiB pool, compare 128 × 64 with 128 × 16. Narrowing the key tile reduces the footprint from 97 to 61 KiB. The number of online updates quadruples at 1,024 tokens, but the estimated global traffic is unchanged. A single pool stands in for several hardware resources. See [FlashAttention-2 §3.3](https://arxiv.org/pdf/2307.08691#page=9) and [Triton’s fused kernel](https://github.com/triton-lang/triton/blob/v3.4.0/python/tutorials/06-fused-attention.py#L61-L90).
- [Pipeline placement](pipeline.png) at `/systems/distributed#pipeline`. With four microbatches and 2 ms per layer, move the cut between six layers and increase link bandwidth from 2 to 12 GB/s. The best split for the whole run moves from layer two to layer three. Each GPU and the link process one group at a time. Different groups can overlap across resources. For identical groups the total time is the sum of the three stage times plus one bottleneck interval per additional group. The activation sizes and link startup cost are illustrative. Compare the profiling and partitioning discussion in [PipeDream](https://arxiv.org/pdf/1806.03377#page=6).

Each guided lesson includes a [Read the code](reading.png) disclosure. The [source map](../../lessons/systems/implementation.ts) pairs each release-specific line range with a question and a difference to look for. These readings are optional. The simulations work without access to the external repositories.
