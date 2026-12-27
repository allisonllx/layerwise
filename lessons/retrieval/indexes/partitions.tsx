import type { Question } from '../../../components/prediction';
import { useState } from 'react';
import {
  Choice,
  Lab,
  Playback,
  Range,
  Result,
  vec,
  fmt,
  lesson,
} from '../../modern/ui';
import { docs, queries, distance, exact } from '../corpus';
import { EntryPicker, QueryPicker } from '../ui';
import { ivfSearch, overlap, rounds, quantize } from './model';

function Members({ ids, moved = [] }: { ids: string[]; moved?: string[] }) {
  return (
    <div className="ann-members">
      {ids.map((id) => (
        <b
          key={id}
          data-moved={moved.includes(id)}
          title={docs.find((d) => d.id === id)?.title}
        >
          {id}
          {moved.includes(id) ? '↗' : ''}
        </b>
      ))}
    </div>
  );
}
function Clusters() {
  const [step, seek] = useState(0);
  const { labels, centers, error } = rounds[step];
  const g = docs.findIndex((d) => d.id === 'G');
  const group = labels[g];
  const members = docs.filter((_, j) => labels[j] === group);
  const nextCenter =
    rounds[Math.min(step + 1, rounds.length - 1)].centers[group];
  const changed = step
    ? docs
        .filter((_, i) => labels[i] !== rounds[step - 1].labels[i])
        .map((d) => d.id)
    : [];
  return (
    <Lab>
      <p>Centre coordinates · boat, bike, night, price</p>
      <div className="ann-lists">
        {centers.map((center, i) => (
          <div key={i}>
            <span>
              List {i + 1} · {vec(center)}
            </span>
            <Members
              ids={docs.filter((_, j) => labels[j] === i).map((d) => d.id)}
              moved={changed}
            />
          </div>
        ))}
      </div>
      <Playback frame={step} max={rounds.length - 1} onChange={seek} />
      <div className="ann-step">
        <b>Follow G · {docs[g].text}</b>
        <p>G’s distance to each centre</p>
        <div className="ann-days">
          {centers.map((c, i) => (
            <span key={i} data-hit={i === group}>
              List {i + 1}
              <br />
              {fmt(distance(c, docs[g].vector))}
            </span>
          ))}
        </div>
      </div>
      <Result>
        {!step
          ? 'Start at A, B, D and J.'
          : changed.length
            ? 'Moved to another list · ' + changed.join(', ')
            : 'Membership holds steady. The centres are now the means of their lists.'}
        <br />
        Sum of squared distances · <strong>{fmt(error)}</strong>
      </Result>
      <details className="sys-investigate">
        <summary>Update G’s centre · list {group + 1}</summary>
        <p>
          Find the average for each coordinate of{' '}
          {members.map((d) => d.id).join(', ')}. The Boat values come from these
          passages. Bus words have negative values on this axis.
        </p>
        <p>
          (
          {members
            .map((d) =>
              d.vector[0] < 0 ? '(' + fmt(d.vector[0]) + ')' : fmt(d.vector[0]),
            )
            .join(' + ')}
          ) ÷ {members.length} ≈ {fmt(nextCenter[0])}.
        </p>
        <p>
          {step === rounds.length - 1 ? 'Stable centre' : 'Next centre'} ·{' '}
          {vec(nextCenter)}. Reassign entries only after moving all four
          centres.
        </p>
      </details>
    </Lab>
  );
}
function Probes() {
  const [index, choose] = useState(0),
    [n, set] = useState(1);
  const q = queries[index].vector,
    result = ivfSearch(q, n),
    target = exact(q);
  return (
    <Lab>
      <QueryPicker index={index} onChange={choose} />
      <Range
        label="Lists to open · nprobe"
        min={1}
        max={result.centroids}
        value={n}
        onChange={set}
      />
      <p>Nearest centres to query {vec(q)}, in order</p>
      <div className="ann-lists">
        {result.lists.map((list, i) => (
          <div key={list.i} data-open={i < n}>
            <span>
              List {list.i + 1} · {fmt(list.dist)} · {i < n ? 'open' : 'skip'}
            </span>
            <Members ids={list.ids} />
          </div>
        ))}
      </div>
      <Result>
        {result.centroids} centres + {result.checked} entries ={' '}
        {result.centroids + result.checked} distances
        <br />
        Returned {result.ids.slice(0, 3).join(' ')} · exact{' '}
        {target.slice(0, 3).join(' ')}
        <br />
        <strong>Top-three overlap · {overlap(result.ids, target)} / 3</strong>
        <br />
        {target
          .slice(0, 3)
          .filter((id) => !result.ids.includes(id))
          .map((id) => {
            const list = result.lists.find((l) => l.ids.includes(id))!;
            return (
              <span key={id}>
                {id} is in skipped list {list.i + 1}.{' '}
              </span>
            );
          })}
      </Result>
    </Lab>
  );
}
function Compression() {
  const [index, choose] = useState(1),
    [size, pick] = useState('2'),
    [item, set] = useState(4);
  const q = queries[index].vector,
    target = exact(q);
  const pq = quantize(q, Number(size)),
    row = pq.rows[item - 1];
  return (
    <Lab>
      <QueryPicker index={index} onChange={choose} />
      <Choice
        label="Centres per half"
        options={['2', '4']}
        value={size}
        onChange={pick}
      />
      <EntryPicker index={item} onChange={set} />
      <div>
        <p>
          {row.id} · {vec(row.vector)}
        </p>
        <div className="ann-halves">
          {pq.books.map((book, j) => (
            <div key={j}>
              <b>{j ? 'Night, price' : 'Boat, bike'}</b>
              {book.centers.map((v, k) => (
                <div key={k} data-chosen={k === row.code[j]}>
                  {k} · {vec(v)}
                </div>
              ))}
            </div>
          ))}
        </div>
        <p>
          Code {vec(row.code)} → {vec(row.reconstruction)}
          <br />
          Reconstruction error · {fmt(row.error)}
        </p>
      </div>
      <p>
        Squared distance from the query to {row.id}
        <br />
        {fmt(row.terms[0])} + {fmt(row.terms[1])} ≈ <b>{fmt(row.d2)}</b> · exact{' '}
        {fmt(distance(row.vector, q) ** 2)}
      </p>
      <Result>
        Returned {pq.ids.slice(0, 3).join(' ')} · exact{' '}
        {target.slice(0, 3).join(' ')}
        <br />
        <strong>Top-three overlap · {overlap(pq.ids, target)} / 3</strong>
        <br />
        {pq.payload} bytes of codes + {pq.codebooks} bytes of centres vs{' '}
        {pq.raw} original bytes
      </Result>
      <details className="sys-investigate">
        <summary>Trace the two lookups</summary>
        <p>
          Each code is a row number starting at zero. Keep the original query{' '}
          {vec(q)}. Read the squared gap for each chosen row.
        </p>
        {pq.books.map((book, j) => {
          const c = book.centers[row.code[j]],
            u = q.slice(2 * j, 2 * j + 2);
          return (
            <p key={j} className="ann-decision">
              <b>
                {j ? 'Night and price' : 'Boat and bike'} · row {row.code[j]}
              </b>
              {vec(u)} minus {vec(c)} gives {vec(u.map((v, i) => v - c[i]))}.
              Square and add to get {fmt(row.terms[j])}.
            </p>
          );
        })}
        <p>
          The codes need {pq.bits} bits per entry. We reserve one byte each. The
          centres cost 2 tables × {size} rows × 2 numbers × 4 bytes.
        </p>
      </details>
    </Lab>
  );
}

