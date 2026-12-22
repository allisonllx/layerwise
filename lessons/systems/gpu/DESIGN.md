# From a warp to a worker pool

## GPU execution

Given basic arrays and a kernel (a program launched on the GPU), predict why two launches with the same thread count could reach different speeds. Pack blocks on one SM by changing registers and shared memory. Trace one warp load by changing stride and alignment. Finally change arithmetic work per byte and read the two ceilings on a roofline plot. Avoid equating occupancy with utilization or requested sectors with DRAM reads. Use a fictional SM, not an occupancy calculator. Verify block caps, resource conservation, manually counted 4/5/32 sectors, ridge point and both slopes. Sources include NVIDIA CUDA Best Practices on occupancy and coalescing and Nsight Compute on rooflines.

## FlashAttention

With dot products, softmax and the GPU hierarchy, decide when avoiding intermediate memory traffic could pay off. Grow a dense head, carry a scalar weighted sum through tiles while changing a late score, then trade query tile size against K/V rereads. Count requested bytes of a specific unfused baseline and a fused query-major loop, not cache misses or elapsed time. Check dense vs streamed outputs for many partitions and extreme logits, array sizes and both sides of a traffic crossover. Sources include Dao et al., FlashAttention and FlashAttention-2, Milakov and Gimelshein and the Triton fused attention tutorial.

## Distributed inference

Given a Transformer block and prefill/decode, choose where to split work and identify which dependency limits progress. Compare two copies to two row-parallel shards with one required exchange. Follow independent forward microbatches through stages. Route tokens to experts and see stragglers. Finally split phases and price a KV handoff. Use simplified uniform compute, full-duplex links and explicit barriers. Check per-device payloads, stage ordering, token conservation, unit conversions and break-even thresholds. Sources include Megatron Core, NCCL, PipeDream, vLLM and DistServe. Each lesson links the references directly.
