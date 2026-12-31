# Teaching review and worked examples

Start with the [four new foundations](foundations.md), read the [original walkthrough and verification record](learning-journey.md) or [browse the chapter checklist](coverage.md). The examples, screenshots and counts below document the earlier review, before the new opening scenes and transfer exercises.

## Previous review

Layerwise has eight tracks. The walkthrough covered 61 chapters in the five original models, 189 chapters in the other seven tracks and both sandboxes. The delivery sandbox is a separate entry in the Robotics catalogue. The serving sandbox is a separate route. The 15 added chapters keep all previous chapter addresses available.

## Try these two changes first

Start the site using [the local instructions](#run-the-checks). These examples work with either theme.

1. Open [Relative bias](http://localhost:3000/modern/position#relative). Watch the row for “cat” as you move the penalty from 0.3 to 0.4. The query is “it”. Cat starts one point ahead of dog but pays for three extra positions. The scores tie at a penalty of one third. At 0.4, cat scores 0.4 and dog scores 0.6. Open the calculation under the table to see why their shares are **29.5% and 36.0%**. All five words contribute to the denominator. A higher attention weight alone cannot settle what “it” refers to.
2. Open [Hybrid layers](http://localhost:3000/modern/reach#paths). Keep width four and three layers. Each local layer can move a message at most three places. Position 11 can hear from positions 2 through 11. The grid labels the source positions that have a possible path to one output. The cost below counts allowed pairs across **every** output. Each local layer costs 1 + 2 + 3 + 9 × 4 = 42 pairs. Switch to Hybrid. A full third layer costs 12 × 13 / 2 = 78 pairs. Reach grows from 10 to 12 inputs, while work grows from 126 to 162 pairs. A path permits influence without guaranteeing that the model preserves the detail.

[Relative bias with the denominator open](images/position-relative.png) · [Hybrid layers with a worked route](images/reach-paths.png)

## Why the earlier explanations could be hard to follow

| Where a reader could get lost | Change to the lesson |
| --- | --- |
| A score, vector or percentage appeared without its origin. | Mark invented inputs, show the operation and carry the result into the next step. The same state drives both labels and drawing. |
| A control changed several things at once. | Compare a fixed baseline with the change. A content vector sits next to its rotated version. A small graph shows what changed before and after an update. |
| A picture answered two questions at once. | Separate possible paths from total work, precision from range, activation memory from parameter storage and training history from a loss surface. |
| A new name arrived before there was a reason for it. | Keep the same task until the current method falls short. A running average motivates replacement. A wrong retrieval result gives the adapter a concrete job. |
| A reader could follow the animation without making a prediction. | Eleven optional questions use the same controls as the original model lessons. They ask about a changed condition and explain the consequence for either answer. |

The original reader’s strongest pattern is to follow one object, such as a pixel or a word, from a small decision back to the whole model. This echoes the local derivative in [3Blue1Brown’s backpropagation walkthrough](https://www.3blue1brown.com/lessons/backpropagation-calculus/) and the link between head visualisation and implementation in [Aleksa Gordić’s Transformer work](https://github.com/gordicaleksa/pytorch-original-transformer). Only public search summaries were accessible for Zaueytalks. No claims about specific clips rely on those summaries.

The two existing readers remain. [Prediction](../../components/prediction.tsx) supplies optional checks. [Equation](../../components/equation.tsx) typesets authored expressions with locally bundled KaTeX and MathML. The lessons use browser calculations with no new backend. Explanations can show intermediate arithmetic without putting all of it in the main path.

## Modern LLMs

The [track guide](../modern/README.md) links the primary papers and implementation examples. Six chapters were added across four lessons.

| Lesson | Reader’s task and new evidence |
| --- | --- |
| Position and order | Start with two orders of the same words. Inspect an invented embedding, pick a dimension pair, then follow position × frequency into sine and cosine. In RoPE, changing query y changes the content. Changing the gap changes the rotation. Sliding both positions together preserves the dot product. |
| Longer contexts | Contrast unseen positions with compressed local distances. Count turns during training, then compare the percentage of the original angular speed retained by PI, NTK-aware scaling and [YaRN](images/context-bands.png). The new LongRoPE chapter explores retained positions and per-pair factors. These controls cannot establish recall over the extended window. |
| Sharing attention memory | Count bytes before sharing heads. Follow the cached latent through a projection, then [move the matrix multiplication to the query](images/cache-absorption.png). The new absorption and packing chapters separate the content score from position and count the extra rotary key. |
| Selective attention | Read a row of the causal mask, mark sink positions and trace a path through changing layer types. A retained sink cannot recover an evicted key. Averaging a block for sparse selection can conceal a strong individual match. |
| Attention as memory | Multiply each sensor’s total **and count** by the query share. Test a zero denominator, then replace averaging with a faded state, a prediction error and a corrective write. Compare a common decay with Kimi’s per-coordinate retention. |
| Inside a decoder block | The new branches chapter follows the word “bank” through attention and a local feature update. Shift and scale the same input to distinguish centring from rescaling. The new [activation plot](images/block-activation.png) leads from ReLU and GELU to multiplying a second feature in GEGLU and SwiGLU. |
| Mixture of experts | Move expert A’s logit, inspect its share and separate the choice of experts from the mixing weights. Compare shared, routed and compressed branches. Count active weights and exchanged bytes alongside the cost of extra projections. |
| Paths through depth | A new residual sum shows what each layer receives before introducing a choice over earlier updates. Compare individual sources with groups in Block AttnRes, then see what repeated mixing preserves and what distinctions it can erase. |

## Training and alignment

The [track guide](../training/README.md) includes the primary objectives. Six new chapters connect the same two answers, 4 and 5, to different sources of supervision.

| Lesson | What to investigate |
| --- | --- |
| Learning from errors | Change the target at even odds. The loss stays at ln 2, while the slope changes sign. The new [slope view](images/gradients-slope.png) checks a tangent against a finite move. Follow the score slope to a weight and bias. Then [combine two returning slopes](http://localhost:3000/training/gradients#paths) and find out why the same update can help one answer and hurt another. |
| Choosing an update | Compare one accumulated gradient with sequential steps. The new history view plots what happened over time, including fluctuations from changing examples. Inspect momentum, AdamW’s corrected moments and Lion’s sign step. |
| Training memory | Trace which inputs are live during each operation. Contrast checkpoint replay with caching representation gradients for a shared loss. |
| Distributed training | Count examples before averaging across workers. Follow gradients, parameters and optimiser states as replication gives way to sharding. |
| Fine-tuning | Mask targets, then [step through the two LoRA factors](images/finetuning-lora.png). The new budget and [retriever](images/finetuning-retriever.png) chapters put the parameter count beside a task. In QLoRA, two weights per scale happen to reconstruct all four inputs that affect the logits exactly. Other weights still change. |
| Learning preferences | The new comparison chapter applies the same label to a scorer and a writer. Follow each log ratio into DPO. Even a strongly preferred answer can have zero relative margin if the reference agrees. Small nonzero gradients remain visible. |
| From reward to gradient | Save a sampled reply before calculating its advantage. Switch [the distribution used for averaging](images/policy-direction.png) in the new KL chapter. With probabilities 0.8 and 0.5, policy-first KL is about 0.193 nats and reference-first KL is about 0.223. Both vanish at agreement. |
| Reusing replies | Compare critic and actor updates. Expand [the PPO calculation](images/relative-clipping.png) to follow probability, ratio, log odds, loss slope and next probability. For GRPO inspect each reply’s contribution and try four equal rewards with a nonzero reference penalty. |
| Testing the reward | Train on an easy-to-exploit score, switch off the bonus and audit held-out prompts separately. Higher reward can coexist with worse answers. |

## Corrections and qualifications to the adapter walkthrough

The reference was useful for its chain of calculations. The examples here are independent. The separate training script, dataset, checkpoint and private run described in the notes were outside this review.

- **Shapes and count.** For a frozen d-by-k matrix, A has r rows and k columns, B has d rows and r columns. The update has rank at most r. Each adapter learns r(k + d) numbers. For 12 layers, 3 square projections of width 768 and rank 8 the count is 36 × 1,536 × 8 = **442,368**. Q and V alone give 294,912. Adding K and the output projection gives 589,824. Adding both feed-forward matrices of width 3,072 to all four gives 1,327,104. These are conditional counts based on [dimensions published for BGE base](https://huggingface.co/BAAI/bge-base-en-v1.5/blob/main/config.json). Actual target names and extra trainable heads matter.
- **Initialisation.** In [standard LoRA](https://arxiv.org/abs/2106.09685), a nonzero A and zero B preserve the base output at initialisation. The data gradient on A starts at zero. B can receive a gradient if the projected input and loss signal permit it. Freezing a matrix still permits backpropagation through that operation. A trainable head can receive gradients too. Initialisers differ across implementations.
- **Rank and gain.** Setting α = 2r fixes the forward multiplier α/r at 2. It cannot fix the update norm, learning speed or stability across ranks. The optimiser still determines how gradients change parameters. [Rank-stabilised LoRA](https://arxiv.org/abs/2312.03732) uses α/√r to address weakening adaptation as rank increases. The experiments make no universal recommendation about rank, learning rate, dropout, warmup or training duration.
- **Task and loss.** [PEFT’s task wrapper](https://huggingface.co/docs/peft/en/package_reference/peft_model) alone does not pick a pooling rule, normalise sentence vectors or supply a retrieval objective. In the toy retriever, two fixed document vectors compete against one normalised query. With temperature 0.5, scores 0.6 and 0.8 give logits 1.2 and 1.6. Boarding receives about 40.1%, producing a loss near 0.913. One update puts Boarding first. At temperature 2 it takes four updates here. These are calculations on one invented query. Updating a shared document encoder could require rebuilding the index.
- **Temperature and negatives.** Lower temperature sharpens the softmax and scales its input derivative. For an easy match the error factor can shrink toward zero. Hard negatives can also be valid answers. A larger pool alone guarantees neither lower variance nor stable training. Compare [DPR’s in-batch setup](https://arxiv.org/abs/2004.04906) and [PEFT’s adapter options](https://huggingface.co/docs/peft/en/developer_guides/lora).
- **Three separate operations.** [Gradient clipping](https://docs.pytorch.org/docs/2.16/generated/torch.nn.utils.clip_grad_norm_.html) limits the gradient norm before optimisation. It does not impose that same limit on the eventual adaptive step. [AdamW](https://arxiv.org/abs/1711.05101) shrinks the parameter separately from the moment calculation. Adding an L2 term to the loss generally changes those moments. A [cosine schedule](https://docs.pytorch.org/docs/2.16/generated/torch.optim.lr_scheduler.CosineAnnealingLR.html) changes the learning rate over calls to the scheduler.
- **Storage.** The [QLoRA](https://arxiv.org/abs/2305.14314) exercise counts packed NF4 weights and scales separately. It omits double quantisation, paged optimisers and alignment overhead. In this eight-weight example two weights per scale use 4 bytes of codes and 16 bytes of scales, exceeding the 16-byte FP16 base.

## Precision and deployment

Three new chapters connect representation to a practical choice. [Inside a float](images/precision-bits.png) decodes the fields of the stored number. At 2,049, the next tick above 2,048 is 2,050 in FP16 and 2,064 in BF16. Only the first comparison is a tie. FP32 stores 2,049 exactly. The format comparison distinguishes [E4M3FN and E5M2](https://onnx.ai/onnx/technical/float8.html), including special values. The demo saturates overflow to make the endpoint inspectable.

[Microscaling](images/quantization-microscaling.png) keeps 32 weights together. Moving the peak from 6 to 7 doubles this example’s MXFP4 scale. A neighbouring 0.5 becomes 0.25 in code units and rounds to zero under ties-to-even. The example uses a ceiling power-of-two scale to fit the peak. Other scale selection and saturation rules can change that outcome. Compare the [OCP specification](https://www.opencompute.org/documents/ocp-microscaling-formats-mx-v1-0-spec-final-pdf), [gpt-oss configuration](https://huggingface.co/openai/gpt-oss-20b/blob/main/config.json), [model card](https://cdn.openai.com/pdf/419b6906-9da6-406c-a19d-1bb078ac7637/oai_gpt-oss_model_card.pdf) and [Transformer Engine’s MXFP8 documentation](https://docs.nvidia.com/deeplearning/transformer-engine/features/low_precision_training/mxfp8/mxfp8.html). A checkpoint format by itself establishes neither the arithmetic used by every layer nor a hardware speedup.

## Changes elsewhere in the library

| Track | What to try |
| --- | --- |
| [Models and methods](../MODEL-NOTES.md) | Inspect the first word’s changing softmax denominator in Transformer, the T bar in CNN, one pair versus the training average in CLIP, noise inversion in Diffusion and retention versus writing in Mamba. Each ending now links to a related experiment in another track. |
| [Inference systems](../inference/README.md) | Trace a generated token, an idle queue slot, the fifth token’s block address, a split prefill and a rejected draft. Inspect occupancy, [online softmax](images/flash-online.png), distributed placement and the individual requests paying a transfer cost. |
| [GPU programming](../compute/README.md) | Follow an address into a memory transaction, a shared bank and a matrix tile. Identify padding, prefix offsets, materialised results and the first resource or dependency that prevents an optimisation. |
| [Robotics](../robotics/README.md) | Follow the same book delivery through joints, control forces, localisation, demonstrations, returns, route denoising, action decoding, [world-model targets](images/world-models-targets.png), planning, uncertain tests and the sandbox. |
| [Safety and interpretability](../../lib/safety-catalog.ts) | Compare proxy and task scores, evaluator gaming and shifted tests. Separate a readable signal from a causal contribution with interventions. Inspect population mix, oversight capacity, permissions and [a rollback replay](images/agents-rollback.png). |
| [Search and retrieval](../retrieval/README.md) | Follow the ferry question through pooled vectors, [a contrastive update](images/contrastive-pairs.png), word scoring, graph traversal, cluster probes, compression, rank fusion, reranking, evidence selection and the final metrics. |

## Run the checks

From the directory with package.json, use Node 22.13 or newer. The local review used Node 26.6.0. Run `npm ci` in a fresh checkout and `npm run dev` for the development site. Open [the library](http://localhost:3000/). To check the production build, stop the development server first if you want to reuse its port.

```sh
npm run lint
npm test
node_modules/.bin/tsc --noEmit --incremental false
npm run build
npm start -- --hostname 127.0.0.1 --port 8899
```

In a second terminal with Chromium and Playwright available, point NODE_PATH at the directory that contains Playwright. The repository’s [workflow](../../.github/workflows) shows how to install it separately. It is only used for verification.

```sh
export BASE_URL=http://127.0.0.1:8899
node --experimental-strip-types scripts/check-systems-browser.mjs
NARROW=1 node --experimental-strip-types scripts/check-safety-browser.mjs
node --experimental-strip-types scripts/check-robotics-browser.mjs
```

## Verification record

- The baseline passed lint, type checking, the production build and 202 tests. Final runs passed the same checks with **222 tests**, zero failed or skipped. Next.js reported an unrelated parent lockfile and Node reported a module registration deprecation. Neither blocked the build.
- Independent reviewers walked the chapters sequentially in Chromium. The review covered 61 original model chapters, 57 Modern and Training chapters, 74 GPU, Retrieval and Safety chapters, 59 Systems and Robotics chapters including the delivery sandbox, and both serving sandbox modes.
- The shared browser script passed 256 chapter and viewport combinations at 375 and 1,440 pixels, plus theme, navigation, library search, serving sandbox and original lesson checks. Robotics passed 64 combinations. Safety passed 90 at 320, 390 and 1,440 pixels. A further pass opened all disclosures in the 189 non-sandbox chapters of the shared reader at 320 pixels. No horizontal spill or browser errors were reported in these runs.
- Reviewer findings led to corrected position interpolation shading text, bias gradients, small DPO values, a QLoRA tie, both actor updates, block numbering, draft-dependent wording, sensor assumptions, rounding and mobile labels. The last question and actor-score changes passed 70 focused checks at 320 and 1,440 pixels. All five links from the original models reached the intended chapter at both 320 and 1,340 pixels. The recovered diffusion pixel consistently reads −0.88 at all three shown noise levels, with all 100 recording levels checked numerically.
- Browser checks use emulated viewports. There was no physical-device, screen-reader, Safari or Firefox pass, learner outcome study or new hardware benchmarking. A useful follow-up is to ask first-time readers to predict the score crossover, the two-hop route and the first nonzero adapter gradient with the figures hidden.
