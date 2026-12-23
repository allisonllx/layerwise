# From a prediction to the next weight

Assume basic arithmetic and familiarity with a next token. Follow the two records “2 + 2 = 4” and “2 + 3 = 5”. One hand-coded feature x is +1 for the first prefix and −1 for the second. The toy knows only those prefixes, with a two-token output vocabulary. Probabilities come from logits [wx + b, 0]. All losses use natural logs.

1. Predict which direction to move each parameter to reduce a labelled token’s loss. Inspect confidence and cross-entropy even when the top choice stays fixed. Step forward through score and loss, then backward through the graph into both parameter gradients. Keep the update separate. Compare both examples from identical starting weights.
2. Predict why splitting a batch can preserve an update and momentum can reverse one. For clarity freeze w = 1 and train b from −1. In a four-target batch, contrast one update after exact accumulation with updating per piece. Replay the same balanced batch through SGD, momentum and AdamW, then inspect Lion’s sign rule as a lower-state alternative. No gradient clipping, stochastic draws or scheduling. These tiny rates and losses cannot rank optimizers for real models.

Use PyTorch 2.9 autograd, loss and optimizer documentation, GPT-2 label shifting, Accelerate accumulation, the Adam, AdamW and Lion papers and Google’s Lion implementation linked in the reader. Check central differences, hand-derived moments and decay, split-batch equivalence, zero-rate behavior and all exposed boundaries.
