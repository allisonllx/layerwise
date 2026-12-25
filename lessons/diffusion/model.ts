import recording from './recording.json';
export const data = recording;
// Undo arithmetic roundoff at ties like -0.875 before rounding for display only.
export function pixelLabel(value: number) {
  const pixel = Number(value.toFixed(10));
  return (Math.abs(pixel) < 0.005 ? 0 : pixel).toFixed(2);
}
export const timeOptions = [10, 40, 80] as const;
// Representative channels with visible detail across all recorded examples.
// Shrink and Enlarge keep their input channel. Joined channel 40 is skip channel 8.
export const previewChannels = [8, 8, 14, 14, 40, 4];
export type NoiseTime = (typeof timeOptions)[number];
export const steps = [
  {
    name: 'Add noise',
    id: 'noise-schedule',
    question: 'What does it mean to turn an image into noise?',
    cue: 'Follow one pixel as the signal fades and the noise contribution grows.',
    takeaway: 'The noise level is known during training.',
    text: 'We choose a timestep and draw Gaussian noise. A known formula mixes the clean image with that noise, creating both the input and its training target.',
    code: 't = sample_timestep()\nepsilon = gaussian_noise_like(clean)\nnoisy = sqrt(alpha_bar[t]) * clean\n      + sqrt(1 - alpha_bar[t]) * epsilon',
  },
  {
    name: 'Inside the U-Net',
    id: 'unet',
    question: 'How does the denoiser combine context and detail?',
    cue: 'Shrink a feature map, expand it, then reconnect the earlier high-resolution features.',
    takeaway: 'A smaller view for context. A shortcut for detail.',
    text: 'This small encoder–decoder combines a downsampled path with an 8 × 8 skip connection. It predicts one noise value per input pixel. The timestep tells it which noise level it is handling.',
    code: 'encoded = encoder(concat(noisy, time_plane))\nsmall = average_pool(encoded)\ncontext = bottleneck(small)\nlarge = nearest_upsample(context)\njoined = concat(large, encoded, channels)\npredicted_noise = output(decoder(joined))',
  },
  {
    name: 'Measure the error',
    id: 'noise-prediction',
    question: 'What should the U-Net learn to predict?',
    cue: 'Choose a pixel and compare the noise we saved with the network’s guess.',
    takeaway: 'The sampled noise is the target.',
    text: 'The loss averages squared prediction errors over all pixels and examples in a training batch. A digit label is never supplied to this unconditional model.',
    code: 'predicted_noise = unet(noisy, t)\nloss = mean((predicted_noise - epsilon) ** 2)\n# The target is epsilon, not the clean image or its label.',
  },
  {
    name: 'Learn the denoiser',
    id: 'training',
    question: 'What changes while the model learns?',
    cue: 'Weights change across optimizer updates. Timesteps are resampled inside each training batch.',
    takeaway: 'Training updates and diffusion timesteps are different.',
    text: 'Each update adjusts the same network using a batch of 128 pictures. The pictures in that batch can have different noise levels.',
    code: 'for update in range(4000):\n    clean = sample_training_batch(128)\n    t, epsilon = sample_timesteps_and_noise()\n    loss = noise_prediction_loss(clean, t, epsilon)\n    loss.backward()\n    adam.step()\n    adam.zero_grad()',
  },
  {
    name: 'Take a reverse step',
    id: 'reverse-step',
    question: 'How do we go down one noise level?',
    cue: 'Use the predicted noise to estimate the clean image, form a reverse-step mean, then add the scheduled randomness.',
    takeaway: 'The sampler takes us down one noise level.',
    text: 'The U-Net guesses the noise. The DDPM sampler uses that guess to estimate the clean picture and take one step toward it. On the last step it leaves out the random change.',
    code: 'noise_hat = unet(x_t, t)\nclean_hat = clip((x_t - sqrt(1-a_bar[t])*noise_hat)\n                 / sqrt(a_bar[t]), -1, 1)\nmean = c1[t]*clean_hat + c2[t]*x_t\nx_previous = mean + sqrt(variance[t])*z\n# z = 0 at t = 1; weights stay fixed',
  },
  {
    name: 'Generate from noise',
    id: 'generation',
    question: 'Can the same network make a new sample?',
    cue: 'Start from fresh Gaussian noise and reuse the trained U-Net at every reverse step.',
    takeaway: 'Generation starts without a reference image.',
    text: 'The selected seed controls the initial noise and later random draws. These 100 frames show one recorded run. Try another seed and see which shapes come out more clearly.',
    code: 'x = gaussian_noise(seed)\nfor t in reversed(range(1, 101)):\n    x = ddpm_step(x, unet(x, t), t)\n# No target, loss, gradient or weight update during sampling.',
  },
];
export function noisyImage(example: number, t: number) {
  const e = data.examples[example],
    signal = Math.sqrt(data.alphaBar[t]),
    noise = Math.sqrt(1 - data.alphaBar[t]);
  return e.clean.map((x, i) => signal * x + noise * e.noise[i]);
}
export function errors(example: number, t: number) {
  const e = data.examples[example];
  return e.noise.map((x, i) => (e.predictions[t - 1][i] - x) ** 2);
}
export function cleanEstimate(noisy: number[], noise: number[], t: number) {
  const signal = Math.sqrt(data.alphaBar[t]);
  const strength = Math.sqrt(1 - data.alphaBar[t]);
  return noisy.map((v, i) =>
    Math.max(-1, Math.min(1, (v - strength * noise[i]) / signal)),
  );
}
export function average(xs: number[]) {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}
export function reverseTerms(seed: number, t: number, pixel: number) {
  const s = data.samples[seed],
    k = 100 - t,
    x = s.frames[k][pixel],
    pred = s.predictions[k][pixel];
  const a = data.alphaBar[t],
    previous = data.alphaBar[t - 1],
    beta = data.beta[t];
  const estimate = (x - Math.sqrt(1 - a) * pred) / Math.sqrt(a);
  const clean = Math.max(-1, Math.min(1, estimate));
  const c1 = (Math.sqrt(previous) * beta) / (1 - a),
    c2 = (Math.sqrt(1 - beta) * (1 - previous)) / (1 - a);
  const variance = (beta * (1 - previous)) / (1 - a),
    mean = c1 * clean + c2 * x,
    z = s.innovations[k][pixel];
  return {
    x,
    pred,
    estimate,
    clean,
    c1,
    c2,
    variance,
    mean,
    z,
    next: mean + Math.sqrt(variance) * z,
  };
}
export const unetStages = [
  {
    name: 'Encode',
    shape: '16 × 8 × 8',
    side: 8,
    channels: 16,
    detail:
      'Two 3 × 3 convolutions turn the noisy image and timestep plane into 16 feature maps. Keep these maps for the skip connection.',
  },
  {
    name: 'Downsample',
    shape: '16 × 4 × 4',
    side: 4,
    channels: 16,
    detail:
      'Average each 2 × 2 window. Each map shrinks to 4 × 4. We still have 16 maps.',
  },
  {
    name: 'Bottleneck',
    shape: '32 × 4 × 4',
    side: 4,
    channels: 32,
    detail:
      'Two more convolutions process the smaller spatial grid, producing 32 channels of context.',
  },
  {
    name: 'Upsample',
    shape: '32 × 8 × 8',
    side: 8,
    channels: 32,
    detail:
      'Nearest-neighbor upsampling repeats each value over a 2 × 2 area. It enlarges the map without inventing new fine detail.',
  },
  {
    name: 'Join the skip',
    shape: '48 × 8 × 8',
    side: 8,
    channels: 48,
    detail:
      'Concatenate 32 upsampled channels with the 16 encoder channels. Channels 0–31 come from the bottleneck path; 32–47 come from the skip. Each map keeps its own values.',
  },
  {
    name: 'Decode',
    shape: '16 × 8 × 8',
    side: 8,
    channels: 16,
    detail:
      'Convolutions mix the joined features. A final 1 × 1 convolution then maps these 16 channels to one 8 × 8 noise prediction.',
  },
];
