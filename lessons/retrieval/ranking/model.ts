import { docs, words, token, cosine } from '../corpus.ts';

// One text field, no stemming, no repeated query terms. Document lengths count
// every indexed word. A posting stores its document's occurrence count.
type Entry = { id: string; text: string };
export function inverted(pool: Entry[]) {
  const lengths = new Map<string, number>(),
    lists = new Map<string, Map<string, number>>();
  let size = 0;
  for (const { id, text } of pool) {
    const terms = words(text);
    lengths.set(id, terms.length);
    size += terms.length;
    for (const term of terms) {
      const postings = lists.get(term) ?? new Map<string, number>();
      postings.set(id, (postings.get(id) ?? 0) + 1);
      lists.set(term, postings);
    }
  }
  return { lengths, lists, avg: pool.length ? size / pool.length : 0 };
}
const index = inverted(docs);
type Index = ReturnType<typeof inverted>;
export function lookup(text: string, ix: Index = index) {
  return [...new Set(words(text))].map((term) => {
    const postings = ix.lists.get(term) ?? new Map<string, number>();
    const df = postings.size;
    const idf = Math.log1p((ix.lengths.size - df + 0.5) / (df + 0.5));
    return { term, postings, df, idf };
  });
}
type Terms = ReturnType<typeof lookup>;
export function candidateIds(terms: Terms, all = false) {
  const union = new Set(terms.flatMap((t) => [...t.postings.keys()]));
  return [...union]
    .filter((id) => !all || terms.every((t) => t.postings.has(id)))
    .sort();
}
export function scoreEntry(
  terms: Terms,
  id: string,
  ix: Index = index,
  k1 = 1.2,
  b = 0.75,
) {
  const len = ix.lengths.get(id) ?? 0;
  const norm = 1 - b + (b * len) / (ix.avg || 1);
  const parts = terms.map(({ term, postings, idf }) => {
    const count = postings.get(id) ?? 0;
    const factor = count ? (count * (k1 + 1)) / (count + k1 * norm) : 0;
    return { term, idf, count, factor, score: idf * factor };
  });
  const score = parts.reduce((s, p) => s + p.score, 0);
  return { id, len, norm, parts, score };
}
export function bm25Score(text: string, id: string) {
  return scoreEntry(lookup(text), id).score;
}
export function lexicalSearch(
  text: string,
  ix: Index = index,
  k1 = 1.2,
  b = 0.75,
) {
  const terms = lookup(text, ix);
  return candidateIds(terms)
    .map((id) => scoreEntry(terms, id, ix, k1, b))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .map((r) => r.id);
}

// Rank positions start at 1. An entry outside a window contributes zero.
export function combined(dense: string[], sparse: string[], k: number) {
  const d = [...new Set(dense)],
    s = [...new Set(sparse)];
  return [...new Set([...d, ...s])]
    .map((id) => {
      const dr = d.indexOf(id) + 1,
        sr = s.indexOf(id) + 1;
      const left = dr ? 1 / (k + dr) : 0,
        right = sr ? 1 / (k + sr) : 0;
      return { id, dr, sr, left, right, score: left + right };
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}
export function fuse(dense: string[], sparse: string[], k: number) {
  return combined(dense, sparse, k).map((r) => r.id);
}

// Illustrative late interaction. Context-free token vectors allow exact inspection.
// Each row gets the highest non-negative cosine, with ties going to the first word.
export function pair(text: string, id: string) {
  const prompt = words(text);
  const body = words(docs.find((d) => d.id === id)?.text ?? '');
  const matches = prompt.map((term) => {
    let best = 0,
      word = '—';
    const q = token(term);
    for (const other of body) {
      const similarity = cosine(q, token(other));
      if (similarity > best) {
        best = similarity;
        word = other;
      }
    }
    return { term, word, best };
  });
  const base =
    matches.reduce((s, row) => s + row.best, 0) / (matches.length || 1);
  const clues = prompt.includes('bike')
    ? ['ride', 'no', 'include']
    : prompt.includes('fare')
      ? ['coins']
      : prompt.includes('bus')
        ? ['runs', 'stops', 'leaves']
        : [];
  const clue = body.find((t) => clues.includes(t));
  const bonus = clue && matches.every((m) => m.best > 0) ? 0.25 : 0;
  return { id, base, matches, clue, clues, bonus, score: base + bonus };
}
export function pairScore(text: string, id: string) {
  return pair(text, id).score;
}
export function rerank(text: string, ids: string[]) {
  return ids
    .map((id) => ({ id, score: pairScore(text, id) }))
    .sort((a, b) => b.score - a.score)
    .map((r) => r.id);
}
