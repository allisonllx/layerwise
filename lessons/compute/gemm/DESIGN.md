# GEMM and kernel lab

Start with indexing and addition. Predict which inputs change when you move one cell in C. Step through a dot product, group neighbouring outputs into a tile and count values reused. Extend the same count to a ragged boundary. The next lesson applies this idea to fixed-size matrix instructions.

Return to the same tile in the lab. Predict whether one block fits, compare a shortlist for an identical workload and explain why the winner might change on real hardware. Use the teaching SM from GPU execution. Count padded multiply-adds, ideal masked input reads per block and a single output store per valid element. No split K, cache reuse across blocks, spills, rounding of resource allocations, launch latency or efficiency calibration. Compare separate bandwidth and compute floors under perfect overlap. A tie deserves measurement too.

Primary sources linked in the lessons cover NVIDIA GEMM, Triton matrix multiplication, CUDA best practices and Triton autotune.
