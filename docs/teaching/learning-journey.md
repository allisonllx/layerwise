# What can a reader explain on their own?

[Chapter checklist](coverage.md) · [Design guide](../DESIGN.md) · [Earlier worked examples](README.md) · [Run locally](../../README.md#run-locally)

The Transformer opens with two trips to the bank. The CNN asks what a small patch of pixels can tell us about a much larger picture. Both give the reader a question they can answer before they know any notation. Later, they can point to the operation that changed their answer. In several newer lessons the first decision was which slider to move, and the reason for moving it came after the calculation.

This pass adds **33 optional opening scenes** and **seven numbered chapters**. The new chapters cover a trainable classifier, sinusoidal pairs, two kinds of distance bias, a full rotary head, testing long-range clues against a memory budget, one standard attention head and a frozen tutor with a trainable correction. The existing chapters keep their addresses. Each opening has its own `#story` link. Readers can use the chapter picker or a saved link to go straight to the mechanism.

## Try one change in each track

The examples below run locally on port 3000. The screenshots show the same exercises after a choice. They come from Chromium at desktop or phone widths, with extra height where necessary to show a complete example.

| Track | Experiment | What the comparison explains |
| --- | --- | --- |
| Inside AI models | [Train a bank classifier](http://localhost:3000/transformer#meaning) · [Journal](images/journeys/bank.png) | The next word stays “cat” in both sentences. Before attention the two inputs to the classifier are identical. After the block they differ slightly. With fixed centring and magnification, one gradient step changes the probabilities of the money label from 50% each to 25.8% and 74.2%. These are predictions on the two training examples. |
| Modern LLMs | [Keep one end of a mystery](http://localhost:3000/modern/context) · [Playbook on mobile](images/journeys/mystery.png) | Cutting the book loses either the clue or the question. Fitting both into the available range raises a new problem. How much does a one-word change still move each pair? |
| Inference systems | [Reuse the prefix](http://localhost:3000/systems/inference#cache) · [Journal](images/journeys/reuse.png) | The first pass builds six pairs. On the next pass the server can build seven more, or read six and build just one. The next output has yet to be fed back. |
| GPU programming | [Find Tuesday’s reading](http://localhost:3000/compute/layout) · [Playbook on mobile](images/journeys/readings.png) | Four consecutive readings belong to Monday. Counting to Tuesday gives a reason to learn stride. Follow the same value through a transpose and a packed copy. |
| Training and alignment | [Bypass the adapter](http://localhost:3000/training/finetuning#correction) · [Playbook](images/journeys/correction.png) | The original scores stay at 0.5 each. Four updates lift the probability of 4 to 90.6% for this one sum. Bypassing the adapter restores 50%. Now there is a reason to inspect the two factors and discover what happens when both start at zero. |
| Robotics and embodied AI | [Correct the position estimate](http://localhost:3000/robotics/localisation#fusion) · [Journal](images/journeys/estimate.png) | At step nine the tag reads 3.900 m against a prediction of 4.405 m. Applying about 52.5% of that negative difference moves the estimate to 4.14 m. A noisy measurement can move the estimate without improving it. |
| AI safety and interpretability | [Close every request](http://localhost:3000/safety/alignment#proxy) · [Journal](images/journeys/library.png) | The assistant can earn six points and deliver zero books. Keep this distinction between the recorded score and the real objective through evaluator choices, interventions and permissions. |
| Search and retrieval | [Choose a boarding rule](http://localhost:3000/retrieval/vectors) · [Journal on mobile](images/journeys/boarding.png) | The parking passage matches every search word. The useful boarding rule matches none. Both terminals are initially possible. Restricting the journey to North gives metadata filtering a purpose later. |

## Worked checks for Modern LLMs

**Position.** In the [eight-coordinate example](http://localhost:3000/modern/position#absolute) choose a learned row, then a position beyond the table. A learned row has one entry per coordinate. Pairing comes later when a sine and a cosine describe a point on a circle. In the rotary lab, sliding both tokens applies a common rotation to fixed content. A full turn at gap 12 follows from the example’s 30° step. A head with multiple speeds has no such general 12-slot rule. See [nanoGPT’s embedding lookup](https://github.com/karpathy/nanoGPT/blob/master/model.py), [RoFormer](https://arxiv.org/abs/2104.09864) and [ALiBi](https://arxiv.org/abs/2108.12409).

**Longer contexts.** A fast pair already saw many turns in training. Shrinking its step can make adjacent tokens harder to distinguish. A slow pair may have covered only part of a circle. Extending it unchanged takes it beyond that angular range. At 8×, the [fixed NTK-aware example](http://localhost:3000/modern/context#base) divides four speeds by 1, 2, 4 and 8. There are three intervals between four pairs, so the exponent decreases in thirds from 0 to −1. These are design choices for the illustration.

In the [YaRN example](http://localhost:3000/modern/context#bands) at 4×, pair 2 advances 0.01 radians per step. Over the 4,096-step span this gives 4,096 × 0.01 ÷ (2π) ≈ 6.519 turns. At thresholds 1 and 32, the original share is (6.519 − 1) ÷ 31 ≈ 0.17803. The interpolated speed is 0.01 ÷ 4 = 0.0025. The mixture gives 0.17803 × 0.01 + 0.82197 × 0.0025 ≈ **0.0038352 radians per step**. The [figure](images/journeys/yarn.png) uses unrounded values. The continuous frequency illustration leaves out attention scaling. The next exercise lets readers edit candidate divisors and a retained prefix. It does not run a LongRoPE search or measure long-context accuracy. See [Position Interpolation](https://arxiv.org/abs/2306.15595), [YaRN](https://arxiv.org/abs/2309.00071) and [LongRoPE](https://arxiv.org/abs/2402.13753).

**Sharing memory.** In [latent attention](http://localhost:3000/modern/cache#latent), the illustrative down-projection adds Mira’s first two coordinates and copies the third. The hidden state [2, −1, 1] becomes [1, 1]. The key and value expansions give [3, −1, 1] and [1, 0, 2]. The query [1, −1, 2] scores the key at 6 before scaling. [Regrouping the product](http://localhost:3000/modern/cache#absorption) gives a transformed query [3, 3] whose dot product with the cached [1, 1] also gives 6. For a fresh check use x = −2 and y = 2. Both paths give −6. The equivalence holds for this content computation. Compression itself can lose distinctions and a real model also handles position. See [DeepSeek-V2 `2.1](https://arxiv.org/abs/2405.04434).

**Reach.** [Keeping the initial token](http://localhost:3000/modern/reach#window) adds slot 0 to 7, 8, 9. Mira’s key and value at slot 1 are still gone. In the [longer sentence](http://localhost:3000/modern/reach#paths), width four includes the current token. Trace dependencies from 11 back to 8, 5 and 2, then read the path forwards. A full third layer reaches 0 and increases allowed pairs from 3 × 42 to 42 + 42 + 78. [The grid](images/journeys/paths.png) shows possible influence. It cannot tell us how much survives the path. See [StreamingLLM](https://arxiv.org/abs/2309.17453) and [Mistral 7B](https://arxiv.org/abs/2310.06825).

## Verification

The baseline passed lint, type checking, a production build and 222 tests. The separate baseline walkthrough covered 61 original model chapters and 189 other numbered chapters, with the sandboxes checked separately. The revised library has **66 lessons with 257 numbered chapters, plus two sandboxes**. The robotics sandbox contributes one more navigable view. The serving sandbox has three guided scenarios and a hardware view.

Six independent agent reviewers walked different lessons from those they implemented. They received the learner profile and rendered routes before detailed feedback. Their second pass compared findings against that feedback. They retried the affected examples after fixes. This was a simulated beginner review. No human learning outcomes were measured.

| Reviewer scope | Example caught on first reading | Result after correction |
| --- | --- | --- |
| Five original models and the last four Modern LLM lessons | Rounded features obscured the zoom. The last diffusion step still promised another pass. | The classifier explains full precision. The sampler ends at zero. The second clue in the depth example is labelled. |
| First four Modern LLM lessons | Paired rotations and the direction of dependency tracing needed explicit bridges. A selected word was hard to read. | Reviewers reproduced the examples above and moved the selected query in both themes at desktop and phone widths. |
| Inference and GPU programming | A cheap tile could exceed fast memory. The best tuning estimate looked like the currently selected configuration. | At a 64 KiB budget the 128 × 64 tile needs 97 KiB. Reducing the key width to 16 gives 61 KiB. The feasibility message and choice now agree. |
| Training and alignment | The adapter, old policy, critic and reference model were hard to distinguish from their outputs. | The reviewer checked the bypass, clipping with negative advantage, KL direction and group-relative examples against independent calculations. |
| Robotics | Rounded inputs obscured the correction. A predictor labelled Ideal could still miss the shelf. | The signed correction is reproducible. Predicted motion and the drive actually simulated are shown separately. |
| Safety and retrieval | A donor-dependent recovery claim was fixed text. The combined search table hid how averages arose. | Changing the donor changes the interpretation. Increasing graph breadth from three to four moves average final recall from 5/9 to 7/9 on the three labelled queries. |

### Reproduce the checks

Run from the site root. The production build used a separate local copy with the same application files, so the build cache stayed separate from development.

```sh
npm ci
npm run lint
node_modules/.bin/tsc --noEmit --incremental false
npm test
npm run build
npm start -- --hostname 127.0.0.1 --port 3000
```

Lint and TypeScript passed. **239 tests passed**, including regression cases for the bank readout, paired rotations, latent compression, causal paths, checkpoint lifetimes and retrieval averages. The build generated all 73 pages. Node emitted a `module.register()` deprecation warning during the build.

For the optional browser scripts, use a separate terminal with Playwright and Chromium available, as in the [repository workflow](../../.github/workflows). Set `NODE_PATH` to the external directory containing Playwright if it is installed outside this checkout. Set a different `SHOTS` directory per run to keep the images.

```sh
export BASE_URL=http://127.0.0.1:3000
export WIDTHS=1440,390
ALL_SHOTS=1 node --experimental-strip-types scripts/check-reader-browser.mjs
node --experimental-strip-types scripts/check-systems-browser.mjs
node --experimental-strip-types scripts/check-robotics-browser.mjs
ALL_SHOTS=1 node --experimental-strip-types scripts/check-safety-browser.mjs
```

All four passed on the local production build. The reader pass visited 291 views at both widths in both themes, including the robotics sandbox and 33 new openings. The 1,164 captures support layout checks. Representative images were inspected visually. The interaction suites checked 268 chapter/width combinations across five tracks, 64 in robotics and 60 in safety, with separate guided and hardware sandbox replays. Controls, both opening responses, chapter entry, reset, playback where applicable, transfers, selection contrast, navigation and console errors were checked. A separate browser pass followed all 30 prerequisite links and returned using Back. This coverage does not exhaust all possible parameter combinations.

## What to teach next

The optional route starts with visual evidence in the CNN. The Transformer changes the medium to words, CLIP connects the two and Diffusion turns to generation. Mamba offers another way to carry earlier information forward. Each lesson remains independently accessible.

Four foundations could make those transitions easier. A tiny classifier with a bias, activation and gradient could precede the CNN. A recurrent cell after that classifier would prepare readers for Mamba. An autoencoder after convolution would introduce compression before latent diffusion. A Vision Transformer after both the CNN and Transformer would explain patch tokens before a deeper treatment of CLIP. These are suggestions for future lessons.

The current examples run locally. The [linear probe](https://arxiv.org/abs/1610.01644), [LoRA](https://arxiv.org/abs/2106.09685), [FlashAttention](https://arxiv.org/abs/2205.14135), [Kalman filtering](https://www.cs.yale.edu/homes/yry/readings/general/Kalman1960.pdf), [activation patching](https://arxiv.org/abs/2309.16042) and [graph search](https://arxiv.org/abs/1603.09320) papers provide context for the teaching examples. The chapters link further sources and label invented scores, simplified mechanisms and analytical limits. A toy result cannot establish model quality, hardware speed or real-world safety. The next validation step is an observed, unaided walkthrough with human beginners, plus screen-reader, physical phone and cross-browser checks.
