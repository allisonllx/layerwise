# Inside a CNN

The reader at `/cnn` uses a lighthouse to teach feature extraction and pixel letters to teach classification. The overview previews the letter classifier. The recap lets readers inspect the hand-picked and trained networks.

## The lighthouse

The 6 × 6 grayscale picture represents the boundary between the tower and the sky. Two 3 × 3 filters measure increases in brightness to the right and down. “Dark right” shows what happens when ReLU discards a strong negative response. The selected patch and channel carry through to the feature map.

Both filters use zero bias and no padding. Stride 1 or 2 produces a 4 × 4 or 2 × 2 map per channel. ReLU and 2 × 2 max pooling at stride 2 leave four values or one per channel. This example ends at pooling.

## The letter classifier

At `#letter-filters`, readers compare the stem and joint of the T with the foot and bend of the L. Each button shows the convolution result before ReLU. The stroke filters subtract the average of the two neighboring columns or rows from the center. The corner filter rewards a bright path coming down and turning right. It subtracts for left and downward extensions and a bright pixel inside the bend. These examples use the same hand-picked filters as the classifier.

At `#shared-features`, each 6 × 6 picture passes through three filters at stride 1. The hand-picked filters respond to vertical strokes, horizontal strokes and a lower-left corner. Flattening reads each pooled map in row order, giving twelve values. The dense layer uses all twelve for each letter score, with separate weights and biases. Compare slots 5 and 7 at `#class-scores` to see why a stroke’s position matters. The cross has no matching label, so softmax still splits the probability between T and L.

At `#filter-test`, switches zero the four pooled values from each disabled filter before scoring. The experiment compares the current probabilities with all three filters on for the same picture. The switches stay local to this chapter. Unlike the hand-picked filters here, filters in the trained model have no assigned roles.

At `#training`, a separate network starts with reproducible random weights and zero biases. Each step computes mean cross-entropy over four T and four L variants, then updates the filters, dense weights and biases together. The two evaluation pictures are the original unedited letters. At `#compare` the hand-picked network and the selected training step run on the same editable image. Moving the training slider here updates the training chapter and recap as well.

Each image keeps its edits across chapters and themes. The calculation dialog opens with the current settings. Changes inside it reset when the dialog closes.

Run `node scripts/check-cnn.mjs` from the project root to check the model, gradients, training and animation focus. For UI checks, change stride on the lighthouse, edit a letter, follow a pooled value into both scores, and compare training steps in the replay. Check both themes on a narrow screen.
