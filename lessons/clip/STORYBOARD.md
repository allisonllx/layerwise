# Inside CLIP

The reader at `/clip` has eight chapters. The opening asks learners to match an image with a caption before seeing the model’s guess. Six chapters follow the calculation through inference. The recap compares all three training pairs before and after training.

Journal uses Paprika by default. Playbook uses Blueberry. The header switch changes presentation in place. The browser stores only the theme under `layerwise.clip.theme`. A chapter link preserves the reading position on reload. Experiment selections and predictions live in memory.

## Six calculation chapters

1. Supplied image/text features → separate linear encoders → unit vectors.
2. Inspect coordinate products for one cosine similarity, then the batch matrix.
3. Identify known pairs in either direction. Reordering captions moves the targets with their identities.
4. Similarities → fixed scaled logits → row/column softmax → negative log target probability → mean of six penalties.
5. Backpropagate through the symmetric objective and normalization into both weight matrices. Inspect a selected gradient, the SGD update and recomputed loss/matrix. Scrubbing reverses the demonstration; “Inspect next update” moves to the next computed snapshot.
6. Fixed encoders after 40 updates compare a held-out toy feature vector with candidate descriptions. Removing a candidate renormalizes the probabilities without changing weights.

The reader offers optional predictions in chapters 4, 6 and 7. Training playback pauses at update 3, when “cat” takes the lead. Inference always uses the final snapshot, including when a learner skips training.

Each calculation chapter has an **Explore the calculations** dialog. It opens paused with the relevant selections from the reader. Changes inside the dialog are local to that inspection. Close it to return to the original experiment. The dialog also provides dimensions, arithmetic, model scale and pseudocode.

## Numerical boundaries

Features are hand-picked inputs, not outputs of image decoding or text tokenization. Both 3×3 encoder matrices are actually trained on three pairs with analytic gradients, a fixed scale of 5 and plain SGD with learning rate 0.1. Real CLIP uses richer encoders/projections and learns a temperature. This is a CLIP-style objective, not a reproduction of its complete training recipe or a pretrained checkpoint. No narrated video is generated.

## Checks

`node scripts/check-clip.cjs` independently checks all 18 gradients at two training snapshots using central differences, checks the uniform-score loss equals ln(3), verifies unit vectors and normalized probabilities, descent across 40 updates, and candidate subset/reordering behavior.

## References

- [Original CLIP paper](https://arxiv.org/abs/2103.00020): paired image/text training and transfer through candidate descriptions.
- [Official implementation](https://github.com/openai/CLIP): encoder representations, normalization and similarity-based inference.

To check the reader, open `/clip#sgd`, play to update 3, switch themes and confirm the cat still leads at 46.5%. Reload to verify that the theme and chapter persist while the experiment resets. At `/clip#inference`, remove the cat caption and check that the remaining probabilities add to 100%.
