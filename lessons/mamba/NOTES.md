# Mamba-1 lesson trial

## Scope

A numerical Mamba-1 mixer with input width 2, inner width 4, state size 2, convolution width 2 and time-step rank 1. The inputs are explicit value/marker pairs. The marker is an input feature, not a learned importance label. All weights are fixed illustrative choices; the lesson does not demonstrate trained recall or classification.

The computation includes input projection, left-padded causal depthwise convolution, SiLU, input-dependent delta/B/C, the discretized state recurrence, C readout, the internal D shortcut, SiLU output gating, and output projection. A is negative and fixed across the sequence. B and C are shared across inner channels, while delta varies by channel. States start at zero.

The browser evaluates a sequential scan. It does not implement the hardware-aware parallel scan, training, stacked normalized residual blocks, token embeddings, a task head, or Mamba-2. The output gate is not a probability. Displayed values round to three decimal places; calculations retain full precision.

## Validation

`node scripts/check-mamba.cjs` compares against an independently unrolled recurrence, all causal prefixes, zero inputs, and saved float64 PyTorch fixtures. `scripts/mamba-reference.py` independently expresses the projections as matrices and the convolution as grouped conv1d. These validate arithmetic for the examples, not model quality.

## Sources

- [Mamba paper](https://arxiv.org/abs/2312.00752)
- [Official Mamba-1 module](https://github.com/state-spaces/mamba/blob/main/mamba_ssm/modules/mamba_simple.py)
- [Official selective scan reference](https://github.com/state-spaces/mamba/blob/main/mamba_ssm/ops/selective_scan_interface.py)

The real-scale panel uses official Mamba-1 defaults (expansion 2, state size 16, convolution width 4) with a hypothetical model width of 768, not a named checkpoint. Its 24,576 state entries exclude convolution cache and other model storage.

## State-update motion study

Step 4 adds a signed number-line close-up linked to sequence progress and the selected history bar. Retention and addition are interpolated for teaching; they are not extra recurrent timesteps. The before/after matrices and equation show exact completed model values. Reduced-motion preference uses discrete stage values. Playback is user-initiated; the local phase slider and stage buttons allow inspection without playback. No sound or generated assets are used.

Run `node scripts/check-mamba-motion.cjs` to check interpolation endpoints, signs, cancellation and bounds. Visual evidence and the production brief are local under `.incline/studies/mamba-state-motion-v1`.

## Concept-first introduction — 4 October 2026

The default route now renders `journey.tsx`; the original numerical lesson remains at `/mamba/calculations`. `recall.ts` implements explicit latest-letter and latest-starred-letter rules for a pedagogical comparison. This is not the paper’s full selective-copy task, not a trained Mamba, and not evidence that general nonselective models cannot solve it. The one-hot state slots are named for clarity; actual Mamba coordinates are learned features.

The first chapter teaches purpose, state, selection, block roles and readout; the second independently teaches arithmetic. State the discontinuity in inputs/dimensions rather than implying a shared trained forward pass.
