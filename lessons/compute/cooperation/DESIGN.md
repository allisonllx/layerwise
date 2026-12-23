# Cooperation and overlap

Readers know arrays, addition and the difference between CPU and GPU. A batch of scores has eight rows. Keep the entries above a cutoff. The examples start with the counts because a reader can check them by hand.

1. Predict how many dependent rounds are needed to size a packed array, find each row's starting address, then account for the traffic saved by fusing the comparison with the count. Play the pairwise reduction, then follow one column through Hillis–Steele inclusive scan and shift to exclusive offsets. Count ideal logical bytes for FP32 scores, byte masks and int32 counts with and without keeping the mask. No overflow, spills, caches, packing pass or claims about runtime.
2. Predict which dependencies protect a batch and when overlapping communication helps. Compare a single stream, an unsafe attempted overlap and an event wait. Then vary independent batch count, transfer time and kernel time for an ideal two-stage pipeline. Each stage serves one batch at a time in order, with two rotating buffers and no contention or launch overhead. Compare with the same work in one stream. Copy and kernel durations are illustrative, results stay on device.

Primary references linked in each lesson include NVIDIA GPU Gems 3 chapter 39, Triton fused softmax, torch.sum, the CUDA programming and best practices guides, and NCCL stream semantics.
