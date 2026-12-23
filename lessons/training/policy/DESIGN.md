# From sampled tokens to held-out behaviour

Start with the preference lesson’s two possible answers. A reader knows cross-entropy and gradient descent. Track one fixed random draw from the old policy through a verifier, baseline, detached advantage, current forward pass, loss, derivative and update. Compare a single sample with the exact expectation and an enumerated forward KL penalty.

Then ask whether that sample can be reused. Fit a terminal critic by squared error. Compare the old and current likelihood and vary the sign of the advantage. Replace the critic with four samples. Compare population normalisation with mean centring, including the all-equal boundary. Reproduce the one-token GRPO surrogate with its separate sample penalty. Primary sources include OpenAI Spinning Up, InstructGPT, PPO, DeepSeekMath, DeepSeek-R1 and Dr. GRPO.

Finally give a two-feature policy a shortcut and optimise an exact expected reward. Hold out prompts that reverse the shortcut. Separate audited correctness from the training proxy. No sequences beyond one action, language understanding, stochastic convergence or model quality claims.
