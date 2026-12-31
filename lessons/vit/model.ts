// A tiny, hand-set encoder. Each input pixel already holds one colour reading.
// Slots are in reading order. Moving a balloon moves all four of its pixels.
export const slots = ['A', 'B', 'C', 'D'] as const;
export type Slot = (typeof slots)[number];
export const pixelWeight = 0.5;
export type Token = readonly [colour: number, height: number];
const classToken: Token = [1, 0];

export function picture(red: Slot, sunset = 0) {
  const image = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  const first = slots.indexOf(red);
  const second = 3 - first;
  function paint(slot: number, pixels: number[]) {
    pixels.forEach((v, i) => {
      const row = Math.floor(slot / 2) * 2 + Math.floor(i / 2);
      const column = (slot % 2) * 2 + (i % 2);
      image[row][column] = v;
    });
  }
  paint(first, [1, 1, 1, 0]);
  paint(second, [-1, -1, -1, 0]);
  // The sunset experiment always uses the opening frame, with C empty.
  if (sunset > 0 && red === 'A') {
    paint(
      2,
      [3, 4, 1, 2].map((level) => Number(sunset >= level)),
    );
  }
  return image;
}

export function patches(image: number[][]) {
  return slots.map((slot, i) => {
    const row = Math.floor(i / 2) * 2;
    const x = (i % 2) * 2;
    const pixels = image.slice(row, row + 2).flatMap((r) => r.slice(x, x + 2));
    const colour = pixels.reduce((sum, p) => sum + p * pixelWeight, 0);
    return { slot, pixels, colour };
  });
}

// Single-number queries, keys and values, so the attention scale is 1.
// Q and K take the first coordinate, V takes the second. The result goes
// back into the second coordinate through a residual addition.
export function attend(tokens: readonly Token[], receiver: number) {
  const [query, height] = tokens[receiver];
  const matches = tokens.map(([key]) => query * key);
  const amounts = matches.map(Math.exp);
  const total = amounts.reduce((a, b) => a + b, 0);
  const shares = amounts.map((a) => a / total);
  const contributions = tokens.map(([, value], i) => value * shares[i]);
  const update = contributions.reduce((a, b) => a + b, 0);
  const output: Token = [query, height + update];
  return {
    query,
    matches,
    amounts,
    total,
    shares,
    contributions,
    update,
    output,
  };
}

export function flight(red: Slot = 'A', positions = true, sunset = 0) {
  const pieces = patches(picture(red, sunset));
  const tokens = [
    classToken,
    ...pieces.map(
      ({ colour }, i): Token => [colour, positions ? (i < 2 ? 1 : -1) : 0],
    ),
  ];
  const rows = tokens.map((_, i) => attend(tokens, i));
  const score = rows[0].output[1];
  return {
    pieces,
    tokens,
    rows,
    redScore: score,
    blueScore: -score,
    guess: score > 0 ? 'Red higher' : score < 0 ? 'Blue higher' : 'Tie',
  };
}

export const imageSide = 224;
export const widths = [32, 16, 8] as const;
export function counts(width: (typeof widths)[number]) {
  const across = imageSide / width;
  const patches = across * across;
  const tokens = patches + 1;
  return { across, patches, tokens, pairs: tokens * tokens };
}
