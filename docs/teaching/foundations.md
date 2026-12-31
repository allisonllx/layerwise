# Four foundations for Inside AI models

[Run Layerwise locally](../../README.md#run-locally) to use these chapter links. Every chapter works on its own. Selecting **Start over** clears the experiments and keeps the reading theme.

| Lesson | Direct chapter links |
| --- | --- |
| [Inside a neural network](http://localhost:3000/neural-network) | [story](http://localhost:3000/neural-network#story) · [overview](http://localhost:3000/neural-network#overview) · [neuron](http://localhost:3000/neural-network#neuron) · [limit](http://localhost:3000/neural-network#limit) · [hidden](http://localhost:3000/neural-network#hidden) · [output](http://localhost:3000/neural-network#output) · [loss](http://localhost:3000/neural-network#loss) · [training](http://localhost:3000/neural-network#training) · [test](http://localhost:3000/neural-network#test) · [recap](http://localhost:3000/neural-network#recap) |
| [Inside a recurrent network](http://localhost:3000/rnn) | [story](http://localhost:3000/rnn#story) · [state](http://localhost:3000/rnn#state) · [update](http://localhost:3000/rnn#update) · [unroll](http://localhost:3000/rnn#unroll) · [readout](http://localhost:3000/rnn#readout) · [order](http://localhost:3000/rnn#order) · [train](http://localhost:3000/rnn#train) · [gradients](http://localhost:3000/rnn#gradients) · [gates](http://localhost:3000/rnn#gates) · [recap](http://localhost:3000/rnn#recap) |
| [Inside a Vision Transformer](http://localhost:3000/vit) | [story](http://localhost:3000/vit#story) · [patches](http://localhost:3000/vit#patches) · [projection](http://localhost:3000/vit#projection) · [position](http://localhost:3000/vit#position) · [attention](http://localhost:3000/vit#attention) · [readout](http://localhost:3000/vit#readout) · [shortcut](http://localhost:3000/vit#shortcut) · [cost](http://localhost:3000/vit#cost) · [recap](http://localhost:3000/vit#recap) |
| [Inside an autoencoder](http://localhost:3000/autoencoder) | [story](http://localhost:3000/autoencoder#story) · [overview](http://localhost:3000/autoencoder#overview) · [encoder](http://localhost:3000/autoencoder#encoder) · [decoder](http://localhost:3000/autoencoder#decoder) · [loss](http://localhost:3000/autoencoder#loss) · [training](http://localhost:3000/autoencoder#training) · [bottleneck](http://localhost:3000/autoencoder#bottleneck) · [sampling](http://localhost:3000/autoencoder#sampling) · [recap](http://localhost:3000/autoencoder#recap) |

## Teaching route

Two pixels are enough to build a neural network you can check by hand. A CNN reuses a detector across an image. The recurrent network reuses a rule across time. The Transformer looks up individual clues in a sequence. Its image counterpart turns patches into tokens before CLIP connects pictures and words. The autoencoder follows CLIP because it gives a familiar encoder a different job. Its last experiment separates reconstruction from sampling. The following Diffusion lesson generates pixels directly. Mamba revisits recurrent memory.

All four use the same model reader, chapter links, optional predictions and reading themes as the original five. The operations in each lesson are local TypeScript functions. The data, artwork and weights are teaching examples. None of the numbers measure the quality of a deployed model.

## Worked checks

### Neural network

A dark tower against a bright sky gives the four possible binary pairs. If the left and right weights are a and b and the bias is c, the scores of the two edges add to a + b + 2c. The scores of the flat pairs also add to a + b + 2c. Only positive scores count as edges, so one weighted sum cannot get all four right. Two fixed detectors with [ReLU](https://docs.pytorch.org/docs/stable/generated/torch.nn.ReLU.html) give max(0, left − right) + max(0, right − left). This is the absolute difference. The task is the [exclusive-or example from chapter 6 of Deep Learning](https://www.deeplearningbook.org/contents/mlp.html), with hand-designed features.

Only the final weight and bias are trained. At zero, each prediction is 0.5. The four errors are −0.5, −0.5, 0.5, 0.5. Multiplying by the contrasts 1, 1, 0, 0 gives a mean weight gradient of −0.25. The bias gradient is the mean error, zero. With step size 4 the first weight is 1. The tests compare both gradients with finite differences of [sigmoid cross-entropy](https://docs.pytorch.org/docs/stable/generated/torch.nn.BCEWithLogitsLoss.html). After 20 updates the boundary is about 0.46. The labels provide no unique boundary for grey inputs.

The [multilayer follow-up](../training/README.md#multilayer-backpropagation-review) keeps the 20-step experiment here. It moves the full explanation of how a gradient reaches a hidden neuron into Training and alignment.

### Recurrent network

With zero initial state and half carried overnight, adding four scoops on Monday gives 4 → 2 → 1. Adding them on Tuesday gives 0 → 4 → 2. A meter that doubles the last state reads 2 and 4. For the Monday example, writing w for the retention weight gives a prediction of 8w². At w = 0.5 the prediction changes at a rate of 8 per unit of w. A target of 3 makes the squared-error slope 2 × (2 − 3) × 8 = −16. Subtracting that slope divided by 160 gives 0.6. The training lab uses one final observation.

The memory is an [Elman-style recurrence](https://people.engr.tamu.edu/rgutier/web_courses/cpsc636_s10/elman1990findStructureTime.pdf). The [gradient experiment](https://proceedings.mlr.press/v28/pascanu13.html) isolates the positive path. The gate experiment lets you set the mix of state and proposal. A [GRU](https://aclanthology.org/D14-1179/) learns its gates and computes a candidate too.

### Vision Transformer

A 4 × 4 single-channel picture makes four 2 × 2 patches. Three red pixels contribute 3 × 0.5 = 1.5 to a token’s first coordinate. For the class query, scores for Class, red, sky, sky and blue are 1, 1.5, 0, 0 and −1.5. Red’s softmax share is exp(1.5) divided by the sum of the five exponentials, about 47.6%. Blue’s is about 2.4%. With red above blue, the two sky contributions cancel and the signed height sum is about 0.452. Removing height gives zero either way. Four red pixels in a lower patch can reverse the decision.

The [original ViT](https://arxiv.org/abs/2010.11929) learns patch projections, a class token and positions. The lesson chooses them by hand and isolates one [attention head](https://arxiv.org/abs/1706.03762) with scalar queries, keys and values. The patch-size experiment counts score entries per head including Class. That count alone cannot predict runtime or accuracy.

### Autoencoder

Averaging (8, 4) or (4, 8) gives code 6. Copying 6 to both windows yields a mean squared error of 4 in both cases. A second value, half the difference, distinguishes the two. With this hand-built transform, adding and subtracting the second value reconstructs both readings exactly. The comparison counts values per example at equal precision and assumes the decoder is shared.

The tiny network instead searches nearby encoder shares and decoder multipliers on a quarter-step grid. The mean losses on the two four-night datasets fall from 19.5 to 1 and 7.5 to 0. A separate uniform draw from the integers 0 through 10 has only two chances in eleven of drawing a code seen on the first dataset. [Reconstruction](https://pubmed.ncbi.nlm.nih.gov/16873662/) alone does not tell the network how to draw a typical code. [Variational autoencoders](https://arxiv.org/abs/1312.6114) and [latent diffusion](https://arxiv.org/abs/2112.10752) give two ways to address that gap.

## Independent walkthroughs

Each lesson had a separate reviewer who had no role in implementing it. They used the rendered site in sequence before seeing the design rationale or earlier learner feedback. Each tried new inputs, checked the arithmetic and returned to test the corrected chapters. These were simulated beginner reviews by agents. Human usability, screen-reader and physical-device tests remain open.

| Implemented | Independent finding | Verified after the fix | Screenshots |
| --- | --- | --- | --- |
| Neural network · 10 chapters | Carrying a weight of 8 forward could hide the loss trade-off. The rounded bias update also looked like an incorrect equality. | The new preset starts at weight 4 and bias −2. Lowering the bias to −3 brings Sky’s loss from 0.127 to 0.049 while mean loss rises to 0.181. The reviewer checked all 21 training states and the displayed precision. | [Mobile opening](images/foundations/neural-network-start.png) · [Hidden layer](images/foundations/neural-network-hidden.png) |
| Recurrent network · 10 chapters | The gradient calculation assumed the derivative of a square. The exercise also switched back to a windless day without saying so. | Raising the state from 1 to 1.01 changes loss from 1 to 0.9604 or 1.0404, depending on the target. Both directions, the return to the original conditions and the chart labels at 320 px were retested. | [Mobile opening](images/foundations/rnn-start.png) · [Shared weight](images/foundations/rnn-unroll.png) |
| Vision Transformer · 9 chapters | Grid letters looked like location information available to the model. Rounding made the sum look wrong. | The letters now identify patches for the reader. The worked calculation follows the selected frame. Red contributes +0.476 at the top, −0.476 below and zero without height. The sunset reverses the decision at four pixels. | [Mobile opening](images/foundations/vit-start.png) · [Sunset](images/foundations/vit-shortcut.png) |
| Autoencoder · 9 chapters | The next experiment silently changed models. Intermediate training codes were easy to confuse with final codes. | The transition now explicitly restores the average model. The reviewer checked 40 rows and 10 means across both runs, then checked how 50 random draws and manual changes affected the tally. | [Mobile opening](images/foundations/autoencoder-start.png) · [Two-number code](images/foundations/autoencoder-bottleneck.png) |

## Reproduce the checks

Run the following from the repository root. The browser suites expect a running server and Playwright with Chromium. The [CI workflow](../../.github/workflows/ci.yml) installs browser tools separately. If needed, set `NODE_PATH` to that external `node_modules` directory.

```sh
npm run lint
npx tsc --noEmit --incremental false
npm test
npm run build
npm start
```

In another terminal, use the following commands.

```sh
export BASE_URL=http://127.0.0.1:3000
export WIDTHS=1440,390
WIDTHS=320,390,820,1440 node --experimental-strip-types scripts/check-foundations-browser.mjs
node --experimental-strip-types scripts/check-reader-browser.mjs
node --experimental-strip-types scripts/check-systems-browser.mjs
node --experimental-strip-types scripts/check-robotics-browser.mjs
node --experimental-strip-types scripts/check-safety-browser.mjs
```

## Results for this change

- Lint and type checking passed. All 260 tests passed, up from 239 at baseline. The 21 additional tests cover all four new models.
- The local production build generated 77 pages. It ran in an isolated copy with the same source and dependencies. Node emitted a deprecation warning about `module.register()`.
- All five Chromium suites passed. The reader walked 329 views across eight tracks at 1440 and 390 pixels in Journal and Playbook. Each of those four runs included all 100 steps in Inside AI models. The foundations suite passed 32 combinations of lesson, width and theme, including 320 and 820 pixels. It checked calculated results, changed settings, both endpoints of the recurrent gradient plot, opening responses and restart.
- A separate navigation pass searched the library, reloaded all 38 new chapter links, checked related lesson links and followed the nine-lesson route from the first neural network through Mamba. These checks ran locally. The production site was unchanged.
