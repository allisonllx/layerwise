# Mamba-1 lesson trial

## Scope

A numerical Mamba-1 mixer with input width 2, inner width 4, state size 2, convolution width 2 and time-step rank 1. The inputs are explicit value/marker pairs. The marker is an input feature, not a learned importance label. All weights are fixed illustrative choices; the lesson does not demonstrate trained recall or classification.

The computation includes input projection, left-padded causal depthwise convolution, SiLU, input-dependent delta/B/C, the discretized state recurrence, C readout, the internal D shortcut, SiLU output gating, and output projection. A is negative and fixed across the sequence. B and C are shared across inner channels, while delta varies by channel. States start at zero.

The browser evaluates a sequential scan. It does not implement the hardware-aware parallel scan, training, stacked normalized residual blocks, token embeddings, a task head, or Mamba-2. The output gate is not a probability. Displayed values round to three decimal places; calculations retain full precision.

## Validation

`node scripts/check-mamba.mjs` compares against an independently unrolled recurrence, all causal prefixes, zero inputs, and saved float64 PyTorch fixtures. `scripts/mamba-reference.py` independently expresses the projections as matrices and the convolution as grouped conv1d. These validate arithmetic for the examples, not model quality.

## Sources

- [Mamba paper](https://arxiv.org/abs/2312.00752)
- [Official Mamba-1 module](https://github.com/state-spaces/mamba/blob/main/mamba_ssm/modules/mamba_simple.py)
- [Official selective scan reference](https://github.com/state-spaces/mamba/blob/main/mamba_ssm/ops/selective_scan_interface.py)

The real-scale panel uses official Mamba-1 defaults (expansion 2, state size 16, convolution width 4) with a hypothetical model width of 768, not a named checkpoint. Its 24,576 state entries exclude convolution cache and other model storage.

## State-update motion study

Step 4 adds a signed number-line close-up linked to sequence progress and the selected history bar. Retention and addition are interpolated for teaching; they are not extra recurrent timesteps. The before/after matrices and equation show exact completed model values. Reduced-motion preference uses discrete stage values. Playback is user-initiated; the local phase slider and stage buttons allow inspection without playback. No sound or generated assets are used.

Run `node scripts/check-mamba-motion.mjs` to check interpolation endpoints, signs, cancellation and bounds. Visual evidence and the production brief are local under `.incline/studies/mamba-state-motion-v1`.

## Reader and calculations

The game in `/mamba` compares two handwritten rules. Readers can edit the stars, then follow the same cards through a separate numerical example. The question mark ends the game. Each preceding card gives the mixer a letter code and a binary marker. The mixer has no trained letter predictor. Its two outputs are features.

The reader shares card selection and state coordinates across chapters. The calculation dialog opens a copy of the current example. The standalone `/mamba/calculations` route retains the original numerical examples and links. Both views use the saved reading theme.

Run `node scripts/check-mamba-recall.mjs` for the game and its input encoding. The model checks also compare the surviving contributions from each position against an independent expansion of the recurrence.
