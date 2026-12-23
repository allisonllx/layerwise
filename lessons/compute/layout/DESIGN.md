## 1 · Tensor layout

Readers need only rows, columns and zero-based indices. Follow a feature from a 3 × 4 table to a flat buffer, then decide when a transpose can share that buffer. Row highlights show the jump between successive features. The worked PyTorch slice uses positive strides and default contiguous order. Offset and stride count elements, byte distances assume float32. The model excludes overlapping views and singleton dimensions.

Primary references include PyTorch’s [view semantics](https://docs.pytorch.org/docs/2.9/tensor_view.html), [stride](https://docs.pytorch.org/docs/2.9/generated/torch.Tensor.stride.html) and [storage offset](https://docs.pytorch.org/docs/2.9/generated/torch.Tensor.storage_offset.html).

## 2 · GPU execution

Starting from that transpose, predict which side of a copy coalesces and design a scratchpad layout that avoids bank conflicts. Each block owns a full tile. Both direct mappings must visit every input and output once. The sector model assumes separate aligned 64 × 64 float32 buffers, one scalar instruction at a time, 32 lanes and 32-byte sectors. Shared reads map consecutive 32-bit words to 32 banks. Count each distinct word per bank once. The diagrams count requests before cache effects and exclude actual timing, scheduling and occupancy. The inference track covers occupancy and roofline analysis separately.

Primary references include NVIDIA’s [CUDA programming model](https://docs.nvidia.com/cuda/cuda-programming-guide/01-introduction/programming-model.html), [memory optimizations](https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html) and [tiled transpose](https://developer.nvidia.com/blog/efficient-matrix-transpose-cuda-cc/).
