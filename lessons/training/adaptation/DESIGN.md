# From one answer to a comparison

Readers know next-token cross-entropy, matrix products and gradient descent. Keep 2 + 2 = with outputs 4 or 5 across both lessons. Every answer is one token and updates use exact derivatives in browser arithmetic. These are mechanics checks. A toy answer probability says nothing about generalization.

1. Fine-tuning. Predict where the gradient enters and which weights move. Align input tokens and shifted labels, then count only supervised targets. Retain the prompt as context. Train rank-one LoRA on the two answer logits. Show why zeroing both factors is a trap. Re-run that update from blockwise NF4 weights and compare storage including scale overhead. Use the TRL SFT trainer, LoRA, QLoRA and bitsandbytes NF4 table linked from the lesson.
2. Preferences. Predict how the same label changes a scoring model versus a language model. Train a two-parameter Bradley–Terry scorer on the labelled pair. Keep the generator separate. Switch to DPO, inspect the current and reference log odds and reverse the label. Distinguish pair confidence from token probability, and offline fitting from fresh samples. Follow InstructGPT equation 1 and DPO equation 7.

Verify shifted token means, masked gradients, low-rank updates and a frozen quantized base. Check pair loss derivatives by central differences, invariance to score offsets, preference reversal, zero margin and beta sensitivity.
