# A request's lifetime in memory

These lessons assume the reader knows causal attention, KV (key and value) storage and prefill. They can be taken together or apart.

## Paging

Afterwards a reader should be able to decide whether a request fits, translate a token to its physical slot, and explain when two requests can share that slot.

- Start with five live sequences. Free two, then admit the same adjustable request under two policies. A contiguous first fit and a paged first fit operate on the same eight two-token blocks. Neither compacts. Sweep sizes across longest run and total capacity.
- Replay appends through the holes, inspect each new address via division and remainder, then release the sequence. Distinguish tail space from holes. Verify uniqueness, physical slot accounting, reclamation and addressing at every boundary.
- Change one word in an eight-token toy prompt, change block size and release the original. Only complete common blocks share storage. Count references and physical savings, including a suffix that looks identical after divergence. Test every choice with both release states.

[Kwon et al.](https://arxiv.org/abs/2309.06180) and [vLLM's walkthrough](https://vllm.ai/blog/2023-06-20-vllm) motivate fixed blocks and indirection. [vLLM's design](https://docs.vllm.ai/en/latest/design/prefix_caching/) explains extra cache identity inputs, full blocks and eviction. The model omits kernels and timing.

## Tiering

Afterwards a reader should be able to predict eviction, calculate the cost of retrieving an idle prefix, and choose whether to offload given locality and bandwidth.

- Step a serial request trace through a cache of adjustable size. Reorder on every hit and evict the least recently used inactive prefix. Test membership, hit counts, and recency after each step.
- Compare two serial links against recomputation. Expose both fixed latency and size divided by bandwidth. Use binary units throughout and test by hand at known powers of two.
- Price the full trace with the same GPU cache and workload under discard, host backing, or storage backing via host. Charge writes as well as reads, retain immutable backing copies, and switch to a no-reuse workload. Check data conservation and total time by independent event counts.

[vLLM's design](https://docs.vllm.ai/en/latest/design/prefix_caching/) gives the free queue and cache identity constraints. [SGLang HiCache](https://docs.sglang.io/docs/advanced_features/hicache_best_practices) motivates multi-tier storage, staging and prefetch. Equal independent prefixes and serialized transfers isolate costs. This teaching model does not emulate either scheduler.
