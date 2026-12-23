import type { SystemSlug } from '../../lib/systems-catalog';

// Each link opens the exact release and lines used in the reading exercise.
export const implementation = {
  inference: {
    title: 'Which dimension grows with each token?',
    source: 'Transformers v4.57.1 · DynamicLayer',
    url: 'https://github.com/huggingface/transformers/blob/v4.57.1/src/transformers/cache_utils.py#L84-L121',
    trace:
      'Read the shape at the top of DynamicLayer. Count back two axes to see why both calls to torch.cat in update use dim=-2. When “bank” becomes input, the sequence length grows from six to seven.',
    difference:
      'Our memory estimate counts the stored keys and values. This cache also copies the old entries when it joins the tensors, so a longer prompt can make each update more expensive.',
  },
  batching: {
    title: 'Can the scheduler skip a request?',
    source: 'vLLM v0.10.2 · Scheduler.schedule',
    url: 'https://github.com/vllm-project/vllm/blob/v0.10.2/vllm/v1/core/sched/scheduler.py#L474-L486',
    trace:
      'Find the break after allocate_slots. If the next request can’t get KV blocks, this loop stops admitting requests, even if a smaller one could fit.',
    difference:
      'Our backfill policy would try the smaller request. vLLM does skip ahead for some other delays. Scroll up to line 340 and follow the continue when a request is waiting for its cache from another worker.',
  },
  paging: {
    title: 'Can a free block still hold a useful prefix?',
    source: 'vLLM v0.10.2 · BlockPool',
    url: 'https://github.com/vllm-project/vllm/blob/v0.10.2/vllm/v1/core/block_pool.py#L236-L267',
    trace:
      'Start in free_blocks with two readers. Watch ref_cnt fall to one and then zero. Only the second release puts the block on the free list.',
    difference:
      'The shared prefix example ends there. With prefix caching, a match can still rescue that block before eviction. Look just above at how touch removes it from the free list.',
  },
  chunking: {
    title: 'How large can the next chunk be?',
    source: 'vLLM v0.10.2 · Scheduler.schedule',
    url: 'https://github.com/vllm-project/vllm/blob/v0.10.2/vllm/v1/core/sched/scheduler.py#L416-L436',
    trace:
      'Follow num_new_tokens for a waiting prompt with 12 tokens left. With chunking enabled and seven tokens of budget left, the scheduler can take seven. What if long_prefill_token_threshold is four? That limit applies first, leaving three tokens of budget.',
    difference:
      'In the decode-first example, one new prompt can use the entire remaining budget. A separate cap can leave room for another request in the same call.',
  },
  speculation: {
    title: 'Where does the correction come from?',
    source: 'vLLM v0.10.2 · Greedy verification',
    url: 'https://github.com/vllm-project/vllm/blob/v0.10.2/vllm/v1/sample/rejection_sampler.py#L438-L481',
    trace:
      'Find tl.store in the greedy loop. It writes the target’s choice before checking for a mismatch. That leaves the correction in the output even when rejected turns true and later guesses are skipped.',
    difference:
      'Our examples always take the most likely token. For random sampling, the next function uses a probability test and can draw a replacement from a different distribution.',
  },
  gpu: {
    title: 'How many blocks fit on a real GPU?',
    source: 'CUDA Samples v12.5 · Occupancy',
    url: 'https://github.com/NVIDIA/cuda-samples/blob/v12.5/Samples/0_Introduction/simpleOccupancy/simpleOccupancy.cu#L61-L84',
    trace:
      'In reportPotentialOccupancy, follow numBlocks into activeWarps. For a block of 128 threads and a warp of 32, each resident block adds four warps. Where does the maximum come from?',
    difference:
      'We fixed the ceiling at 64 warps. The sample queries the device and asks CUDA how many blocks of this particular kernel fit. You still need to time the kernel to learn how fast it runs.',
  },
  flash: {
    title: 'What changes when a larger score arrives?',
    source: 'Triton v3.4.0 · Fused attention',
    url: 'https://github.com/triton-lang/triton/blob/v3.4.0/python/tutorials/06-fused-attention.py#L61-L90',
    trace:
      'Find alpha in _attn_fwd_inner. When the running maximum rises, alpha drops below one. Follow it into both acc, the weighted sum, and l_i, the total weight. Rescaling only one would change the answer.',
    difference:
      'The lesson traces one row with scalar values. Triton updates several rows together and applies each row’s correction to every channel of its output.',
  },
  distributed: {
    title: 'Which GPU should add the bias?',
    source: 'vLLM v0.10.2 · RowParallelLinear',
    url: 'https://github.com/vllm-project/vllm/blob/v0.10.2/vllm/model_executor/layers/linear.py#L1304-L1331',
    trace:
      'Follow output_parallel through the all-reduce in forward. Suppose the two partial results are 2 and 3 and the layer adds a bias of 1. If both GPUs add it before the sum, you get 7 instead of 6.',
    difference:
      'Our example adds only partial products. When this layer includes the bias in the multiplication step, only rank 0, the first GPU in the group, adds it.',
  },
  tiering: {
    title: 'Does eviction always need a transfer?',
    source: 'SGLang v0.5.3 · HiRadixCache',
    url: 'https://github.com/sgl-project/sglang/blob/v0.5.3/python/sglang/srt/mem_cache/hiradix_cache.py#L324-L371',
    trace:
      'In evict, follow a prefix with a host copy through _evict_backuped. The GPU space is released without another write. Now follow a prefix without a copy under the write_back policy. What must finish first?',
    difference:
      'Our queue holds whole documents. SGLang considers the ends of branches in a tree of shared prefixes and skips entries still locked by readers.',
  },
} satisfies Record<
  SystemSlug,
  {
    title: string;
    source: string;
    url: string;
    trace: string;
    difference: string;
  }
>;
