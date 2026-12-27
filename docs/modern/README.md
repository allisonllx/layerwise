# Modern LLMs

Choose **Modern LLMs** at `/#modern` or open `/modern/position`. If queries, keys and values are new to you, start with `/transformer#attention`. The eight lessons span 34 numbered chapters with seven optional opening scenes and follow two questions. What should a model keep from earlier tokens? What should it pass to later layers?

Every chapter has an experiment, a calculation you can inspect and a **Where is this used?** note. The examples use explicit vectors, synthetic scores and idealised cost counts. No trained model runs here. A rotation identity, path in an attention mask or reduction in stored bytes cannot predict task quality, retrieval accuracy or elapsed GPU time.

## Reading routes and checks

1. **Position and order** · `/modern/position#rotation`\
   Slide the key and query by the same number of steps. With q = [1, 0.5], k = [0.5, 1] and the query rotated an extra angle a, the dot product is cos(a) + 0.75 sin(a). A gap of two means 60° here, for a score of about 1.15. The starting angle cancels. A single pair repeats, and the gap cannot determine the score without the content. Compare [sinusoids](https://arxiv.org/abs/1706.03762), [relative representations](https://arxiv.org/abs/1803.02155), [ALiBi](https://arxiv.org/abs/2108.12409) and [RoFormer](https://arxiv.org/abs/2104.09864).
2. **Longer contexts** · `/modern/context#bands`\
   With four frequency pairs and 8× extension, PI divides every frequency by eight. Fixed NTK-aware scaling divides successive pairs by 1, 2, 4 and 8. The YaRN view starts at 4×. Pair 2 mixes 0.01 with 0.0025 to give about 0.0038352 radians per step. It illustrates the continuous ramp in frequency space and explains attention scaling separately. The LongRoPE controls explore candidate factors and retained positions without search or tuning. See [PI](https://arxiv.org/abs/2306.15595), [YaRN including the NTK-aware derivation](https://arxiv.org/abs/2309.00071), [LongRoPE](https://arxiv.org/abs/2402.13753) and [Phi-3 Mini's published factors](https://huggingface.co/microsoft/Phi-3-mini-128k-instruct/blob/main/config.json).
3. **Sharing attention memory** · `/modern/cache#groups`\
   At 4,096 tokens, 32 layers, width 128 and two bytes per scalar, one KV head needs 64 MiB. Eight, two and one KV heads use 512, 128 and 64 MiB. A 128-wide shared latent plus a 64-wide rotary key occupies 48 MiB. These are alternative layouts. They exclude allocation rounding, temporary activations and weights. See [MQA](https://arxiv.org/abs/1911.02150), [GQA](https://arxiv.org/abs/2305.13245) and [DeepSeek-V2](https://arxiv.org/abs/2405.04434). Continue at `/systems/inference#memory`.
4. **Selective attention** · `/modern/reach#paths`\
   At width four each local layer extends the possible reach by three. The last token reaches ten inputs after three local layers or all twelve with a full third layer. The sparse retrieval example averages keys in pairs. The strongest key can disappear when paired with its opposite. [Mistral](https://arxiv.org/abs/2310.06825), [StreamingLLM](https://arxiv.org/abs/2309.17453), [Gemma 3](https://arxiv.org/abs/2503.19786) and [DeepSeek-V4](https://huggingface.co/docs/transformers/model_doc/deepseek_v4) use different ways to preserve access to older context. The toy selector has no learned indexer. Compare dense tiling at `/systems/flash#traffic`.
5. **Attention as memory** · `/modern/state#delta`\
   Start at [2, 8]. With per-coordinate retention [1, 0.5], the faded state is [2, 4]. Reading the unit key [0.6, 0.8] returns 4.4. Writing target 6 at rate 0.5 adds [0.48, 0.64], giving [2.48, 4.64]. Reading again gives 5.2. The first chapter uses a normalised positive kernel. The correction chapters use an unnormalised recurrent read. See [Linear Transformers](https://arxiv.org/abs/2006.16236), [Gated DeltaNet](https://arxiv.org/abs/2412.06464), [Qwen3-Next](https://huggingface.co/docs/transformers/v5.0.0/model_doc/qwen3_next) and [Kimi Linear, equation 1](https://arxiv.org/abs/2510.26692). Compare the selective state in `/mamba#state`.
6. **Inside a decoder block** · `/modern/block#gate`\
   Shift every coordinate by the same amount. LayerNorm removes the shift while RMSNorm retains direction before learned gains. For a plain hidden width of six, a gated width of four gives the same matrix count at fixed input width. See [RMSNorm](https://arxiv.org/abs/1910.07467), [GLU variants](https://arxiv.org/abs/2002.05202) and [LLaMA](https://arxiv.org/abs/2302.13971).
7. **Mixture of experts** · `/modern/experts#balance`\
   A selection penalty of 0.46 spreads the varied example evenly. Identical margins make all tokens switch at once. Experts share selected probability mass using the original affinities. For the narrow routed branch example, halving the width with two experts halves the exchange from 32 to 16 KiB but raises matrix work from about 25.2 to 29.4 million multiply-accumulates. Compare [Switch](https://arxiv.org/abs/2101.03961), [DeepSeekMoE](https://arxiv.org/abs/2401.06066), [DeepSeek-V3](https://arxiv.org/abs/2412.19437) and [Kimi K3 §2.3](https://arxiv.org/abs/2607.24653). Follow the traffic at `/systems/distributed#experts`.
8. **Paths through depth** · `/modern/depth#blocks`\
   A zero query gives every source equal weight. The embedding stays separate when updates are grouped. In the last chapter a positive two-by-two mixer can be scaled exactly to a doubly stochastic matrix. Its repeated application preserves the mean, even as streams become less distinct. The example isolates the residual path. Compare [Attention Residuals](https://arxiv.org/abs/2603.15031), [Hyper-Connections](https://arxiv.org/abs/2409.19606) and [mHC](https://arxiv.org/abs/2512.24880). [Kimi K3](https://arxiv.org/abs/2607.24653) uses Block AttnRes and [DeepSeek-V4](https://huggingface.co/docs/transformers/model_doc/deepseek_v4) uses mHC.

## First reading

The [current walkthrough](../teaching/learning-journey.md) includes the updated figures. The notes below describe the original review.

A reader following the [track review process](../TRACKS.md) tried each of the 23 prompts in order. The review caught cases where the initial controls had already performed the requested change. The position, context, head-sharing and layer-reach experiments now start before that change. The sensor example identifies the key and count before introducing a different write rule. The depth experiment changes the update while it still has visible weight, then suppresses it with the query. Browser checks cover the missing learned slot and the changed AttnRes output.

## Implementation and review

The [track catalog](../../lib/modern-catalog.ts) supplies search terms, routes and chapter links. The [reader](../../lessons/systems/reader.tsx) loads each lesson on demand and reuses both themes. Chapter state resets on navigation. Calculations live in [model.ts](../../lessons/modern/model.ts) and [flow.ts](../../lessons/modern/flow.ts), separate from the controls and diagrams.

Run `npm ci` once if needed, then `npm run dev` from the folder containing package.json. Run `npm test` for the complete suite or `node --experimental-strip-types --test lessons/modern/*.mjs` for the numerical checks. See the [browser setup](../inference/README.md#verification-record) for Playwright. Set `ONLY=position,context,cache,reach,state,block,experts,depth` to limit browser checks to this track.

The original production build passed Chromium checks at 375 and 1440 pixels, with additional 320 and 860 pixel checks across the initial 23 chapters. These checks use emulated viewports. Physical devices, assistive technology and other browser engines remain unverified.

[Rotary geometry](1440-position-rotation.png) · [KV grouping](1440-cache-groups.png) · [Sliding window](1440-reach-window.png) · [Routing on mobile](375-experts-route.png) · [Stream mixing on mobile](375-depth-streams.png)
