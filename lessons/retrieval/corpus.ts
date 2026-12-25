// A fictional harbour guide. Only the body is indexed. Coordinates are invented
// for teaching. The zone, title and synthetic judgements never enter the encoder.
export type Document = {
  id: string;
  title: string;
  text: string;
  zone: 'North' | 'South';
  vector: number[];
};
export type Query = {
  text: string;
  vector: number[];
  grades: Record<string, number>;
};
export const axes = ['Boat', 'Bike', 'Night', 'Price'];
const dictionary: Record<string, number[]> = {
  ferry: [1, 0, 0, 0],
  boat: [0.9, 0, 0, 0],
  pier: [0.4, 0, 0, 0],
  bus: [-1, 0, 0, 0],
  coach: [-0.9, 0, 0, 0],
  bike: [0, 1, 0, 0],
  bikes: [0, 1, 0, 0],
  bicycles: [0, 0.9, 0, 0],
  rack: [0, 0.6, 0, 0],
  parking: [0, 0.4, 0, 0],
  night: [0, 0, 1, 0],
  evening: [0, 0, 0.8, 0],
  late: [0, 0, 0.7, 0],
  day: [0, 0, -1, 0],
  morning: [0, 0, -0.8, 0],
  fare: [0, 0, 0, 1],
  tickets: [0, 0, 0, 0.9],
  fee: [0, 0, 0, 0.7],
  free: [0, 0, 0, 0.4],
};
export function words(text: string): string[] {
  return text.toLowerCase().match(/[a-z]+/g) ?? [];
}
export function token(word: string): number[] {
  const key = word.toLowerCase();
  return Object.hasOwn(dictionary, key) ? [...dictionary[key]] : [0, 0, 0, 0];
}
export function embed(text: string): number[] {
  const rows = words(text)
    .map(token)
    .filter((row) => row.some(Boolean));
  return axes.map(
    (_, i) => rows.reduce((sum, row) => sum + row[i], 0) / (rows.length || 1),
  );
}
export function dot(a: number[], b: number[]) {
  return a.reduce((s, v, i) => s + v * b[i], 0);
}
export function distance(a: number[], b: number[]) {
  return Math.hypot(...a.map((v, i) => v - b[i]));
}
export function cosine(a: number[], b: number[]) {
  const d = Math.hypot(...a) * Math.hypot(...b);
  return d ? dot(a, b) / d : 0;
}
function entry(
  id: string,
  title: string,
  zone: Document['zone'],
  text: string,
): Document {
  return { id, title, text, zone, vector: embed(text) };
}
export const docs: Document[] = [
  entry(
    'A',
    'Taking bicycles',
    'North',
    'Bicycles ride the evening boat. Reserve a rack.',
  ),
  entry('B', 'Boarding rules', 'South', 'No bike on the night ferry.'),
  entry('C', 'At the terminal', 'North', 'Bike parking near the night ferry.'),
  entry('D', 'Crossing price', 'South', 'The ferry fare is five coins.'),
  entry('E', 'Single crossing', 'North', 'Boat tickets are three coins.'),
  entry('F', 'After dark', 'South', 'The night bus fare is two coins.'),
  entry('G', 'Late service', 'North', 'The evening coach stops at the pier.'),
  entry('H', 'Day crossing', 'North', 'Day ferry tickets include one bike.'),
  entry('I', 'First departure', 'South', 'The morning bus leaves at six.'),
  entry('J', 'At the station', 'South', 'Bike parking is free.'),
  entry('K', 'Timetable', 'North', 'The night bus runs hourly.'),
  entry(
    'L',
    'Extra sailings',
    'North',
    'The late ferry leaves the pier at ten.',
  ),
];
function ask(text: string, grades: Record<string, number>): Query {
  return { text, grades, vector: embed(text) };
}
// Intent: carriage of a bicycle after dark, crossing price, night bus service.
export const queries: Query[] = [
  ask('night ferry bike', { A: 3, B: 2 }),
  ask('ferry fare', { D: 3, E: 3, H: 1 }),
  ask('night bus', { F: 2, G: 2, K: 3 }),
];
export function exact(q: number[], pool: Document[] = docs): string[] {
  return pool
    .map((d) => ({ id: d.id, dist: distance(q, d.vector) }))
    .sort((a, b) => a.dist - b.dist || a.id.localeCompare(b.id))
    .map((d) => d.id);
}