export const transfer: Question = [
  'Two documents get identical compression codes. Can a distance calculated only from the codes tell them apart if we open every list?',
  ['Yes', 'No'],
  1,
  'Opening every list fixes a search omission. The same codes still reconstruct the same numbers. To break that tie by distance we’d need finer codes or the original vectors.',
];
export default lesson(
  [
    {
      id: 'clusters',
      label: 'Clustering',
      title: (
        <>
          Can we put similar entries <em>on one shelf?</em>
        </>
      ),
      intro:
        'Following links is one way to avoid a full scan. Here’s another. Put each harbour entry on a list with similar entries and represent the list by a single vector, its centre. To build four lists, k-means starts with four provisional centres and assigns each vector to the closest one. For each list, average the boat numbers, then the bike numbers, and so on. Those four averages become its new centre. Which entries now have a closer home?',
      tryThis:
        'Look at G, the evening coach. Which centre is closest? Step once and check again. Step a second time. Do any entries still need to move?',
      Lab: Clusters,
      caption:
        'Each arrow marks a new arrival from another list. A step updates the centres, then assigns entries again. The initial centres are hand-picked.',
      takeaway:
        'The centres settle when their lists stop changing. Now a query can compare itself with just four centres before deciding which entries deserve a closer look.',
      explain: 'What does k-means minimise?',
      deeper: (
        <p>
          For every document add the squared Euclidean distance to its assigned
          centre. Choosing the closest centre minimises that sum with centres
          fixed. Taking a coordinate-wise mean minimises it with assignments
          fixed. Repeating these operations cannot increase the sum, but
          different starting points can lead to different solutions. We retain
          the previous centre for an empty list.
        </p>
      ),
    },
    {
      id: 'probes',
      label: 'List probes',
      title: (
        <>
          Which lists can we <em>skip?</em>
        </>
      ),
      intro:
        'Store the four lists as an inverted file (IVF). A sparse index maps a word to entries. Here a centre points to entries. Open the closest list first, then score every vector inside it. The next closest centre may still hide a better match.',
      tryThis:
        'Try “night ferry bike”. One list contains just two entries. Open a second, then all four. When does the work exceed a full scan?',
      Lab: Probes,
      caption:
        'We request three neighbours. Empty slots count as misses. The exact scan scores all twelve entries and runs separately for comparison.',
      takeaway:
        'Probing every list recovers the exact order, but also pays for centre comparisons. Even if a shortlist is small, the index still stores every full vector. Can we shrink those too?',
      explain: 'Why does the closest centre miss a neighbour?',
      deeper: (
        <p>
          The distance to a mean says little about the closest point in that
          list. In this example C is near the query, yet its list also contains
          the very different J. The query chooses B’s list first. Production IVF
          indexes train many centres from a sample. Both the distribution of
          list sizes and the number of probed lists affect cost.
        </p>
      ),
    },
    {
      id: 'compression',
      label: 'Product quantisation',
      title: (
        <>
          How small can a <em>vector get?</em>
        </>
      ),
      intro:
        'Take the first two numbers (boat, bike) and the last two (night, price). Cluster these halves separately. For each entry keep just the ID of its nearest centre in each half. These short codes refer to two shared tables, or codebooks. This is product quantisation (PQ). Search all entries again to isolate the cost of rounding.',
      tryThis:
        'For “ferry fare”, inspect D and then A. They get the same code with two centres. Increase the codebook size. Which neighbours return?',
      Lab: Compression,
      caption:
        'Highlighted rows reconstruct the selected vector. Error is its Euclidean displacement. Rankings use unrounded squared distances, with ties broken by ID.',
      takeaway:
        'More centres can distinguish close rivals but cost space. The model can also put the wrong text close to a query even with perfect distances. Next we’ll combine different signals to rank the candidates.',
      explain: 'How does a code become a distance?',
      deeper: (
        <>
          <p>
            Keep the query uncompressed. For each half precompute its squared
            distance to every centre in that half’s table. Each code selects two
            values to add. The sum equals the squared distance to the
            reconstructed vector because the halves use disjoint coordinates. A
            square root would preserve the order.
          </p>
          <p>
            Two centres need one bit per half, four need two. We allow a whole
            byte per entry in either case. Each table stores two float32
            coordinates per centre. The original vectors cost 12 × 4 × 4 = 192
            bytes. These storage estimates exclude document IDs, metadata, index
            structures and working memory. Our tiny codebooks are trained on the
            entries themselves.
          </p>
        </>
      ),
    },
  ],
  <p>
    Faiss IVF-Flat scans full vectors in the selected lists. Its IVF-PQ variant
    can instead encode the difference between a vector and its coarse centre.
    This exercise separates list selection from standalone PQ so you can tell
    which approximation caused a miss.
  </p>,
  [
    [
      'Faiss · Clustering',
      'https://faiss.ai/cpp_api/struct/structfaiss_1_1Clustering.html',
    ],
    [
      'Faiss · IVF, PQ and IVF-PQ',
      'https://github.com/facebookresearch/faiss/wiki/Faiss-indexes',
    ],
    [
      'Faiss · Product quantizer and distance tables',
      'https://faiss.ai/cpp_api/struct/structfaiss_1_1ProductQuantizer.html',
    ],
  ],
);
