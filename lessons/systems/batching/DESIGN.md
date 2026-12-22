# Scheduling and speculative generation

These are browser models for readers who know prefill and one-token decode. No learned weights or clock measurements. Sources are linked per lesson. Each experiment changes one decision with a fixed baseline.

## Batching

Can the reader explain an idle slot, choose when to bypass a queued request and distinguish tokens per second from a single stream's pace? Start with Orca's iteration boundary. Compare static and continuous slot schedules on a common clock with adjustable straggler and arrival. Then add a four-unit KV reservation budget, varying the duration of a small job behind an oversized head. Bypassing can delay the head. Lastly vary active width at saturation under an explicit shared plus marginal time model. Check conservation, unique admission, arrival order, completion and waits. Fixed reservations isolate admission from the dynamic allocation in [PagedAttention](https://arxiv.org/abs/2309.06180). See [Orca](https://www.usenix.org/conference/osdi22/presentation/yu).

## Chunking

Can the reader allocate a token budget to meet a stream deadline and anticipate the cost to a new arrival? A single new prompt competes with an active decode. First compare one uninterrupted prefill to mixed iterations. Then sweep the total budget for a workload shared across priorities. Draw widths in model time and mark actual emissions. Count charged inputs once, include the first output in final prefill and charge fixed work per iteration. Verify hand traces, no skipped tokens and the extreme budget of one. [SARATHI](https://arxiv.org/abs/2308.16369), [DeepSpeed-FastGen](https://arxiv.org/abs/2401.08671), [vLLM](https://docs.vllm.ai/en/stable/configuration/optimization/).

## Speculation

Can the reader recover a valid continuation after a wrong proposal, and identify when drafting costs more than it saves? Reveal a greedy draft word by word, parallel target checks and the first disagreement. Inspect the invalid suffix and bonus, then move to a cost model sweeping length and conditional acceptance. Count one guaranteed target token, vary draft and verification cost and compare expected progress with plain decode. Verify early and late rejection, no rejection, full and zero probability and break-even. Distinguish greedy verification from rejection sampling and discuss throughput under load. [Leviathan et al.](https://proceedings.mlr.press/v202/leviathan23a/leviathan23a.pdf), [vLLM](https://docs.vllm.ai/en/stable/features/speculative_decoding/).
