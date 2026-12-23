# Replaying work and sharing state

Prerequisites are the chain rule, the softmax loss, mini-batch means and the two running statistics in Adam. Readers should leave able to explain which derivative a replay preserves and which average a distributed job actually optimises.

## Memory

Ask which of eight saved inputs an eight-layer scalar encoder needs for the next derivative. Replay a segment before traversing it in reverse and count live saved inputs, including temporary copies. Show the failure of a single giant segment. The output itself is the scalar objective. No randomness, weight changes, workspace or optimizer state enters the count.

Then use one row of a contrastive loss. Four candidates share a denominator. A hard negative can reverse the gradient if it joins the candidate set. Cache all four score derivatives before replaying one candidate at a time. Verify both the full and truncated objectives by finite differences.

## Sharding

Split the earlier arithmetic prompts across two replicas of a shared answer bias. Compare averaging local mean gradients with weighting them by examples. Both replicas must apply the same gradient. Replication still duplicates weights, gradients and Adam state, so partition each in turn and show the additional gather needed with full sharding.

Count ideal per-rank memory for even shards of 1 billion weights using the mixed precision convention of the original ZeRO example. Compare forward/backward/update sends for bandwidth-optimal ring operations. Omit temporary allocations, contention and runtime. The next lesson asks which targets in a prompt to train on.

Original papers and PyTorch implementation links accompany both lessons.
