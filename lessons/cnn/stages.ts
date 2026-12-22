import { type CnnModel, format } from './model';
export const steps = [
  {
    short: 'Image input',
    title: 'Read one pixel',
    question: 'How bright is the pixel you picked?',
    watch: 'Follow its position from the picture to the grid of numbers.',
    takeaway: 'Each pixel has one brightness value.',
    idea: 'We use one grayscale image. Its shape starts with two ones because we have one image in the batch and one channel per image.',
  },
  {
    short: 'Convolution',
    title: 'Move a filter across the image',
    question: 'How do nine pixels give us one number?',
    watch:
      'Multiply each pixel by the weight in the same spot. Add the nine products to fill one square of the map.',
    takeaway: 'The filter stays the same as the window moves.',
    idea: 'All filters use the same image. Each produces its own map.',
  },
  {
    short: 'ReLU',
    title: 'Turn negative values into zeros',
    question: 'Which squares will look different after ReLU?',
    watch:
      'Each square tells us how much a filter responded. ReLU keeps positive responses and sets the rest to zero.',
    takeaway: 'Only positive responses pass through.',
    idea: 'ReLU stands for rectified linear unit. It takes the larger of zero and the input. This change of rule at zero makes ReLU nonlinear. Stacking layers that only multiply by weights and add biases would still be equivalent to a single such layer. ReLU lets a network learn more complicated patterns.',
  },
  {
    short: 'Max pooling',
    title: 'Find the largest number nearby',
    question: 'Which value makes it into the smaller map?',
    watch:
      'Each group of four squares contributes one number. Look for it in the output.',
    takeaway: 'We keep the largest value in each group of four.',
    idea: 'Each channel has its own groups of four. The windows don’t overlap, so both the height and width shrink by half.',
  },
  {
    short: 'Flatten',
    title: 'Read the three maps into a list',
    question: 'Where does this square land in the list?',
    watch: 'Read each map row by row, starting with channel 0.',
    takeaway: 'Flattening changes where we put each number.',
    idea: 'The channel, row and column tell us the position in the new list. If we had several images, each would have its own list.',
  },
  {
    short: 'Class scores',
    title: 'Build a score for each guess',
    question: 'How much does one number contribute to each guess?',
    watch:
      'Watch how the same value is multiplied by one weight for T and another for L.',
    takeaway: 'Both guesses use the whole list.',
    idea: 'We start each score at its bias and add up the weighted numbers. The scores can be negative. You’ll often hear them called logits.',
  },
  {
    short: 'Softmax',
    title: 'Split the probability between two guesses',
    question: 'How much of the total goes to the higher score?',
    watch:
      'Subtract the largest score from both, raise e to each result, then divide by the sum.',
    takeaway: 'The higher score keeps the lead.',
    idea: 'A high percentage tells us the CNN strongly prefers one answer. To find out how often it’s right, we’d need to test it on more pictures.',
  },
];
export function describeStage(
  model: CnnModel,
  step: number,
  channel: number,
  index: number,
) {
  const side = model.convolution[0].length,
    poolSide = model.pooled[0].length,
    features = model.flattened.length;
  const safeIndex = Math.min(index, side * side - 1);
  const r = Math.floor(safeIndex / side),
    c = safeIndex % side;
  const pr = Math.floor(r / 2),
    pc = Math.floor(c / 2),
    pooledIndex = pr * poolSide + pc;
  const featureIndex = channel * poolSide * poolSide + pooledIndex;
  const patch = model.activated[channel]
    .slice(pr * 2, pr * 2 + 2)
    .flatMap((row) => row.slice(pc * 2, pc * 2 + 2));
  const shapes = [
    '[1, 1, 6, 6]',
    `[1, ${model.filters.length}, ${side}, ${side}]`,
    `[1, ${model.filters.length}, ${side}, ${side}]`,
    `[1, ${model.filters.length}, ${poolSide}, ${poolSide}]`,
    `[1, ${features}]`,
    '[1, 2]',
    '[1, 2]',
  ];
  const origins = [
    'The grid uses brightness values from 0 to 1. It includes your pixel edits.',
    '',
    'The signed feature maps from convolution. All maps stay in the network when you switch views.',
    'The nonnegative feature maps produced by ReLU. Pooling operates independently within each channel.',
    'Read each pooled map row by row, starting with channel 0 and ending with channel 2.',
    'Flattening gave us one list. The weights in the dense layer tell us how much each number in the list adds to or takes away from each score.',
    'The dense layer gave us two scores. To turn them into percentages, we use the same denominator for both.',
  ];
  const codes = [
    'X = grayscale_pixels / maximum_pixel_value\nX = X.reshape(batch=1, channels=1, height=6, width=6)',
    '',
    'activated = maximum(0, convolution)',
    'for channel, row, col in pooled_positions:\n    window = activated[channel, 2*row:2*row+2, 2*col:2*col+2]\n    pooled[channel, row, col] = max(window)',
    'features = pooled.reshape(batch=1, features=-1)\n# channel first, then rows, then columns',
    'for class_id in [0, 1]:\n    logits[class_id] = sum(features * weights[:, class_id]) + bias[class_id]',
    'shifted = logits - max(logits)\nexponentials = exp(shifted)\nprobabilities = exponentials / sum(exponentials)',
  ];
  const calculations = [
    `Pixel [${Math.floor(index / 6)}, ${index % 6}] = ${format(model.input[Math.floor(index / 6)][index % 6])}. A value of 0 is dark; 1 is bright. No learned computation has happened yet.`,
    '',
    `ReLU(${format(model.convolution[channel][r][c])}) = max(0, ${format(model.convolution[channel][r][c])}) = ${format(model.activated[channel][r][c])}`,
    `max(${patch.map(format).join(', ')}) = ${format(model.pooled[channel][pr][pc])}`,
    `Channel ${channel}, row ${pr}, column ${pc} → feature ${featureIndex}. Value ${format(model.pooled[channel][pr][pc])} stays ${format(model.flattened[featureIndex])}.`,
    model.logits
      .map(
        (v, cl) =>
          `Class ${cl === 0 ? 'T' : 'L'}: ${model.flattened.map((x, i) => `${format(x)} × (${format(model.weights[i][cl])})`).join(' + ')} + bias (${format(model.bias[cl])}) = ${format(v)}`,
      )
      .join('\n\n'),
    model.logits
      .map(
        (v, cl) =>
          `Class ${cl === 0 ? 'T' : 'L'}: exp(${format(v)} − ${format(Math.max(...model.logits))}) / ${format(model.denominator)} = ${format(model.probabilities[cl])}`,
      )
      .join('\n\n'),
  ];
  return {
    inputShape: step === 0 ? '6 × 6 pixels' : shapes[step - 1],
    outputShape: shapes[step],
    origin: origins[step],
    code: codes[step],
    calculation: calculations[step],
    r: step === 0 ? Math.floor(index / 6) : r,
    c: step === 0 ? index % 6 : c,
    pr,
    pc,
    featureIndex,
    pooledIndex,
    patch,
  };
}
