import { Equation } from '../../../components/equation';
import type { Question } from '../../../components/prediction';
import { useState } from 'react';
import { Choice, Range, Lab, Result, Bars, lesson, fmt } from '../../modern/ui';
import { docs, queries } from '../corpus';
import { EntryPicker, QueryPicker } from '../ui';
import { candidateIds, lookup, scoreEntry, inverted } from './model';

function Postings() {
  const [query, select] = useState(0),
    [rule, setRule] = useState('Any word'),
    [n, show] = useState(1);
  const terms = lookup(queries[query].text);
  const ids = candidateIds(terms, rule === 'Every word');
  const passage = docs[n - 1];
  return (
    <Lab>
      <QueryPicker index={query} onChange={select} />
      <Choice
        label="Keep passages matching"
        options={['Any word', 'Every word']}
        value={rule}
        onChange={setRule}
      />
      <div>
        <p className="sys-caption">
          Posting lists · each letter stands for one guide entry
        </p>
        <div className="sr-posts">
          {terms.map(({ term, postings, df }) => (
            <div key={term}>
              <b>
                {term} · {df}
              </b>
              <div>
                {[...postings].map(([id, count]) => (
                  <span
                    key={id}
                    data-picked={id === passage.id}
                    data-pass={ids.includes(id)}
                  >
                    {id}
                    {count > 1 ? ' × ' + count : ''}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <Result>
        Keep{' '}
        <strong>
          {ids.length} of {docs.length}
        </strong>{' '}
        · {ids.join(' · ') || 'No matches'}
      </Result>
      <EntryPicker index={n} onChange={show} />
      <div className="sr-body">
        <strong>
          {passage.id} · {passage.title}
        </strong>
        <p>
          {passage.text
            .split(/([a-z]+)/i)
            .map((part, i) =>
              terms.some((t) => t.term === part.toLowerCase()) ? (
                <mark key={i}>{part}</mark>
              ) : (
                part
              ),
            )}
        </p>
        <p className="sys-caption">
          {terms.filter((t) => t.postings.has(passage.id)).length} of{' '}
          {terms.length} words match ·{' '}
          {ids.includes(passage.id) ? 'kept' : 'excluded'}
        </p>
      </div>
    </Lab>
  );
}

function WordScore() {
  const [extra, add] = useState(0),
    [k1, setK] = useState(1.2),
    [b, setB] = useState(0.75);
  const changed = docs.map((doc) =>
    doc.id === 'C' ? { ...doc, text: doc.text + ' bike'.repeat(extra) } : doc,
  );
  const ix = inverted(changed);
  const terms = lookup(queries[0].text, ix);
  const current = scoreEntry(terms, 'C', ix, k1, b),
    other = scoreEntry(terms, 'B', ix, k1, b);
  const bike = current.parts.find((p) => p.term === 'bike')!;
  return (
    <Lab>
      <p className="sr-bm">
        <b>B</b> · {docs[1].text}
        <br />
        <b>C</b> · {docs[2].text} {extra > 0 && <mark>+ {extra} × bike</mark>}
      </p>
      <Range
        label="Extra copies of “bike” in C"
        min={0}
        max={8}
        value={extra}
        onChange={add}
      />
      <div className="ml-pair">
        <Range
          label="Frequency response k₁"
          min={0}
          max={2.4}
          step={0.2}
          value={k1}
          onChange={setK}
        />
        <Range
          label="Length correction b"
          min={0}
          max={1}
          step={0.25}
          value={b}
          onChange={setB}
        />
      </div>
      <div>
        <p className="sys-caption">
          C · {current.len} words · guide average {fmt(ix.avg)}
          <br />
          “Bike” occurs on four pages and “ferry” on five, so “bike” is a
          stronger clue. Multiply rarity by the count and length factor. We
          round after calculating the totals.
        </p>
        <table className="sr-table">
          <thead>
            <tr>
              <th>Word</th>
              <th>Count</th>
              <th>Rarity</th>
              <th>Factor</th>
              <th>Points</th>
            </tr>
          </thead>
          <tbody>
            {current.parts.map((p) => (
              <tr key={p.term}>
                <th>{p.term}</th>
                <td>{p.count}</td>
                <td>{fmt(p.idf)}</td>
                <td>{fmt(p.factor)}</td>
                <td>{fmt(p.score)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Bars
        names={['B · rule', 'C · parking']}
        values={[other.score, current.score]}
      />
      <Result>
        {Math.abs(other.score - current.score) < 1e-10
          ? 'A tie. The passages give different advice but earn the same score.'
          : (other.score > current.score ? 'B' : 'C') +
            ' takes the lead by ' +
            fmt(Math.abs(other.score - current.score)) +
            ' points.'}{' '}
        A scores {fmt(scoreEntry(terms, 'A', ix, k1, b).score)}.
      </Result>
      <details className="sys-investigate">
        <summary>Follow “bike” through the score for C</summary>
        <p>
          Four of twelve pages contain “bike”. Repeating it on C changes its
          count, but the posting list still has four pages.
        </p>
        <Equation>
          {String.raw`\ln\!\left(1+\frac{12-4+0.5}{4+0.5}\right)\approx ` +
            fmt(bike.idf)}
        </Equation>
        <p>
          Compare C’s {current.len} words with the average length {fmt(ix.avg)}.
          Length correction blends their ratio with 1. Set b to zero to ignore
          length.
        </p>
        <Equation>
          {'1-' +
            b +
            '+' +
            b +
            String.raw`\times\frac{` +
            current.len +
            '}{' +
            fmt(ix.avg) +
            String.raw`}\approx ` +
            fmt(current.norm)}
        </Equation>
        <p>
          Use that value to adjust the count of {bike.count}. The factor
          approaches {fmt(k1 + 1)} as count grows at fixed length.
        </p>
        <Equation>
          {String.raw`\frac{` +
            bike.count +
            '(' +
            k1 +
            '+1)}{' +
            bike.count +
            '+' +
            k1 +
            String.raw`\times ` +
            fmt(current.norm) +
            String.raw`}\approx ` +
            fmt(bike.factor)}
        </Equation>
        <p>
          Rarity × factor ≈ {fmt(bike.idf)} × {fmt(bike.factor)} ≈{' '}
          <b>{fmt(bike.score)} points</b>. Add all three rows to get C’s score.
        </p>
      </details>
    </Lab>
  );
}

export const transfer: Question = [
  'Suppose A gains the word “bike” but still says “evening boat”. Can a rule requiring all of “night ferry bike” now find it?',
  ['Yes', 'No'],
  1,
  'One posting list now contains A. Intersecting all three still excludes it because “night” and “ferry” are absent.',
];
export default lesson(
  [
    {
      id: 'postings',
      label: 'Inverted index',
      title: (
        <>
          Which pages say <em>“bike”?</em>
        </>
      ),
      intro:
        'You want to take a bike on the night ferry. A vector search can recognise similar wording, but sometimes you want the exact words. Read each page once and list its ID under each word it contains. This inverted index lets you start with the words and look up their pages.',
      tryThis:
        'Require every word. Read B and C. Do both answer your question? Now read A and check why neither rule finds it.',
      Lab: Postings,
      caption:
        'A row is a posting list. Counts show how many pages contain the word. The outlined letter marks the page you’re reading.',
      takeaway:
        'B and C contain every word, even though parking a bike is different from taking it aboard. A has useful advice in different words. How should we order the pages that do match?',
      explain: 'What gets stored for each term?',
      deeper: (
        <p>
          Lowercase each page and split it into runs of letters. Only the body
          is indexed. This sparse representation stores an ID and a count for
          each word present, with no entries for absent words. “Any word” takes
          the union of the lists. “Every word” takes their intersection. Neither
          requires a particular order. A phrase search could use word positions
          as well.
        </p>
      ),
    },
    {
      id: 'bm25',
      label: 'BM25',
      title: (
        <>
          How much is another <em>“bike” worth?</em>
        </>
      ),
      intro:
        'B and C start with six words each. For “night ferry bike”, BM25 gives each matching word points for rarity multiplied by a factor for repetition and page length. A rare word can narrow the search. Its tenth appearance on a page usually tells us less than its first.',
      tryThis:
        'Add “bike” to C once, then eight times. Watch what happens to “night”. Set b to zero to remove the length penalty. Then set k₁ to zero.',
      Lab: WordScore,
      caption:
        'The experiment rebuilds the twelve-page index after each edit. Lengths include every word. A repeated word leaves the number of pages containing it unchanged.',
      takeaway:
        'Repeated words can lift the parking page above the boarding rule. And no amount of tuning brings A into the list. To recover paraphrases, we’ll return to vectors and look for near neighbours without scanning every page.',
      explain: 'Reproduce a BM25 score',
      deeper: (
        <>
          <p>
            Let N count all pages and n count the pages containing the term. Its
            rarity, or inverse document frequency, reflects how much that term
            narrows the search.
          </p>
          <Equation>{String.raw`\mathrm{IDF}=\ln\left(1+\frac{N-n+0.5}{n+0.5}\right)`}</Equation>
          <p>
            Let f count appearances on this page and L be its length. Divide L
            by the average length, then interpolate between one and this ratio
            with b. Call the result c.
          </p>
          <Equation>{String.raw`c=1-b+b\frac{L}{\bar L}`}</Equation>
          <p>The repetition factor for a present term is</p>
          <Equation>{String.raw`\frac{f(k_1+1)}{f+k_1c}`}</Equation>
          <p>
            Missing terms contribute zero. Sum points once per distinct query
            word. At k₁ = 0 every present term gets a factor of one. With b = 0,
            length has no effect.
          </p>
        </>
      ),
    },
  ],
  <p>
    Lucene can store frequencies and positions in its postings. Its
    BM25Similarity uses this positive rarity formula and defaults to k₁ = 1.2
    and b = 0.75. Lucene 9.12.2 omits the common k₁ + 1 scale factor and encodes
    field lengths compactly. Absolute scores can differ from this example. Real
    search engines can analyse related word forms together.
  </p>,
  [
    [
      'Lucene · PostingsEnum',
      'https://lucene.apache.org/core/9_12_2/core/org/apache/lucene/index/PostingsEnum.html',
    ],
    [
      'Lucene · BM25Similarity',
      'https://lucene.apache.org/core/9_12_2/core/org/apache/lucene/search/similarities/BM25Similarity.html',
    ],
    [
      'Lucene · Implementation',
      'https://github.com/apache/lucene/blob/releases/lucene/9.12.2/lucene/core/src/java/org/apache/lucene/search/similarities/BM25Similarity.java',
    ],
    [
      'Elastic · Practical BM25',
      'https://www.elastic.co/blog/practical-bm25-part-2-the-bm25-algorithm-and-its-variables',
    ],
  ],
);
