# Layerwise model notes

[Back to the chapter overview](../README.md#chapter-overview)

## Foundations

See the [model foundations notes](teaching/foundations.md) for the two-pixel neural network, the recurrent cell, the patch-based image classifier and the two-window autoencoder. Each experiment runs locally. The notes distinguish fixed weights from the values that actually change during training.

## Follow a token through the transformer

Follow the canoe and cash examples through eleven chapters. The prediction chapter ends the forward pass. In [the classifier experiment](teaching/images/journeys/bank.png) you train a separate weight to see which representation distinguishes two meanings of the same word. The recap returns to both results.

Use these controls during the forward pass.

1. **Read the question** and the short “Watch for” cue.
2. **Explore the animation** using Play, Pause, Replay, or the scrubber. Playback never advances the lesson; multi-operation steps also let you select individual stages.
3. **Read the takeaway**, then move to the next step when you are ready.

The full explanations remain available under **Go a little deeper**:

- **Where did these inputs come from?** names the tensors and links to the steps that produced them, including residual shortcuts.
- **How do the dimensions fit?** shows numeric and symbolic shapes, axis meanings, and worked dimension examples.
- **How would I write this?** connects the operation to Python-like pseudocode.
- **How was this number calculated?** lets you inspect individual results using a cell selection or coordinates.

Optional intuition checks at head splitting, causal masking, and weighted value mixing give immediate explanatory feedback. They are not required to continue.

### What you can explore

- **Architecture:** jump between embeddings, attention, residual connections, the feed-forward network, and output using the expandable map.
- **Attention:** inspect queries, keys, values, head splitting, axis permutation, scores, masking, softmax, and weighted value mixtures.
- **Feed-forward stages:** explore normalisation, expansion from 12 to 48 features, GELU activation, and compression back to 12.
- **Complete results:** use Skip to result in guided players, or expand Explore the complete result beneath the reshape, permutation, and attention-score animations.
- **Display options:** reveal numeric values, zoom, or choose between All tokens and Focus token. All tokens preserves a shared colour scale across rows and heads; Focus token explicitly dims other rows.

Choose among sentences containing 4, 6, or 8 tokens to see how sequence length changes the tensor dimensions. Use the Back and Next step buttons or the left/right arrow keys to navigate. Diagrams support horizontal scrolling on smaller screens, and animations respect reduced-motion settings.

Displayed numbers are rounded, while calculations use full precision. The rounded operands may therefore appear not to add up to the displayed result—for example, −1.05 + (−0.05) may show a result of −1.09.

## Follow an image through a CNN

Open `/cnn`, or choose it from the lesson library. Seven connected stages follow **image input → convolution → ReLU → max pooling → flatten → class scores → softmax**. Each stage uses the actual numerical output of the previous one.

The example has a 6 × 6 grayscale input, two hand-chosen 3 × 3 contrast filters, no convolution padding, zero convolution bias, 2 × 2 max pooling with stride 2, and a fixed dense layer with two illustrative classes. Three input examples and convolution stride 1/2 let you see how the whole forward pass changes. Stride 1 produces eight flattened features; stride 2 produces two. The illustrative dense weights follow the same per-channel rule for either size; this is a teaching setup, not resizing a trained classifier.

Inspect either channel, follow a convolution cell through ReLU and its pooling window, then locate its value in the flattened vector. Select a class or feature in the dense stage to inspect its contribution. Softmax shows shifting, exponentiation and normalisation. Class A/B are demonstration labels and the untrained model’s probabilities are not meaningful predictions.

Convolution follows its completed feature map into the matching channel card before revealing the other filter’s map. ReLU and pooling carry their completed map into the corresponding channel card too. Flattening keeps its completed vector visible as both source maps are revealed. Select a cell in either overview map to return to its calculation; the inspected feature channel carries into the next step. The input image has its own single grayscale channel, before the two filters create two feature channels.

Playback starts paused, supports scrubbing and complete-result shortcuts, and pauses when the canvas leaves view or the tab is hidden. Each step retains optional origins, coloured dimensions, pseudocode and arithmetic. Prediction checks ask about ReLU, flattening and confidence without blocking navigation.

## About the transformer model

The Transformer uses deterministic, **untrained illustrative weights** throughout. The [one-weight classifier](../lessons/transformer/lib/bank.ts) runs in the browser and learns from just two labels. It cannot change the Transformer’s next-token distribution.

| Setting | Value |
| --- | --- |
| Architecture | Pre-normalisation decoder transformer |
| Transformer blocks | 1 |
| Batch size | 1 sequence |
| Model features | 12 per token |
| Attention heads | 3 |
| Features per head | 4 |
| Feed-forward hidden features | 48 |
| Toy vocabulary | 12 entries |
| Tokenisation | Simplified word-level tokens |
| Dropout | Shown at its locations; disabled during inference |

The model demonstrates computations, not learned language understanding. Its next-token probabilities are not meaningful predictions. The displayed code is Python-like pseudocode, not a runnable PyTorch implementation.

## Validate guided calculations

Run `node scripts/check-transitions.mjs` to check every new transition against the model across all examples, tokens, heads, projection choices and MLP stages.

Run `node scripts/check-cnn.mjs` for independent convolution fixtures covering both kernel orientations, the complete feature map, stride and boundary patches.

## CLIP

`/clip` follows six learner-paced steps: encode paired inputs, compare the batch, identify targets, calculate symmetric contrastive loss, update both encoders, and use frozen encoders for inference. Each step starts paused and supports Play/Pause/Replay, scrubbing, a complete-result shortcut and optional depth. Playback never advances the lesson automatically.

The cat, bicycle and tree use supplied three-number features. Two trainable 3 × 3 linear encoders, unit normalization, a fixed score scale of 5, bidirectional cross-entropy and SGD at learning rate 0.1 form a real, deterministic toy calculation. Select any weight to inspect its gradient and update. Inference uses the snapshot after 40 updates and a held-out toy feature vector; candidate removal changes probabilities without retraining. This is not a pretrained CLIP checkpoint, pixel/text processing, or evidence of real-world generalization.

Run `node scripts/check-clip.mjs` to check all encoder gradients against independent finite differences, normalization, uniform-score loss, descent over the 40 updates, and inference with candidate subsets. See [the lesson notes](../lessons/clip/STORYBOARD.md) for the prototype’s scope and sources.

## Diffusion

`/diffusion` has six self-paced steps: add noise, inspect a U-Net, measure noise-prediction error, learn the denoiser, inspect one reverse step, and generate from noise. Select pixels, feature channels, noise levels and recorded seeds. Training and sampling are explicitly separate journeys.

The tiny U-Net was trained for 4,000 Adam updates on 1,500 8 × 8 handwritten digits. The browser uses bundled recordings of its feature maps, predictions, held-out loss and three 100-step sampling runs. No checkpoint download, API or live training is required. Outputs are imperfect digit-like samples; this is not Stable Diffusion or MNIST.

The route is `app/diffusion/page.tsx`; implementation and recordings live in `lessons/diffusion/`. See [scope and provenance](../lessons/diffusion/NOTES.md). Run `node scripts/check-diffusion.mjs` to validate the recorded reverse steps and U-Net shape operations. To regenerate the recordings with Python, PyTorch, scikit-learn, NumPy and Pillow installed, run `python3 scripts/train-diffusion.py --steps 4000`.

## Mamba

`/mamba` now opens a five-step introduction built around remembering the latest starred letter. Compare two explicit memory rules on the same inputs before connecting the behaviour to Mamba-1. This is a labelled, scripted illustration, not trained recall. The existing numerical lesson is preserved at `/mamba/calculations`, with different inputs and illustrative weights clearly stated. `node scripts/check-mamba-recall.mjs` checks the teaching examples and causal prefixes.

The `/mamba/calculations` lesson follows a numerical sequence through five steps: input projection, causal convolution, input-dependent parameters, recurrent state updates, and the full mixer block with readout and gating. Select a sequence position and any of eight state cells; play or scrub at your own pace. Three examples include the same values with different explicit markers.

This uses fixed, illustrative, untrained weights. It demonstrates the Mamba-1 computation, not learned selective recall, a trained language model, or Mamba-2. Optional detail panels include dimensions, exact projections, pseudocode, and a clearly labelled real-scale example. See [the lesson notes](../lessons/mamba/NOTES.md) for scope and sources.

Run `node scripts/check-mamba.mjs` for 444 numerical comparisons, causal-prefix checks, independently unrolled recurrence checks and saved PyTorch reference outputs. Regenerate those reference outputs with `python3 scripts/mamba-reference.py` in an environment with PyTorch.
