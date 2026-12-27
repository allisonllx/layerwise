import type { ReactNode } from 'react';
import type { diffusionChapterIds } from '../../lib/lesson-catalog';

type Chapter = {
  label: string;
  title?: ReactNode;
  play?: string;
  lead?: string;
  body?: string;
  prompt?: string;
  panel?: string;
  caption?: string;
  next?: string;
  note?: [string, string];
  calculation?: number;
  prediction?: [string, string[], number, string];
};

export const chapters: Record<(typeof diffusionChapterIds)[number], Chapter> = {
  'first-look': { label: 'First look' },
  overview: {
    label: 'The big picture',
    title: (
      <>
        How can a model <em>learn to draw?</em>
      </>
    ),
    play: 'Meet the two parts of diffusion',
    lead: 'Imagine trying to draw a 3 from scratch. Now imagine someone gives you a smudged 3 and asks you to clean up a small part of it. Where would you start?',
    body: 'We can give a computer plenty of practice with that second job. We take handwritten digits, mix in random speckles called noise, and teach a network to guess what we added.',
    prompt:
      'Switch to Generate. What takes the place of the handwritten digit?',
    panel: 'One network, two jobs',
    caption:
      'Once the network has learned from many digits, we can start with random noise and use its guesses to build a new image.',
    next: 'Add some noise',
    note: [
      'What model are we using?',
      'This is a small denoising diffusion probabilistic model (DDPM). We trained it on 1,500 handwritten digits. It gets no text prompt or digit label. You’ll see recorded calculations from that run.',
    ],
  },
  'noise-schedule': {
    label: 'Adding noise',
    title: (
      <>
        When does the digit <em>disappear?</em>
      </>
    ),
    play: 'Turn up the noise',
    lead: 'Each picture has just 64 squares. We give every square a random number. Some numbers brighten a square and others darken it.',
    body: 'A number called the timestep, written t, tells us how much of the original picture to keep and how much noise to mix in. At higher values of t, the digit gets harder to see.',
    prompt:
      'Try the same digit at 10, 40 and 80. Leave it at a level you’d like to investigate.',
    panel: 'The same digit at different noise levels',
    caption:
      'We keep the random numbers fixed while you change the level, so you can see what the mix alone does.',
    next: 'Follow one pixel',
    calculation: 0,
    note: [
      'Where do the random numbers come from?',
      'We draw one number per pixel from a bell-shaped distribution centered on zero. Small changes are common. A few pixels get a much larger push. This is Gaussian noise.',
    ],
  },
  'one-pixel': {
    label: 'One pixel',
    title: (
      <>
        What happened to <em>this square?</em>
      </>
    ),
    play: 'Follow a pixel through the mix',
    lead: 'Here’s the same picture. Pick a square and follow it across the three grids. Black starts at −1, white at +1 and gray sits in between.',
    body: 'We multiply the original brightness by one weight and the random number by another. Then we add the two results. The same pair of weights works across the whole picture.',
    prompt:
      'Change the noise level and watch the two weights. Which part of the sum gets smaller?',
    panel: 'From brightness to a noisy pixel',
    caption:
      'A screen can only show so much black or white. The calculation keeps the full value, even when it goes past −1 or +1.',
    next: 'Try a guess',
    calculation: 0,
    note: [
      'Why don’t the weights add up to 1?',
      'These weights control the size of two signals. We choose them so their squares add up to 1. For instance, weights of 0.8 and 0.6 give 0.64 + 0.36 = 1.',
    ],
  },
  'your-guess': {
    label: 'Your turn',
    title: (
      <>
        How much noise <em>did we add?</em>
      </>
    ),
    play: 'Guess the noise at one pixel',
    lead: 'Let’s hide the original picture and the random numbers. You get the noisy image and its noise level. Those are the two clues our network gets, too.',
    body: 'A bright square could belong to a pen stroke, or a big positive noise value could have made it bright. Look at the squares around it. Does it seem to fit?',
    prompt:
      'Guess the random number before we multiplied it by the noise weight. Check your guess against the one we saved.',
    panel: 'You and the trained network',
    caption:
      'Even the network can’t know the exact answer every time. We can check both guesses because we made this noisy picture ourselves.',
    next: 'Look inside the network',
    note: [
      'Why guess the noise?',
      'We know the recipe we used to mix the picture. If we knew the noise, we could subtract its contribution and divide by the image weight to get the original back. We’ll try that in a few pages.',
    ],
  },
  unet: {
    label: 'Inside the U-Net',
    title: (
      <>
        Is this speck <em>part of a stroke?</em>
      </>
    ),
    play: 'See how the U-Net uses nearby pixels',
    lead: 'A few bright pixels in a row might be part of a line. To tell whether that line curves around into a loop, it helps to see more of the digit.',
    body: 'Our network, called a U-Net, makes smaller maps so each square can take in more of the picture. On the way back up, it brings back the fine detail it saved earlier.',
    prompt:
      'Follow steps 1 to 4, then pick Join. Can you spot the map we saved in step 1?',
    panel: 'One trip through the U-Net',
    caption:
      'The network gets the noisy picture and its noise level. It makes 64 noise guesses, one for each square.',
    calculation: 1,
    next: 'Check the guesses',
    note: [
      'How does the U-Net see the noise level?',
      'We divide t by 100 and put that value in every square of a second grid. The first filters see this grid alongside the noisy picture. A single network can learn to handle all 100 levels.',
    ],
  },
  'noise-prediction': {
    label: 'Measuring error',
    title: (
      <>
        How far off <em>was the guess?</em>
      </>
    ),
    play: 'Check all 64 guesses',
    lead: 'Bring back the noise we saved. For each square, subtract that number from the U-Net’s guess. That leaves the error.',
    body: 'We square each error so a guess that’s too high can’t cancel out one that’s too low. Average all 64 squares and we have a single number for this image, the mean squared error.',
    prompt: 'Find the biggest miss, then compare it with a nearby pixel.',
    panel: 'The network’s guesses and our answers',
    caption:
      'These predictions come from the trained network on a digit it didn’t train on. During training, the same calculation tells us how much the guesses need to improve.',
    next: 'See how it learned',
    calculation: 2,
    prediction: [
      'Two pixels have errors of +1 and −1. What’s their mean squared error?',
      ['0', '1'],
      1,
      'Squaring gives us 1 and 1. Their average is 1.',
    ],
  },
  training: {
    label: 'Training',
    title: (
      <>
        What changes <em>with practice?</em>
      </>
    ),
    play: 'Replay 4,000 training updates',
    lead: 'Now rewind to when the network was making its first guesses. We gave it 128 digits at a time, each with a randomly chosen noise level and fresh noise.',
    body: 'After each batch, we used the errors to work out how to adjust the network’s weights. Every 250 updates we checked its progress on the same 297 other digits, with the same noise each time.',
    prompt: 'Play the recorded run. When did the error fall fastest?',
    panel: 'How well did it predict the noise?',
    caption:
      'A training update changes the weights. A timestep tells us how noisy a picture is. One batch can include many timesteps.',
    next: 'Use the prediction',
    calculation: 3,
    note: [
      'How does an error change a weight?',
      'Backpropagation estimates how the loss would change if we nudged each weight. An optimizer called Adam uses those slopes and their recent history to adjust the weights. This U-Net has 25,777 of them.',
    ],
  },
  'clean-estimate': {
    label: 'Undoing the mix',
    title: (
      <>
        Can one guess <em>bring it back?</em>
      </>
    ),
    play: 'Try to recover the original',
    lead: 'We know how we mixed the digit with noise. Let’s work backwards. Subtract the predicted noise contribution, then divide by the weight we gave the original picture.',
    body: 'At a high noise level, that last step means dividing by a small number. Even a small mistake in the noise guess can make a big difference to the picture.',
    prompt:
      'Try level 80. Switch between the saved noise and the U-Net’s guess. Which details change?',
    panel: 'Two ways to undo the same mix',
    caption:
      'The saved noise is an answer key we have for this exercise. When we make a new image, there’s no answer key.',
    next: 'Start with fresh noise',
    note: [
      'Why show the original again?',
      'This digit lets us check whether the estimate looks right. The network only sees the noisy picture and t. We limit the estimated brightness to the range from −1 to +1, just as the sampler does.',
    ],
  },
  'fresh-noise': {
    label: 'From training to generation',
    title: (
      <>
        Why start with <em>random noise?</em>
      </>
    ),
    play: 'Find the starting point',
    lead: 'At level 80, you might still make out a stroke. Keep going to level 100 and the original picture contributes less than a thousandth of its brightness.',
    body: 'The U-Net practiced on pictures this noisy. That gives us a place to start drawing. We can give it fresh random numbers like the ones on the right and ask for its first guess.',
    prompt:
      'Drag the slider down, then back to 100. Look at the two grids. Can you still tell which digit we started with?',
    panel: 'Where the two jobs meet',
    caption:
      'By level 100, both grids look like the random speckles the network saw during training. We can start a new picture without borrowing anyone’s handwriting.',
    next: 'Take a reverse step',
    prediction: [
      'What does the network need to start a new picture?',
      ['A clean digit', 'Noise and its level'],
      1,
      'The patterns it learned from many handwritten digits are already in its weights.',
    ],
  },
  'reverse-step': {
    label: 'One reverse step',
    title: (
      <>
        What changes in <em>one step?</em>
      </>
    ),
    play: 'Take one step toward a new image',
    lead: 'Let’s follow those fresh random numbers. We’ll pause the run at level 40 and see how the network helps us get to level 39.',
    body: 'The network guesses the noise. We use that guess to estimate a clean image, then blend a little of that estimate into the current picture. The sampler, the part of the program that makes the next picture, usually adds a small random change too.',
    prompt:
      'Step through the calculation. Compare the current picture with the next one. How much changed?',
    panel: 'From one noise level to the next',
    caption:
      'Feed each picture back for another guess until you reach level zero. That picture is the output. The weights stay fixed.',
    calculation: 4,
    next: 'Watch the whole run',
    note: [
      'Why add randomness while removing noise?',
      'Several cleaner pictures could fit what we see. The blend gives a middle value for each pixel. This sampler draws a value around it so different runs can take different paths. At the last step it adds no fresh noise.',
    ],
  },
  generation: {
    label: 'Generation',
    title: (
      <>
        When do you see <em>a digit?</em>
      </>
    ),
    play: 'Watch all 100 reverse steps',
    lead: 'Let’s go back to the start of that run. The first frame is random noise. At each step the same U-Net looks at the latest picture and makes a fresh guess.',
    body: 'The sampler takes us from level 100 down to zero. Early on, a few light patches might suggest several different shapes. Later the strokes settle into place.',
    prompt:
      'Press Play. Pause when you think you can tell what the picture will look like.',
    panel: 'A new picture, one step at a time',
    caption:
      'You’re watching a recording of the model’s actual steps. Nobody asked it to draw a particular digit.',
    calculation: 5,
    next: 'Compare three runs',
    prediction: [
      'What changes between two steps?',
      ['The network’s weights', 'The picture and noise level'],
      1,
      'We finished training earlier. Each new picture and its level go through the same network.',
    ],
  },
  seeds: {
    label: 'Random seeds',
    title: (
      <>
        What if we <em>start again?</em>
      </>
    ),
    play: 'Compare three starting points',
    lead: 'We ran the same sampler three times. Each run has its own seed, a number that lets us repeat a sequence of random draws.',
    body: 'The seed changes the starting noise and the small random changes along the way. The trained network and the recipe for each step stay the same.',
    prompt:
      'Drag all three runs back to the start, then move forward together. Which result looks most like a digit to you?',
    panel: 'Same network, three seeds',
    caption:
      'This small model sometimes makes a smudge or an ambiguous shape. It learned from digits, but it has no rule that guarantees a readable one.',
    next: 'Revisit the first pair',
  },
  recap: {
    label: 'The whole story',
    title: (
      <>
        Back to the <em>two pictures</em>
      </>
    ),
    play: 'Trace the two pictures back',
    lead: 'Picture A came from a person’s handwriting. Picture B began as noise. Even if you read both as a 3, the model never saw A as a target for B.',
    body: 'During training we knew the noise because we added it. During generation we used what the network had learned to turn fresh noise into a new picture, one guess at a time.',
    prompt: 'Pick a step to revisit its calculations.',
    panel: 'How each picture got here',
    prediction: [
      'We start a fourth run from fresh noise. Can we check its first guess against the exact noise added to a hidden digit?',
      ['Yes, we know the seed', 'No digit was hidden'],
      1,
      'The seed lets us repeat the random draws. During generation we never picked a clean digit to corrupt, so there’s no paired target like the one we had during training.',
    ],
    caption:
      'A was one of the 297 digits we kept aside to test the network. B was the final frame of seed 43.',
  },
};
