import type { Question } from '../../../components/prediction';
import type { Story } from '../../systems/types';
import { useState } from 'react';
import { inverted, lookup, scoreEntry } from '../ranking/model';
import { Choice, Lab, Range, Result, lesson, fmt } from '../../modern/ui';
import { docs, queries, type Document } from '../corpus';
import {
  doc,
  filtered,
  split,
  retrieve,
  context,
  bookingQuery,
  parents,
  expand,
} from './model';

function Filters() {
  const [zone, choose] = useState<Document['zone']>('North'),
    [depth, set] = useState(2);
  const r = filtered(queries[0], zone, 2, depth);
  return (
    <Lab>
      <Choice
        label="Terminal for “night ferry bike”"
        options={['North', 'South']}
        value={zone}
        onChange={choose}
      />
      <Range
        label="How many to keep when searching first"
        min={2}
        max={12}
        value={depth}
        onChange={set}
      />
      <div>
        <div className="sr-label">Search first · keep only {zone}</div>
        <div className="sr-flow">
          {r.shortlist.map((id) => (
            <span key={id} data-out={doc(id).zone !== zone}>
              {id} · {doc(id).zone[0]}
            </span>
          ))}
        </div>
      </div>
      <p className="sys-caption">
        Searching first scores all twelve entries. Filtering first leaves only
        the {r.pool.length} at {zone} to score.
      </p>
      <div className="sr-cols">
        {[r.after, r.before].map((ids, i) => (
          <div key={i}>
            <b>{i ? 'Filter first' : 'Search first'}</b>
            <p>{i ? r.pool.length : docs.length} distances</p>
            {[0, 1].map((j) => (
              <div key={j} className="sr-line">
                {ids[j] ? ids[j] + ' · ' + doc(ids[j]).title : 'Empty slot'}
              </div>
            ))}
          </div>
        ))}
      </div>
      <Result>
        {r.missed.length
          ? 'Missing from the first list · ' + r.missed.join(', ')
          : 'Same two results.'}{' '}
        <br />
        {r.before.map((id) => (
          <p key={id}>
            {id} · {doc(id).text}
          </p>
        ))}
      </Result>
    </Lab>
  );
}
function Chunks() {
  const [size, set] = useState(2),
    [overlap, move] = useState(0);
  const parts = split('A', size, overlap),
    first = retrieve(parts)[0],
    ix = inverted(parts),
    terms = lookup(bookingQuery, ix),
    s = context([first]);
  return (
    <Lab>
      <div className="ml-pair">
        <Range
          label="Sentences per chunk"
          min={2}
          max={6}
          value={size}
          onChange={(v) => {
            set(v);
            move((o) => Math.min(o, v - 1));
          }}
        />
        <Range
          label="Shared sentences"
          min={0}
          max={size - 1}
          value={overlap}
          onChange={move}
        />
      </div>
      <div>
        <b>A · North guide</b>
        <p className="sys-caption">
          Search “{bookingQuery}” · the winning chunk is shaded.
        </p>
        {parents.A.map((sentence, i) => (
          <div
            className="sr-sentence"
            key={i}
            data-mark={i >= first.start && i < first.end}
          >
            <b>{i + 1}</b>
            {sentence}
          </div>
        ))}
      </div>
      <div className="sr-window">
        {parts.map((part) => (
          <span
            key={part.id}
            data-top={first.id === part.id}
            style={{
              gridRow: parts.indexOf(part) + 1,
              gridColumn: part.start + 1 + ' / ' + (part.end + 1),
            }}
          >
            {part.start + 1}–{part.end}
          </span>
        ))}
      </div>
      <Result>
        First match · sentences {first.start + 1}–{first.end} · {s.length} words
        <br />
        {s.booking && s.permission
          ? 'Both parts of the rule fit.'
          : 'The top chunk misses ' +
            (!s.booking ? 'the reservation.' : 'the boarding rule.')}
        <br />
        {parts.length} indexed {parts.length === 1 ? 'chunk' : 'chunks'} ·{' '}
        {context(parts).length} words including repeats
      </Result>
      <details className="sys-investigate">
        <summary>Why did this chunk win?</summary>
        <p>
          Each row gives the BM25 points for that chunk. Overlap changes both
          the word counts and the number of chunks containing each term.
        </p>
        <table className="sr-table sr-chunk">
          <thead>
            <tr>
              <th>Span</th>
              {terms.map((t) => (
                <th key={t.term}>{t.term}</th>
              ))}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {parts.map((part) => {
              const r = scoreEntry(terms, part.id, ix);
              return (
                <tr key={part.id}>
                  <th scope="row">
                    {part.start + 1}–{part.end}
                  </th>
                  {r.parts.map((v) => (
                    <td key={v.term}>{fmt(v.score)}</td>
                  ))}
                  <td data-changed={part.id === first.id}>{fmt(r.score)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p>
          Ties go to the earlier chunk. A zero means no match for that word.
        </p>
      </details>
    </Lab>
  );
}
function Parents() {
  const [k, move] = useState(1),
    [mode, pick] = useState('Sentences');
  const { children, whole } = expand(k);
  const output = mode === 'Sentences' ? children : whole,
    s = context(output);
  return (
    <Lab>
      <Range
        label="Matching sentences to take"
        min={1}
        max={3}
        value={k}
        onChange={move}
      />
      <Choice
        label="Pass along"
        options={['Sentences', 'Full guides']}
        value={mode}
        onChange={pick}
      />
      <div className="sr-bridge">
        {children.map((c) => (
          <div key={c.id}>
            <b>{c.id}</b>
            <span>{c.text}</span>
            <b>→ {c.owner}</b>
          </div>
        ))}
      </div>
      <div>
        <b>Context passed to the reader</b>
        {output.map((c) => (
          <p className="sr-passage" key={c.id}>
            <b>{mode === 'Sentences' ? c.id : c.owner} · </b>
            {c.text}
          </p>
        ))}
      </div>
      <Result>
        {output.length} {output.length === 1 ? 'passage' : 'passages'} ·{' '}
        <strong>{s.length} words</strong> ·{' '}
        {s.permission && s.booking
          ? 'both rules included'
          : 'reservation missing'}
      </Result>
    </Lab>
  );
}
export const story: Story = {
  title: (
    <>
      Does the harbour guide <em>contradict itself?</em>
    </>
  ),
  setup:
    'One page says bikes can travel. Another says they can’t. You’re leaving from North. Before asking a model to combine the two, what would you check?',
  options: [
    'Which one repeats “night ferry bike”?',
    'Where does each rule apply?',
  ],
  responses: [
    'B matches the words exactly. It would send you home even though the North boat takes bikes.',
    'Right. Both rules can be true. The words in the passage don’t tell us the terminal, but a field attached to each page does.',
  ],
  Visual: ({ choice }) => (
    <div className="guide-choice">
      {docs.slice(0, 2).map((d) => (
        <div
          key={d.id}
          data-selected={
            choice !== null &&
            (choice === 0 ? d.id === 'B' : d.zone === 'North')
          }
        >
          <b>
            {d.id} ·{' '}
            {choice === null ? 'Boarding notice' : d.zone + ' terminal'}
          </b>
          <p>{d.text}</p>
        </div>
      ))}
    </div>
  ),
};
export const transfer: Question = [
  'One passage says bikes are allowed. The next says to reserve a rack. A short match retrieves the first sentence only. What could supply both facts without changing the search unit?',
  ['Return its parent section', 'Return the same sentence twice'],
  0,
  'If the parent contains both sentences, the generator can read the instruction too. Check the added length against your context budget.',
];
export default lesson(
  [
    {
      id: 'filters',
      label: 'Metadata filters',
      title: (
        <>
          Which ferry <em>are we taking?</em>
        </>
      ),
      intro:
        'Our traveller needs the North crossing. The closest vector belongs to B, a rule for the South terminal. Each guide entry carries its terminal as metadata, a field separate from its text. Should we check it before or after choosing the two nearest entries?',
      tryThis:
        'Keep North selected. Grow the global shortlist from two to three. There are still only two places in the final answer. Which rule finally appears? Now try South.',
      Lab: Filters,
      caption:
        'Exact Euclidean scan. N and S mark terminals. Crossed-out entries fail the filter. An eligible entry can still be unhelpful.',
      takeaway:
        'Filtering a short list can leave empty slots. Filtering first makes the best eligible matches available. Once we have the right guide, how much of it should we return?',
      explain: 'What changes with a graph index?',
      deeper: (
        <p>
          Here we can scan just the eligible vectors. A graph can need a path
          through ineligible neighbours to reach eligible ones. Some engines
          test eligibility during traversal while keeping other nodes available
          as bridges. A restrictive filter can therefore increase the work.
          Post-filtering here means filtering a single global shortlist. In a
          sharded system filtering can also happen per shard.
        </p>
      ),
    },
    {
      id: 'chunks',
      label: 'Chunk boundaries',
      title: (
        <>
          Can one cut <em>hide a rule?</em>
        </>
      ),
      intro:
        'Expand entry A into a longer guide. We need both the boarding rule and the reservation instruction. Split the guide into overlapping passages, or chunks. Now each chunk competes for a place in the results.',
      tryThis:
        'Follow the words “evening bicycles rack”. Start with two sentences per chunk. Add one shared sentence. Then try the whole guide with no overlap.',
      Lab: Chunks,
      caption:
        'Each bar spans one indexed chunk. Green marks the top BM25 match for “' +
        bookingQuery +
        '”. We rebuild term statistics for each split.',
      takeaway:
        'Overlap repairs this boundary but indexes some words twice. A large passage keeps the rules together and spends more space on unrelated details. Can we search small and read large?',
      explain: 'What happens to the embeddings?',
      deeper: (
        <p>
          This example uses words, so splitting changes document frequencies and
          lengths. With dense retrieval, encoding each chunk independently can
          lose context for phrases like “this service”. Late chunking runs a
          long-context encoder over the document first, then pools contextual
          token vectors within each span. It costs a longer encoder pass and
          still has a context limit. Our static vectors cannot reproduce that
          effect.
        </p>
      ),
    },
    {
      id: 'parents',
      label: 'Parent retrieval',
      title: (
        <>
          Find a sentence. <em>Read its parent.</em>
        </>
      ),
      intro:
        'Keep “evening bicycles rack” and add the North parking guide C. Index individual sentences as children. Each remembers the guide it came from, its parent. We can fetch that guide after the child wins.',
      tryThis:
        'Switch from sentences to full guides. Take two hits, then three. Why does the word count stay flat before it jumps?',
      Lab: Parents,
      caption:
        'BM25 over twelve sentences. A2 means sentence two in guide A. Duplicate parents count once. Words are a rough proxy for context length.',
      takeaway:
        'The first two matches share a parent. Expanding one recovers both rules. Expanding the third brings in a parking guide. We need a way to measure how much of the right evidence survived.',
      explain: 'Which costs belong to which step?',
      deeper: (
        <p>
          Changing the returned context here leaves the child index and its
          ranking unchanged. A parent lookup adds work after search. Larger
          passages can crowd out other sources under a fixed token budget.
          Production systems may use several chunk sizes, deduplicate parent IDs
          and check access permissions again before returning text.
        </p>
      ),
    },
  ],
  <p>
    Azure AI Search documents several filter placements. Weaviate’s ACORN
    strategy uses additional entry points to reach filtered neighbourhoods.
    Amazon Bedrock can retrieve small children and replace them with their
    parent chunks. Our diagrams isolate those decisions with exact scans or
    lexical search.
  </p>,
  [
    [
      'Microsoft · Vector query filters',
      'https://learn.microsoft.com/en-us/azure/search/vector-search-filters',
    ],
    [
      'Weaviate · Filtering and ACORN',
      'https://docs.weaviate.io/weaviate/concepts/filtering',
    ],
    [
      'Amazon Bedrock · Hierarchical chunking',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/kb-chunking.html',
    ],
    ['Günther et al. · Late chunking', '2409.04701'],
  ],
);
