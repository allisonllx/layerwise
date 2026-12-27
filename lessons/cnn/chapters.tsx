import { format } from './model';
import type { Experiment } from './experiments';

export const pagesFor = ({ model, channel, row, col, cell }: Experiment) =>
  [
    ['First look'],
    [
      'The big picture',
      <>
        How do we go from an edge to <em>a letter?</em>
      </>,
      'Look at the letters T and L. Both have a vertical stroke and a horizontal one. So finding a line is useful, but it won’t tell us which letter we’re looking at.',
      'A convolutional neural network (CNN) can use the same clues to recognize both letters. First we’ll slow things down and see how a filter spots the edge of the lighthouse. Then we’ll use three filters to tell T from L.',
      'Pick a box for a preview of the letter classifier.',
      'Three filters, two possible answers',
      'A filter measures a pattern in a small patch. A class is a label for the whole picture.',
    ],
    [
      'Pixels',
      <>
        How bright is <em>one pixel?</em>
      </>,
      'Here’s the edge of the lighthouse, drawn with just 36 pixels. The computer gets one number for each pixel. On our scale, 0 is black and 1 is white.',
      'Turn on “Show numbers” and read across the top row. In the original lighthouse picture, the jump from 0.2 to 0.8 is where the tower meets the sky.',
      'Pick a pixel and move the slider. The CNN will use your edited picture in the next steps.',
      'A 6 × 6 image',
      'We drew this grid by hand to match the lighthouse. Next we’ll look closely at just nine of these pixels.',
    ],
    [
      'Why two filters?',
      <>
        What can we see in <em>nine pixels?</em>
      </>,
      'Here’s the same 6 × 6 picture. See the outline? It marks a 3 × 3 piece of the image, called a patch. We’ve enlarged it so you can read all nine numbers.',
      'Does this patch get brighter to the right? Add up the right column and subtract the left. The rightward filter’s weights tell us which pixels to add (+1), subtract (−1) or skip (0). The downward filter does the same thing with the bottom and top rows.',
      'Pick a pixel in the enlarged patch. Follow it to the same spot in both filters.',
      'One patch, two measurements',
      'We now have two numbers for one patch. Each number goes into a separate map.',
    ],
    [
      'Convolution',
      <>
        Where does <em>that number go?</em>
      </>,
      `Look for the highlighted ${Number(format(model.convolution[channel][row][col])).toFixed(1).replace('-', '−')} in the ${channel ? 'downward' : 'rightward'} map. That’s the number we got from patch ${cell + 1}. Its position in the map tells us where the patch sits in the picture.`,
      'The CNN repeats that calculation as it slides the filter across the picture. That’s convolution. Every patch gets a square in the grid of results, called a feature map.',
      'Press Scan, then pick a number in the map to see which nine pixels gave us that number.',
      'From one patch to a whole map',
      'Each filter builds its own map. Switching tabs changes which map you see. The CNN keeps both.',
    ],
    [
      'ReLU',
      <>
        Why turn negatives <em>into zeros?</em>
      </>,
      'Here’s the feature map you just made. A positive number means the picture got brighter in the direction we checked. A negative number means it got darker.',
      'Suppose two patches give us +2 and −2. If we just added them, we’d get zero, the same as two patches of flat gray. We’d lose the fact that the light went up. ReLU keeps the 2 and changes the −2 to 0, so that rise still counts.',
      'Try “Dark right” with the rightward filter. Pick a negative number and follow it across.',
      'The same map, before and after ReLU',
      'A zero here means we found no increase at this spot. So far we’re measuring changes in the picture. We haven’t tried to classify anything yet.',
    ],
    [
      'Max pooling',
      <>
        Why keep <em>just one?</em>
      </>,
      'Slide the filter over by one pixel and you can still catch the very same edge. That’s why several squares next to each other can have high numbers.',
      'Each filter makes its own map, also called a channel. We only need a rough location, so we split each map into 2 × 2 squares and keep just the largest number in each one. That’s max pooling.',
      'Pick a group of four and find the number that made it into the smaller map.',
      'Four numbers become one',
      'We found the edge of the lighthouse. Now let’s try to spot the thin white lines that make up a letter.',
    ],
    [
      'Letter filters',
      <>
        How do we spot <em>a stroke?</em>
      </>,
      'Look at the stem of the T. Each row goes black, white, black. Our rightward filter compares the two ends and gets 0. It skips the very pixel we care about.',
      'Give the middle pixel a weight of +1 and subtract the average of its two neighbors. That gives us −0.5 on each side. Repeat that row three times to spot a vertical stroke. Turn the filter a quarter turn to spot a horizontal one.',
      'Choose Corner. Compare the foot of the L with the bend. Which white pixels line up with the three +1s?',
      'One patch, three filters',
      'The corner filter looks for a line that comes down and turns right. For the letters we’ll slide one pixel at a time again.',
    ],
    [
      'Shared features',
      <>
        Is it a <em>T or an L?</em>
      </>,
      'Let’s slide each of those three filters over the whole letter. Just as we did with the lighthouse, we’ll turn negative responses into zeros and keep the largest number in each group of four.',
      'That leaves us with three small maps. Both letters have a horizontal stroke, so look at where the bright squares land on the horizontal map.',
      'Pick the horizontal map. Where does its strongest response move when you switch letters?',
      'Three maps for every letter',
      'We chose these three filters by hand. Later you’ll train a CNN to learn its own. A larger network can have hundreds of filters in a layer even with just two possible answers.',
    ],
    [
      'Flatten',
      <>
        How do we keep track of <em>where each line is?</em>
      </>,
      'The next layer expects a list. We’ve got three maps with four numbers each. If we put those twelve numbers in the same order every time, we’ll still know where each one came from.',
      'We read each map across the top row, then across the bottom. The vertical map goes first, then horizontal, then corner. That’s flattening.',
      'Pick a square on a map, then look for its position in the list.',
      'Three maps, one list',
      'Slots 5 and 6 tell us about horizontal strokes near the top. Slots 7 and 8 tell us about strokes near the bottom.',
    ],
    [
      'Class scores',
      <>
        One number, <em>two scores</em>
      </>,
      'A horizontal stroke near the top makes a T more likely. Near the bottom, it’s a clue that we’re looking at an L. How can we use that in a calculation?',
      'We gave each slot two weights, one for T and one for L. For slot 5, we picked 0.4 for T and −0.2 for L. That way, a big number in slot 5 raises the T score and lowers the L score.',
      'Compare slots 5 and 7. See how the weights swap places?',
      'Both letters use the same list',
      'The dense layer multiplies each number by its weight and adds up the results for each letter. We chose the weights by hand for now. You’ll train both layers shortly.',
    ],
    [
      'Softmax',
      <>
        Was it <em>a close call?</em>
      </>,
      'The higher score tells us which letter the CNN picked. The gap between the two scores tells us how close it was.',
      'Softmax turns the scores into percentages that add up to 100%. Close scores give us a split near 50–50. As the gap grows, the leading letter gets a bigger share.',
      'Try the cross. What does the CNN do when neither label fits?',
      'Two possible answers',
      'The CNN can only give us T or L. Even a high percentage doesn’t guarantee that the answer is right.',
    ],
    [
      'Test the filters',
      <>
        Which clues <em>matter most?</em>
      </>,
      'The L has a bend near the bottom. But the horizontal stroke at its foot already gives us a clue. How much does the corner help?',
      'Turn off a filter and we’ll replace its four numbers with zeros. The other maps and all the scoring weights stay the same, so you can see exactly what changed.',
      'Pick L and turn off Corner. Now turn off Horizontal too. Can the vertical stroke alone tell T and L apart?',
      'Try different combinations',
      'These switches only affect this experiment. Training starts with three fresh filters.',
    ],
    [
      'Training',
      <>
        Could it learn <em>its own clues?</em>
      </>,
      'So far we’ve told the CNN what to look for and how much each clue should count. This time we’ll start with random weights and give it eight pictures labeled T or L.',
      'The less probability it gives the right letter, the bigger the penalty. We average the penalties to get the loss. Backpropagation tells us how each weight affects that loss, so we can adjust the filters and the scoring layer together.',
      'Train a few steps. Watch the filter grids and the two scoring weights below them.',
      'Learn from eight letters',
      'The labels say which letter is in each picture. They say nothing about what a filter should look like.',
    ],
    [
      'Compare models',
      <>
        Did your CNN <em>read it right?</em>
      </>,
      'Let’s give both networks the same letter. On the left are our hand-picked filters and scoring weights. On the right are the ones from your training run.',
      'The filters may look quite different. Can the two networks still agree on the letter?',
      'Press Play to follow the calculations or jump to the predictions. Drag the slider back to step 0 to see where training began.',
      'Same letter, two networks',
      'Both networks have three filters and two possible answers. We’d need more unseen letters to tell which network works better overall.',
    ],
    [
      'The whole CNN',
      <>
        From a patch <em>to a letter</em>
      </>,
      'On the lighthouse, a change in brightness told us where the tower ended. On a letter, a pattern of light and dark can tell us where a stroke sits.',
      'Every filter sees the whole image, one patch at a time. Both letter scores use all three maps. In a deeper CNN, another layer of filters could combine strokes into corners or curves before the classifier sees them.',
      'Pick a box to revisit its calculations.',
      'Inside your letter classifier',
      'Switch between your network and ours to see where the two runs differ.',
    ],
  ] as const;

