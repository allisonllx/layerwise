export const compute = [
  {
    id: 'layout',
    title: 'Tensor layouts',
    question: 'Can you transpose a matrix without moving a number?',
    description:
      'Find an element in a flat array. Change the view and see when PyTorch needs a copy.',
    keywords: 'PyTorch strides offset contiguous transpose tensor indexing',
    concepts: [
      ['Storage addresses', 'addresses'],
      ['Views and copies', 'views'],
    ],
  },
  {
    id: 'execution',
    title: 'From threads to memory',
    question: 'Why can one line of code take so many memory requests?',
    description:
      'Assign elements to threads, then follow a warp through global and shared memory.',
    keywords:
      'CUDA SM streaming multiprocessor coalescing blocks cache padding broadcast',
    concepts: [
      ['Thread mapping', 'mapping'],
      ['Bank conflicts', 'banks'],
    ],
  },
  {
    id: 'gemm',
    title: 'Matrix multiplication',
    question: 'How many times must the GPU fetch the same number?',
    description:
      'Build one output by hand, let a block reuse its inputs and count what happens at the edges.',
    keywords: 'GEMM matmul arithmetic intensity tiling masked loads Triton',
    concepts: [
      ['Dot products', 'product'],
      ['Tile reuse', 'tiles'],
      ['Edge tiles', 'edges'],
    ],
  },
  {
    id: 'precision',
    title: 'Mixed precision',
    question: 'What happens inside a matrix instruction?',
    description:
      'Fit a product into fixed-size fragments and follow a small contribution through a running sum.',
    keywords:
      'WMMA FP16 FP32 BF16 bfloat16 exponent significand floating point rounding',
    concepts: [
      ['Tensor cores', 'fragments'],
      ['Inside a float', 'bits'],
      ['Accumulation', 'accumulation'],
    ],
  },
  {
    id: 'quantization',
    title: 'Quantization',
    question: 'What fits in four bits?',
    description:
      'Compress a row of weights and watch one outlier change the precision available to its neighbours.',
    keywords:
      'quantisation INT8 INT4 clipping E4M3FN E5M2 MXFP4 MXFP8 E8M0 E2M1 reconstruction error',
    concepts: [
      ['Integer grids', 'integers'],
      ['Group scales', 'scales'],
      ['FP8 formats', 'variants'],
      ['Scaled FP8', 'fp8'],
      ['Microscaling', 'microscaling'],
    ],
  },
  {
    id: 'cooperation',
    title: 'Parallel cooperation',
    question: 'How can threads agree on where to write?',
    description:
      'Count the scores that pass a test, find their destinations and decide which intermediate values to keep.',
    keywords: 'prefix sum shared memory materialisation softmax Triton',
    concepts: [
      ['Reduction', 'reduction'],
      ['Prefix scan', 'scan'],
      ['Kernel fusion', 'fusion'],
    ],
  },
  {
    id: 'overlap',
    title: 'Asynchronous execution',
    question: 'When can the next batch start?',
    description:
      'Follow a transfer and its consumer on separate timelines. Use events to keep them in order.',
    keywords: 'CUDA events dependencies pipeline communication NCCL',
    concepts: [
      ['CUDA streams', 'streams'],
      ['Overlapping batches', 'pipeline'],
    ],
  },
  {
    id: 'tuning',
    title: 'Kernel laboratory',
    question: 'Which tile would you try first?',
    description:
      'Rule out tiles that exceed the hardware budget. Compare the remaining choices on the same matrix product.',
    keywords:
      'autotuning kernel lab occupancy registers arithmetic intensity roofline search Triton',
    concepts: [
      ['Resource limits', 'resources'],
      ['Tile search', 'lab'],
    ],
  },
] as const;
export type ComputeSlug = (typeof compute)[number]['id'];
