# GPU programming and numerical computing

Open `/#compute` or start with `/compute/layout`. The eight lessons contain 22 chapters. Readers need basic arrays, addition and multiplication. The first exercise explains indexing. Each lesson includes a deeper calculation, a connection to an implementation and a source list.

## What to try

1. **Tensor layouts** · `/compute/layout#views`\
   With a 3 × 4 view starting at slot 2, entry [0, 1] of the transpose reads slot 6, or 24 bytes from the storage base. A packed copy puts that same value at slot 1 in a new allocation. This example assumes ordinary positive strides and float32. See [PyTorch views](https://docs.pytorch.org/docs/2.9/tensor_view.html) and [storage offsets](https://docs.pytorch.org/docs/2.9/generated/torch.Tensor.storage_offset.html).
2. **From threads to memory** · `/compute/execution#banks`\
   A warp touching 32 aligned adjacent float32 values requests four 32-byte sectors. In the transpose, the other side can touch 32 sectors. Shared memory can stage the exchange. A column with pitch 32 maps 32 distinct words to one bank. Pitch 33 visits every bank and pitch 34 visits 16. A same-word broadcast is different. Compare [CUDA’s programming model](https://docs.nvidia.com/cuda/cuda-programming-guide/01-introduction/programming-model.html) and [NVIDIA’s transpose](https://developer.nvidia.com/blog/efficient-matrix-transpose-cuda-cc/).
3. **Matrix multiplication** · `/compute/gemm#product`\
   Trace 1 × 1 + 2 × 3 + 3 × 2 = 13. Group outputs, then add a ragged boundary. For M = 5, N = 7, K = 5 with 4 × 4 tiles and K steps of two, useful work is 350 FLOPs. The padded product issues 2 × 8 × 8 × 6 = 768 FLOPs. Compare [NVIDIA’s GEMM guide](https://docs.nvidia.com/deeplearning/performance/dl-performance-matrix-multiplication/index.html) and [Triton matrix multiplication](https://triton-lang.org/main/getting-started/tutorials/03-matrix-multiplication.html).
4. **Mixed precision** · `/compute/precision#accumulation`\
   Try storing 2,049 and compare the gaps between adjacent numbers in FP16, BF16 and FP32. For a 16 × 16 output, increasing K from 16 to 17 adds a second 16-term step. In a separate serial sum, FP16 rounds 2048 + 1 back to 2048 at each step. FP32 can accumulate all 15 ones. The experiment isolates input and accumulator rounding. Hardware can use another internal order or precision. See [CUDA warp matrix functions](https://docs.nvidia.com/cuda/archive/12.6.0/cuda-c-programming-guide/index.html#warp-matrix-functions) and [PTX](https://docs.nvidia.com/cuda/parallel-thread-execution/index.html).
5. **Quantization** · `/compute/quantization#scales`\
   A symmetric INT4 range of −7 through 7 with scale 0.25 reaches only ±1.75. Eight packed codes take four bytes. One FP32 scale adds four bytes, four scales add sixteen. Compare clipping and rounding on the same row, then inspect finite E4M3FN encodings. Compare E4M3FN and E5M2, then change the peak of a 32-weight MX block. Error here concerns reconstructed weights only. See [TensorRT](https://docs.nvidia.com/deeplearning/tensorrt/latest/inference-library/quantized-types-schemes.html), [ONNX](https://onnx.ai/onnx/technical/float8.html) and [FP8 formats](https://arxiv.org/abs/2209.05433).
6. **Parallel cooperation** · `/compute/cooperation#scan`\
   Reduce eight row counts in three rounds. In the parallel scan, row five has an inclusive sum of 14 and starts at offset 14 − 5 = 9. Fusing comparison and counting avoids a byte written and a byte read per item when the mask is discarded. Packing itself is outside the count. See [GPU Gems 3, chapter 39](https://developer.nvidia.com/gpugems/gpugems3/part-vi-gpu-computing/chapter-39-parallel-prefix-sum-scan-cuda) and [Triton fused softmax](https://triton-lang.org/main/getting-started/tutorials/02-fused-softmax.html).
7. **Asynchronous execution** · `/compute/overlap#pipeline`\
   With two independent stages taking 4 ms each, three batches take 24 ms serially and 16 ms with two buffers under ideal overlap. An unsafe dependency earns no time estimate. Transfers and kernels each use one resource and have fixed illustrative durations. See [CUDA asynchronous execution](https://docs.nvidia.com/cuda/cuda-programming-guide/02-basics/asynchronous-execution.html) and [NCCL streams](https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/usage/streams.html).
8. **Kernel laboratory** · `/compute/tuning#lab`\
   Compare nine tiles on each shape. On Narrow, extra rows can waste arithmetic. Change the available bandwidth and inspect tied bounds. See [Triton autotuning](https://triton-lang.org/main/python-api/generated/triton.autotune.html) and [CUDA best practices](https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html).

## Why a separate track?

The [GPU execution lesson](../../lessons/systems/gpu) already links occupancy, coalescing and roofline limits to serving. [FlashAttention](../../lessons/systems/flash) shows how online softmax avoids an intermediate matrix. These remain entry points. Here the reader works in the other direction, from array offsets to the code and resources for a kernel. A transpose, a dot product and a score filter each carry through multiple chapters. The final experiment returns to the matrix tile. Adding a standalone dashboard would have separated the estimates from their derivation.

The [catalog](../../lib/compute-catalog.ts) feeds search, navigation and static routes. The [shared reader](../../lessons/systems/reader.tsx) loads one lesson at a time. See the designs and executable examples for [layouts](../../lessons/compute/layout), [matrix products](../../lessons/compute/gemm), [precision](../../lessons/compute/precision) and [cooperation](../../lessons/compute/cooperation).

## What the lab estimates

For output M × N and dot length K, tile H × W and K step D, set R = ceil(M/H), S = ceil(N/W), T = ceil(K/D). Each valid two-byte input is read once per block that uses it. Each valid four-byte output is written once.

- Bytes = 2K(MS + NR) + 4MN. Useful arithmetic intensity = 2MNK / bytes.
- Issued FLOPs = 2RSTHWD. Pad computation, mask memory accesses.
- A block of 128 threads uses 24 + ceil(HW/128) registers per thread and 2(H + W)D bytes per input buffer. The resource chapter toggles one or two buffers. The comparison uses two. Apply the same teaching SM limits as in GPU execution. No fitting block means no estimate.
- Ideal duration in µs = max(issued FLOPs / peak TFLOP/s, bytes / bandwidth in TB/s) / 1,000,000. A 1024³ product at 64 TFLOP/s and 1 TB/s with 128 × 128 × 32 tiles gives 33.55 µs of arithmetic and 37.75 µs of transfers. The latter sets the bound in this model.

These are illustrative rates and analytical counts. The lab assumes perfect overlap and no cache reuse across blocks. Caches can reduce actual traffic. It omits launch and scheduling overhead, spills, hardware allocation granularity, synchronization, transaction waste and contention. Occupancy limits feasibility. It cannot predict achieved throughput. A real autotuner benchmarks viable configurations and checks output accuracy.

## Review

For current checks and examples see the [teaching review](../teaching/README.md). The original verification record follows.

Use the [shared verification procedure](../TRACKS.md) and [browser setup](../inference/README.md#verification-record). Run `node --experimental-strip-types --test lessons/compute/*/test.mjs` to isolate the 22 GPU tests. Limit browser checks with `ONLY=layout,execution,gemm,precision,quantization,cooperation,overlap,tuning`. The browser suite checks hand calculations as well as navigation and controls.

### Local verification record

- `npm test` passed 98 tests, including 22 for GPU programming and 14 for Modern LLMs. `npm run lint`, `node_modules/.bin/tsc --noEmit --incremental false` and `npm run build` passed. Next.js warned about an unrelated lockfile outside the repository and a deprecated Node module registration API.
- Against the production build, `node --experimental-strip-types scripts/check-systems-browser.mjs` passed all 69 chapters of the shared reader at 375 and 1440 pixels plus the library, five original model routes and sandbox checks. The 42 Modern LLMs and GPU chapters also passed at 320 and 860 pixels. The checks exercised both themes and reported no console or page errors.
- Independent reviewers checked the math and references, walked through each lesson in order and inspected both themes. Corrections included the transition from finding a maximum to summing counts, zero-based scan offsets, the INT8 scale comparison, mobile timer labels, matrix alignment and keyboard focus.
- Chromium viewports cannot establish physical phone, screen reader, Firefox or Safari behaviour. Further work should include assistive technology and learner testing. Hardware measurements could be added as separate, reproducible reference traces if suitable ones become available.

[Storage](1440-layout-addresses.png) · [Bank conflicts](1440-execution-banks.png) · [Dot product](1440-gemm-product.png) · [Kernel laboratory](1440-tuning-lab.png) · [Mobile FP8](375-quantization-fp8.png) · [Mobile scan](375-cooperation-scan.png) · [Mobile lab](375-tuning-lab.png)