export const predictions = {
  15: [
    'Four filters each give a 6 × 6 map on a new picture. After pooling separate 2 × 2 squares, how many numbers reach the list?',
    ['9', '36', '144'],
    1,
    'Each map shrinks to 3 × 3. Four maps give 4 × 9 = 36 numbers, however many labels we want to score.',
  ],
  3: [
    'What would the rightward filter give us on a patch of pure white?',
    ['A big positive number', 'Zero'],
    1,
    'Both columns add up to 3. Subtracting them gives 0, even though every pixel is bright.',
  ],
  6: [
    'What if we swap the biggest and smallest numbers in one square?',
    ['The maximum changes', 'The maximum stays the same'],
    1,
    'We moved the biggest number to a different spot, but it’s still the biggest.',
  ],
  8: [
    'If we added a label for the cross, would we need another filter?',
    ['Yes, each new label needs a filter', 'No, we can reuse the maps'],
    1,
    'We’d need a third score for the cross. We could use the same three maps and learn a new set of weights for that score.',
  ],
  11: [
    'If the scores were equal, how would softmax split the 100%?',
    ['50% each', 'It depends on the size of the scores'],
    0,
    'Two scores of 10 give the same split as two scores of zero. What matters is the gap between them.',
  ],
} as const;
export const more = [
  'See the map',
  'Zoom in',
  'Compare the filters',
  'Find it on the map',
  'See what ReLU keeps',
  'Shrink the maps',
  'Design a filter',
  'Scan the whole letter',
  'Make a list',
  'Build a score',
  'Compare the scores',
  'Test the filters',
  'Train the CNN',
  'Compare both runs',
  'See the whole CNN',
];
export const playbookTitles = [
  'First look',
  'Meet the CNN',
  'Zoom in on a pixel',
  'Zoom in on one patch',
  'Build the feature map',
  'See what ReLU keeps',
  'Keep the biggest number',
  'Design a stroke filter',
  'Spot the shared strokes',
  'Turn the maps into a list',
  'Score both letters',
  'Compare the scores',
  'Switch filters on and off',
  'Train the CNN',
  'Replay both runs',
  'Put it all together',
];
