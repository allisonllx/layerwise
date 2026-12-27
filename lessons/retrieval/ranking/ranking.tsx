import { Equation } from '../../../components/equation';
import type { Question } from '../../../components/prediction';
import { useState } from 'react';
import { Choice, Lab, Range, Result, lesson, fmt } from '../../modern/ui';
import { docs, queries, exact } from '../corpus';
import { QueryPicker } from '../ui';
import { combined, lexicalSearch, pair } from './model';
function shortlist(query: number, depth: number, k: number) {
  const q = queries[query];
  const dense = exact(q.vector).slice(0, depth),
    sparse = lexicalSearch(q.text).slice(0, depth);
  return { dense, sparse, items: combined(dense, sparse, k) };
}
function Fusion() {
  const [query, select] = useState(0),
    [depth, read] = useState(3),
    [k, setK] = useState('60');
  const { dense, sparse, items } = shortlist(query, depth, Number(k));
  const max = items[0].score;
  const [page, setPage] = useState('A');
  const lead = items.find((row) => row.id === page) ?? items[0];
  return (
    <Lab>
      <QueryPicker index={query} onChange={select} />
      <Range
        label="Candidates per list"
        min={1}
        max={5}
        value={depth}
        onChange={read}
      />
      <Choice
        label="Rank constant k"
        options={['1', '10', '60']}
        value={k}
        onChange={setK}
      />
      <div className="sr-lists">
        {[dense, sparse].map((list, i) => (
          <div key={i}>
            <b>{i ? 'Words' : 'Vectors'}</b>
            {list.map((id) => (
              <span key={id}>{id}</span>
            ))}
          </div>
        ))}
      </div>
      <table className="sr-table">
        <thead>
          <tr>
            <th>Page</th>
            <th>Vector</th>
            <th>Word</th>
            <th>Votes</th>
            <th>Sum</th>
          </tr>
        </thead>
        <tbody>
          {items.map((x) => (
            <tr key={x.id} data-inspect={lead.id === x.id}>
              <th>{x.id}</th>
              <td>{x.dr || '–'}</td>
              <td>{x.sr || '–'}</td>
              <td
                aria-label={`Vector vote ${x.left.toFixed(4)}, word vote ${x.right.toFixed(4)}`}
              >
                <div className="sr-votes">
                  <i style={{ width: (100 * x.left) / max + '%' }} />
                  <i style={{ width: (100 * x.right) / max + '%' }} />
                </div>
              </td>
              <td>{x.score.toFixed(4)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <label className="sr-picker">
        Inspect a vote
        <select value={lead.id} onChange={(e) => setPage(e.target.value)}>
          {items.map((r, i) => (
            <option key={r.id} value={r.id}>
              {r.id} · rank {i + 1}
            </option>
          ))}
        </select>
      </label>
      <Result>
        <strong>{lead.id}</strong> ·{' '}
        {lead.dr ? 'vector rank ' + lead.dr : 'absent from vectors'} ·{' '}
        {lead.sr ? 'word rank ' + lead.sr : 'absent from words'}
        <Equation>
          {[lead.dr, lead.sr]
            .map((rank) =>
              rank ? String.raw`\frac{1}{` + k + '+' + rank + '}' : '0',
            )
            .join('+') +
            String.raw`\approx ` +
            lead.score.toFixed(4)}
        </Equation>
        {docs.find((d) => d.id === lead.id)?.text}
      </Result>
    </Lab>
  );
}
function Rerank() {
  const [query, select] = useState(0),
    [n, setBudget] = useState(3),
    [mode, change] = useState('Tokens only');
  const q = queries[query];
  const { items } = shortlist(query, 5, 60);
  const rows = items
    .slice(0, n)
    .map((r, i) => ({ ...pair(q.text, r.id), rank: i + 1 }));
  const joint = mode === 'Add clue';
  const ordered = rows
    .map((x) => ({ ...x, value: joint ? x.score : x.base }))
    .sort((a, b) => b.value - a.value);
  const [index, inspect] = useState(2);
  const selected = rows[Math.min(index, rows.length - 1)];
  const passage = docs.find((d) => d.id === selected.id)!;
  return (
    <Lab>
      <QueryPicker
        index={query}
        onChange={(i) => {
          select(i);
          inspect(0);
        }}
      />
      <Range
        label="Pairs to score"
        min={1}
        max={items.length}
        value={n}
        onChange={(value) => {
          setBudget(value);
          inspect(value - 1);
        }}
      />
      <Choice
        label="Reranking rule"
        options={['Tokens only', 'Add clue']}
        value={mode}
        onChange={change}
      />
      <div className="sr-order">
        <p>Input · {rows.map((x) => x.id).join(' → ')}</p>
        <p>
          Output · <b>{ordered.map((x) => x.id).join(' → ')}</b>
        </p>
      </div>
      <div className="sr-body">
        <label className="sr-picker">
          Inspect pair
          <select
            value={selected.id}
            onChange={(e) =>
              inspect(rows.findIndex((x) => x.id === e.target.value))
            }
          >
            {ordered.map((x) => (
              <option key={x.id} value={x.id}>
                {x.id} · {fmt(x.value)} {x.value === 1 ? 'point' : 'points'}
              </option>
            ))}
          </select>
        </label>
        <p>{passage.text}</p>
        <div className="sr-match">
          {selected.matches.map((m) => (
            <span key={m.term}>
              {m.term}
              <br />↓<br />
              <b>{m.word}</b>
              <br />
              {fmt(m.best)}
            </span>
          ))}
        </div>
        <p className="sys-caption">
          Clues for this query · {selected.clues.join(', ')}
          <br />
          {selected.clue
            ? 'Found “' + selected.clue + '”.'
            : 'No clue found.'}{' '}
          {joint
            ? 'Award 0.25 for a clue plus a positive match for every query word.'
            : 'Bonus off.'}
        </p>
      </div>
      <Result>
        {selected.id} · mean {fmt(selected.base)} + bonus{' '}
        {joint ? selected.bonus : 0} ={' '}
        <strong>{fmt(joint ? selected.score : selected.base)}</strong>
        <br />
        Rank {selected.rank} →{' '}
        {ordered.findIndex((x) => x.id === selected.id) + 1} · {rows.length} of{' '}
        {docs.length} passages scored
      </Result>
    </Lab>
  );
}

export const transfer: Question = [
  'A is sixth in both lists. We keep five per list and have time to rerank ten. Can the reranker rescue A?',
  ['Yes, ten is enough', 'No, it never sees A'],
  1,
  'Only the union of the two shortlists reaches the reranker. Increasing that last budget cannot recover what the first step threw away.',
];
export default lesson(
  [
    {
      id: 'fusion',
      label: 'Rank fusion',
      title: (
        <>
          Can two lists <em>agree?</em>
        </>
      ),
      intro:
        'Our traveller still wants to bring a bike on the night ferry. Exact vector search finds A, the bicycle rule, while word search misses it. Their scores use different units. Reciprocal rank fusion (RRF) gives a page one vote per list. Add the constant k to the page’s rank, then divide one by that sum. An absent page gets no vote. A larger constant k makes high and low ranks count more equally.',
      tryThis:
        'Grow both lists from three to five. Inspect A, then J. Why does a parking notice overtake the boarding rule? Lower k to see how much more the top positions count.',
      Lab: Fusion,
      caption:
        'Positions start at 1. Green shows the vector vote and gold the BM25 vote. Pages with equal totals sort by ID. The guide has its original wording again.',
      takeaway:
        'With five candidates, J receives a fifth-place vector vote and a fourth-place word vote. A has only its third-place vector vote. Agreement can favour the wrong answer. Can a second reader spot the difference?',
      explain: 'What does the rank constant change?',
      deeper: (
        <p>
          At k = 60, rank 1 earns 1/61 and rank 5 earns 1/65. Their ratio is
          about 1.07. At k = 1, the same ratio is 3. This collection can keep
          the same order while the gaps change. The constant controls how
          sharply credit falls. The candidate window separately decides which
          documents get votes at all.
        </p>
      ),
    },
    {
      id: 'reranking',
      label: 'Reranking',
      title: (
        <>
          Which result <em>answers the question?</em>
        </>
      ),
      intro:
        'A bi-encoder represents each page independently of the query. A cross-encoder reads a query and a candidate together, so it can weigh “bike parking” differently from “no bike on the ferry”. That joint pass costs work for every candidate. Here “Tokens only” compares word vectors, so different words can still match. “Add clue” gives 0.25 extra points if every query word finds a positive match and the passage contains a clue such as “ride”.',
      tryThis:
        'Start with three pairs. Add the clue rule. Can it recover A? Increase the budget to four and inspect A’s word matches.',
      Lab: Rerank,
      caption:
        'RRF inputs use five per list and k = 60. We use hand-built token vectors and a text rule. No cross-encoder runs here. Ties keep the input order.',
      takeaway:
        'A reranker can rescue A only if it gets to read A. Reading more pages costs more pair evaluations. Now suppose our traveller has already booked the North crossing. How do we keep the South rule out of the results?',
      explain: 'What does the second reading compute?',
      deeper: (
        <>
          <p>
            For each query word, take the highest cosine against any page word,
            floored at zero. Average those best matches. This illustrates late
            interaction. ColBERT uses contextual token representations and sums
            its maxima. A single pooled vector loses those word-level
            comparisons.
          </p>
          <p>
            “Add clue” awards 0.25 if all best matches are positive and the page
            contains a clue for the query. For the bike query, “ride”, “no” or
            “include” can signal a carriage rule. This brittle heuristic can
            reward an unrelated “no”. It never sees the relevance grades. A real
            cross-encoder learns a score using joint attention.
          </p>
        </>
      ),
    },
  ],
  <p>
    Elasticsearch can fuse results from lexical and vector retrievers with RRF.
    In a retrieve-and-rerank pipeline, a BERT cross-encoder can then score each
    shortlisted pair. Encoded pages can be reused in a bi-encoder search. Joint
    scores depend on the specific query. Pair counts here omit token lengths,
    batching and hardware.
  </p>,
  [
    [
      'Cormack et al. · Reciprocal rank fusion',
      'https://cormack.uwaterloo.ca/cormacksigir09-rrf.pdf',
    ],
    [
      'Elastic · RRF search',
      'https://www.elastic.co/docs/reference/elasticsearch/rest-apis/reciprocal-rank-fusion',
    ],
    [
      'Sentence Transformers · Retrieve and re-rank',
      'https://www.sbert.net/examples/sentence_transformer/applications/retrieve_rerank/README.html',
    ],
    ['Nogueira and Cho · Passage re-ranking with BERT', '1901.04085'],
    ['Khattab and Zaharia · ColBERT', '2004.12832'],
  ],
);
