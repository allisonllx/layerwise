# Training and alignment

Open `/#training` and start at `/training/gradients`. The nine lessons contain 33 numbered chapters and five optional opening scenes. You need basic algebra and a sense of what a next-token prediction is. The [Transformer lesson](../../lessons/transformer) explains where a real model’s scores come from.

## Why follow two answers?

With only 4 and 5 to choose from, all probabilities and gradients are small enough to check by hand. The same logit difference z gives p = P(4) = sigmoid(z). The meaning of a training example changes along the way.

- A label says which token to predict. A comparison says which of two replies was preferred.
- An online rollout samples an answer first. Its reward can come from a learned scorer or from a checker. We can then score the saved answer again, form a differentiable loss, backpropagate and update. The checker itself needs no derivative.
- A test prompt contributes no gradient. It can reveal that the policy used a feature that was only accidentally useful on the training set.

The chapters restart from specified values so counterfactuals are repeatable. No parameters persist between lessons. These are executable mathematical examples and analytical memory counts. They provide no evidence of real model quality, convergence or training speed.

## Experiments, checks and sources

1. **Learning from errors** · `/training/gradients#backward`
   With x = 1, w = 1 and b = −1, z = wx + b = 0. Target 4 has loss ln 2. Gradients of w and b are both −0.5. Subtract half of each to get w = 1.25, b = −0.75. The same example now has loss about 0.474. See [GPT-2 label shifting](https://huggingface.co/docs/transformers/model_doc/gpt2), [cross-entropy](https://docs.pytorch.org/docs/2.9/generated/torch.nn.CrossEntropyLoss.html) and [autograd](https://docs.pytorch.org/docs/2.9/notes/autograd.html).

   Now follow [two paths back](http://localhost:3000/training/gradients#paths). The same hidden response h feeds both scores. Their loss slopes are −0.5 and +0.5 at a tie with target 4. With output weights 2 and 1, the slope at h is −1 + 0.5 = −0.5. Set the second weight to 2 and the routes cancel even though the model favours the wrong answer. Try an inactive [ReLU](http://localhost:3000/training/gradients#relu) to stop the gradient in a different way. Finally, [compare both layers with output only](http://localhost:3000/training/gradients#update). See [Dive into Deep Learning on the multivariable chain rule](https://d2l.ai/chapter_multilayer-perceptrons/backprop.html).
2. **Choosing an update** · `/training/optimizers#batch`
   Return to the one-score model. Keep the weight fixed and train the bias. Accumulating losses across a 3 + 1 split needs sample weighting. Updating after each piece evaluates the next gradient at a different parameter. Compare momentum, bias-corrected moments, decoupled weight decay and a sign update. See [SGD](https://docs.pytorch.org/docs/2.9/generated/torch.optim.SGD.html), [gradient accumulation](https://huggingface.co/docs/accelerate/usage_guides/gradient_accumulation), [Adam](https://arxiv.org/abs/1412.6980), [AdamW](https://arxiv.org/abs/1711.05101) and [Lion](https://arxiv.org/abs/2302.06675).
3. **Training memory** · `/training/memory#gradcache`
   Replay segments of a chain to recover intermediate activations. Then compare a shared contrastive loss with an incorrectly isolated chunk. GradCache saves derivatives with respect to representations and replays the encoder in chunks. Replaying must reproduce the original features, including any randomness. See [checkpointing](https://arxiv.org/abs/1604.06174), [PyTorch’s implementation](https://docs.pytorch.org/docs/2.9/checkpoint.html) and [GradCache](https://aclanthology.org/2021.repl4nlp-1.31/).
4. **Distributed training** · `/training/sharding#zero`
   Distinguish equal-worker averaging from the true example mean for uneven local counts. With four devices and one billion mixed-precision parameters, the example uses 16 GB per replica, then 7, 5.5 and 4 GB with increasing sharding. Full sharding with two gathers and a reduce-scatter sends 4.5 GB per worker. Temporary buffers, timing, receives and activations are outside these numbers. See [DDP](https://docs.pytorch.org/docs/2.9/notes/ddp.html), [ZeRO](https://arxiv.org/abs/1910.02054) and [FSDP](https://docs.pytorch.org/docs/2.9/distributed.fsdp.fully_shard.html).
5. **Fine-tuning** · `/training/finetuning#lora`
   Response-only loss keeps the prompt in context. At `/training/finetuning#correction`, run four updates, then bypass the adapter. The chance of 4 returns from 90.6% to 50% on the same training example. In the next chapter examine the two factors of the rank-one correction. Initialising both to zero makes both derivatives zero. Count the adapters in twelve layers and follow a query update against two stored documents. Quantise the base with NF4 and include scale storage. The tiny example isolates blockwise quantisation and does not simulate a full QLoRA runtime. See [TRL supervised fine-tuning](https://huggingface.co/docs/trl/en/sft_trainer), [LoRA](https://arxiv.org/abs/2106.09685), [QLoRA](https://arxiv.org/abs/2305.14314) and [bitsandbytes](https://github.com/bitsandbytes-foundation/bitsandbytes/blob/main/bitsandbytes/functional.py).
6. **Learning preferences** · `/training/preferences#dpo`
   A Bradley–Terry pair likelihood depends only on a score difference. For DPO take the preferred-minus-rejected log probability gap of the policy, subtract the same gap in the frozen reference, multiply by β and use negative log sigmoid. For equal gaps the preference confidence is 0.5 even if the answer probability is very different. Compare [InstructGPT, equation 1](https://arxiv.org/abs/2203.02155) and [DPO, equation 7](https://arxiv.org/abs/2305.18290).
7. **From reward to gradient** · `/training/policy#rollout`
   At equal odds with baseline 0.5, drawing 4 gives advantage 0.5 and derivative −0.25. Drawing 5 gives advantage −0.5 and the same derivative. A unit step takes z to 0.25 and P(4) to about 0.562. Compare the two samples with the exact expectation, compare both KL directions, then differentiate the policy-first penalty KL(policy ‖ reference) over both answers. See [OpenAI’s policy gradient derivation](https://spinningup.openai.com/en/latest/spinningup/rl_intro3.html), [InstructGPT](https://arxiv.org/abs/2203.02155) and [DeepSeek-R1](https://arxiv.org/abs/2501.12948).
8. **Reusing replies** · `/training/relative#group`
   Distinguish the critic that predicts returns, the old policy that sampled the reply and the frozen reference. For a positive advantage, a ratio of 1.5 and a clip width of 0.2 use a factor of 1.2. For a negative advantage at ratio 0.5 the factor is 0.8. The actor alone is shown, without entropy bonuses or repeated minibatch epochs. A group with one success has population mean ¼ and deviation √3/4. Standardised advantages are √3 and three copies of −1/√3. Equal groups get zero advantages. With reference weight β, add β(t − ln t − 1) per draw for t = reference/current. This frozen-sample objective differs from differentiating exact KL. See [GAE](https://arxiv.org/abs/1506.02438), [PPO](https://arxiv.org/abs/1707.06347), [DeepSeekMath](https://arxiv.org/abs/2402.03300), [Dr. GRPO](https://arxiv.org/abs/2503.20783) and [DAPO](https://arxiv.org/abs/2503.14476).
9. **Testing the reward** · `/training/evaluation#audit`
   The checker rewards correct answers and adds a configurable bonus for 4. If the bonus exceeds one, the proxy favours 4 even on “2 + 3”. Switch it off, retrain, then inspect unseen prompts that share their final operand with a training example but need the opposite answer. Training and unseen accuracy sum to one by construction. See [reward overoptimisation](https://arxiv.org/abs/2210.10760) and [InstructGPT evaluation](https://arxiv.org/abs/2203.02155).

## Implementation

The [catalog](../../lib/training-catalog.ts) supplies the search index and static route list. The existing chapter reader loads each experiment as needed. Pure TypeScript models sit beside numerical tests in [gradients](../../lessons/training/gradients), [memory](../../lessons/training/memory), [adaptation](../../lessons/training/adaptation) and [policy](../../lessons/training/policy). Each directory contains the design rationale. See [track review](../TRACKS.md) and the [Playwright setup](../inference/README.md#verification-record). To run just the new numerical tests use `node --experimental-strip-types --test lessons/training/*/test.mjs`. For a focused browser pass set `ONLY=gradients,optimizers,memory,sharding,finetuning,preferences,policy,relative,evaluation`.

## Multilayer backpropagation review

Start with [the lighthouse](http://localhost:3000/neural-network#training). Both edge detectors stay fixed while you train the output for 20 steps. Open the optional calculations to inspect the mean gradient. The link below the demo takes you to [the first backward pass](http://localhost:3000/training/gradients#backward). From there the tutor lets you change the hidden layer too.

- Independent agents walked both lessons before seeing the teaching notes. Retests covered the distinction between saved values and slopes, the direction of the returning arrow, small probability changes and the transition from manual steps to a fully trained lighthouse readout. This was a simulated learner review. Human usability testing remains open.
- The technical reviewer compared 1,506 values in 169 browser states with a double-precision PyTorch reference. The repository tests separately check 324 central differences across six parameters away from the ReLU corner. The zero-slope convention at the corner has its own test.
- Local lint, TypeScript, all 264 tests and the production build passed. The Chromium reader suite walked 333 views at each of 1440 and 390 pixels in both themes. The foundations and systems interaction suites passed. After the last rounding and wording changes we reran the seven gradient chapters at both widths. We also followed the cross-lesson link through chapters 3–7 and used browser Back in both themes at both widths. To repeat the focused controls check with Playwright available, run `ONLY=gradients WIDTHS=1440,390 node --experimental-strip-types scripts/check-systems-browser.mjs` against the local site.

## Original track verification record

See the [teaching review](../teaching/learning-journey.md) for current checks. The following record describes the initial track release.

The pre-track baseline passed 98 tests, lint, type checking and a production build. The final local run passed all 120 tests, including 22 training tests. Run from the repository folder with Node.js 22.13 or later and npm.

```sh
npm ci
npm test
npm run lint
node_modules/.bin/tsc --noEmit --incremental false
npm run build
npm start
```

The final build emitted a warning about a lockfile outside the repository and a Node module registration deprecation warning. No dependencies were added. Open [the first lesson](http://localhost:3000/training/gradients) or [one rollout](http://localhost:3000/training/policy#rollout).

- The numerical tests include central differences, hand-derived parameter updates, replay equivalence, preference reversal, plateau signs, unequal rewards and identical groups. An independent technical reviewer checked the calculations and sources. The review led to a more precise baseline label and a wider range for the KL gradient chart.
- A first-time reader walked through all 22 chapters sequentially. Revisions clarify the feature used by both sums, the critic’s pre-update value, the negative sign of the PPO loss and how zero group loss can have a nonzero derivative. Design review covered both themes, phone and desktop, including the navigation for all five tracks.
- With Playwright available as described in the browser setup, `node --experimental-strip-types scripts/check-systems-browser.mjs` passed on a local production build at 375 and 1440 CSS pixels. That covers the 91 chapters using the shared reader, library search, five original model routes and inference sandbox. The training-only run also passed at 320 and 860 pixels. There were no recorded page or console errors in those runs.
- No hardware or external inference services were involved. Physical devices, other browser engines, screen readers and a study with human learners remain unverified. A useful next extension would track several generated tokens with delayed rewards, value bootstrapping and a return at each position.

## Screenshots

[The lighthouse after two steps](1440-lighthouse.png) · [Backward pass](1440-backward.png) · [Two paths back](1440-paths.png) · [One shared update](390-update.png) · [Gradient caching](1440-memory-gradcache.png) · [Sharding on mobile](375-sharding-zero.png) · [LoRA on mobile](375-finetuning-lora.png) · [DPO on mobile](375-preferences-dpo.png) · [Rollout and update](1440-rollout.png) · [PPO](1440-clipping.png) · [GRPO](1440-relative-group.png) · [Reward hacking](1440-shortcut.png) · [Held-out evaluation](1440-evaluation-audit.png)
