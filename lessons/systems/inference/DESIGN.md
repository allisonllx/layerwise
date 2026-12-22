# What happens between two words?

A reader should be able to count forward passes and cached positions, distinguish first response from sustained delivery, and decide whether faster arithmetic could help. Start with the next-token prediction from Inside a Transformer. No GPU knowledge assumed.

1. Replay a fixed completion from the bank example, with the full context and one prediction per step. Follow “bank” back into the input on pass two.
2. Replay the same prediction with and without caching. Compare saved and recomputed positions. Full causal attention, no sampling or early stop. Verify prefill emits token one, the last emitted token is pending, and processing the full prefix gives a triangular sum.
3. Stretch the context and change KV head count. Count two vectors per layer per KV head per processed position. Compare ideal payload with a fixed budget. Check exact fit, overflow and units.
4. Change prompt and reply sizes, queue time and hardware balance. Plot two time bounds for a dense operation and an output timeline. Check phase crossover, a single output, and that queueing changes time to first token but leaves decode gaps alone.

Primary references in the lesson cover Transformers cache layout, Pope et al. for the compute and bandwidth argument, PagedAttention for prefill and generation, and NVIDIA for metric boundaries. The performance illustration deliberately isolates dense weight traffic, so it cannot predict long-context attention latency.
