import type { Question } from '../../../components/prediction';
import type { Story } from '../../systems/types';
import { useState } from 'react';
import {
  Lab,
  Range,
  Choice,
  Playback,
  Result,
  lesson,
  fmt,
  vec,
} from '../../modern/ui';
import { Equation } from '../../../components/equation';
import { docs, queries, axes, words, token } from '../corpus';
import { QueryPicker } from '../ui';
import { pool, geometry, scan, type Pool } from './model';

function Pooling() {
  const [input, pick] = useState('Original'),
    [method, choose] = useState<Pool>('Mean');
  const text =
    input === 'Guide A'
      ? docs[0].text
      : queries[0].text + (input === 'Repeat bike' ? ' bike' : '');
  const { vector, items, weights } = pool(text, method);
  return (
    <Lab>
      <Choice
        label="Text to encode"
        options={['Original', 'Repeat bike', 'Guide A']}
        value={input}
        onChange={pick}
      />
      <div className="rv-words">
        <b>{text}</b>
        {input === 'Guide A' ? (
          <p className="sys-caption">
            Ignored by the dictionary ·{' '}
            {words(text)
              .filter((w) => !token(w).some(Boolean))
              .join(', ')}
          </p>
        ) : (
          <p className="sys-caption">
            Each recognised word gets a row. Follow the Bike column to the
            bottom.
          </p>
        )}
      </div>
      <Choice
        label="Pool the recognised words"
        options={['Mean', 'Max', '[CLS] toy']}
        value={method}
        onChange={choose}
      />
      <table className="rv-matrix">
        <thead>
          <tr>
            <th>Token</th>
            {axes.map((name) => (
              <th key={name}>{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map(({ word, value }, i) => (
            <tr key={i}>
              <th scope="row">
                {word}
                {method === '[CLS] toy' && (
                  <small>{fmt(weights[i] * 100)}%</small>
                )}
              </th>
              {value.map((v, j) => (
                <td key={j} data-value={v !== 0}>
                  {fmt(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th>Pooled</th>
            {vector.map((v, j) => (
              <td key={j}>{fmt(v)}</td>
            ))}
          </tr>
        </tfoot>
      </table>
      <Result>
        {method === 'Mean' ? (
          <>
            Add each column and divide by {items.length}. Bike = (
            {items.map((t) => t.value[1]).join(' + ')}) ÷ {items.length}
          </>
        ) : method === 'Max' ? (
          <>
            Read the largest value in each column. Bike = max(
            {items.map((t) => t.value[1]).join(', ')})
          </>
        ) : (
          <>
            This toy head favours bike words. Multiply each bike value by its
            row’s share and add.
          </>
        )}{' '}
        <strong>
          {method === '[CLS] toy' ? 'Bike ' : ''}≈ {fmt(vector[1])}
        </strong>
      </Result>
      {method === '[CLS] toy' && (
        <details className="sys-investigate">
          <summary>Where did the shares come from?</summary>
          <p>
            Double each Bike value to get the scores{' '}
            {vec(items.map((t) => 2 * t.value[1]))}. Softmax turns each score
            into a fraction of the total. For “{items[0].word}” we get
          </p>
          <Equation>
            {String.raw`\frac{e^{` +
              fmt(2 * items[0].value[1]) +
              '}}{' +
              items.map((t) => 'e^{' + fmt(2 * t.value[1]) + '}').join('+') +
              String.raw`}\approx ` +
              fmt(weights[0])}
          </Equation>
          <p>
            Use these same fractions in every column. A trained encoder can
            learn different scores from the surrounding words.
          </p>
        </details>
      )}
    </Lab>
  );
}

function Geometry() {
  const [id, pick] = useState('A'),
    [scale, resize] = useState(1);
  const q = queries[0],
    d = docs.find((row) => row.id === id)!;
  const g = geometry(q.vector, d.vector, scale);
  const qx = 22 + 230 * g.length,
    dx = 22 + 230 * g.along,
    dy = 173 - 230 * g.across;
  return (
    <Lab>
      <Choice
        label="Compare “night ferry bike” with"
        options={['A', 'B', 'L']}
        value={id}
        onChange={pick}
      />
      <p>
        <b>
          {id} · {d.zone}
        </b>{' '}
        {d.text}
      </p>
      <Range
        label="Multiply the passage vector by"
        min={0.25}
        max={2}
        step={0.25}
        value={scale}
        onChange={resize}
      />
      <svg
        className="rv-plane"
        viewBox="0 0 320 202"
        aria-label={
          'Query and passage. Cosine ' +
          fmt(g.cos) +
          ', Euclidean gap ' +
          fmt(g.gap)
        }
      >
        <path d="M22 173H305M22 173V12" fill="none" stroke="var(--line)" />
        <path d={'M22 173H' + qx} stroke="var(--teal)" strokeWidth="5" />
        <path
          d={'M22 173L' + dx + ' ' + dy}
          stroke="var(--accent)"
          strokeWidth="3"
        />
        <path
          d={'M' + qx + ' 173L' + dx + ' ' + dy}
          stroke="var(--ink)"
          strokeDasharray="4 4"
          strokeWidth="2"
        />
        <circle cx="22" cy="173" r="4" fill="var(--ink)" />
        <circle cx={qx} cy="173" r="7" fill="var(--teal)" />
        <rect x={dx - 4} y={dy - 4} width="8" height="8" fill="var(--accent)" />
        <text x={qx} y="196" textAnchor="middle">
          Query
        </text>
        <text x={dx + 10} y={dy + 3}>
          {id}
        </text>
      </svg>
      <p className="sys-caption">
        Query {vec(q.vector)}
        <br />
        {id} × {scale} → {vec(g.vector)}
      </p>
      <Result>
        <div className="rv-scores">
          {[
            ['Dot product', g.inner],
            ['Cosine', g.cos],
            ['Distance', g.gap],
          ].map(([name, v]) => (
            <div key={name}>
              {name}
              <strong>{fmt(Number(v))}</strong>
            </div>
          ))}
        </div>
        <p>
          The query gives ⅓ each to boat, bike and night, and zero to price. Its
          dot product with {id} is ({g.vector.slice(0, 3).map(fmt).join(' + ')})
          ÷ 3 ≈ {fmt(g.inner)}. Doubling the passage doubles this sum and the
          length we divide by for cosine. The direction stays the same.
        </p>
        {g.gap === 0 && <>The two tips coincide. The lookup ignores “no”.</>}
      </Result>
      <details className="sys-investigate">
        <summary>Work through the four coordinates</summary>
        <table className="sr-table">
          <thead>
            <tr>
              <th>Axis</th>
              <th>Query</th>
              <th>
                {id} × {scale}
              </th>
              <th>Product</th>
              <th>Gap²</th>
            </tr>
          </thead>
          <tbody>
            {q.vector.map((x, i) => (
              <tr key={i}>
                <th scope="row">{axes[i]}</th>
                <td>{fmt(x)}</td>
                <td>{fmt(g.vector[i])}</td>
                <td>{fmt(x * g.vector[i])}</td>
                <td>
                  {(x - g.vector[i]) ** 2 === 0
                    ? '0'
                    : ((x - g.vector[i]) ** 2).toFixed(4)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Sum the products to get the dot product. Divide by the lengths to
          compare directions.
        </p>
        <Equation>
          {String.raw`\frac{` +
            fmt(g.inner) +
            '}{' +
            fmt(g.length) +
            String.raw`\times ` +
            fmt(Math.hypot(...g.vector)) +
            String.raw`}\approx ` +
            fmt(g.cos)}
        </Equation>
        <p>
          For distance, square each coordinate difference, add and take a square
          root. We round only for display.
        </p>
        <Equation>
          {String.raw`\sqrt{` +
            (g.gap ** 2).toFixed(5) +
            String.raw`}\approx ` +
            fmt(g.gap)}
        </Equation>
      </details>
    </Lab>
  );
}

function Exact() {
  const [index, pick] = useState(0),
    [step, seek] = useState(0),
    [k, setK] = useState(2);
  const q = queries[index],
    { trials, best } = scan(q.vector, docs, step + 1, k);
  const latest = trials[step],
    passage = docs[step];
  return (
    <Lab>
      <QueryPicker index={index} onChange={pick} />
      <Range
        label="Keep the closest K"
        min={1}
        max={4}
        value={k}
        onChange={setK}
      />
      <div>
        <p className="sys-caption">
          Distance from the query · smaller is closer
        </p>
        <div className="rv-scan">
          {docs.map((d, i) => (
            <span
              key={d.id}
              data-kept={best.some((r) => r.id === d.id)}
              aria-current={step === i ? 'step' : undefined}
            >
              <b>{d.id}</b>
              {trials[i] ? trials[i].gap.toFixed(2) : '·'}
            </span>
          ))}
        </div>
      </div>
      <Playback
        frame={step}
        max={docs.length - 1}
        onChange={seek}
        delay={850}
      />
      <div>
        <p className="sys-caption">
          Closest so far · synthetic grades, higher is more useful
        </p>
        <ol className="rv-shortlist">
          {best.map((row) => (
            <li key={row.id}>
              <b>{row.id}</b>
              <span>
                {docs.find((d) => d.id === row.id)!.zone} ·{' '}
                {docs.find((d) => d.id === row.id)!.text}
              </span>
              <span>Grade {q.grades[row.id] ?? 0}</span>
            </li>
          ))}
        </ol>
      </div>
      <Result>
        Scored {trials.length} of {docs.length} · {latest.id} is{' '}
        {fmt(latest.gap)} away.{' '}
        <strong>
          {best.some((r) => r.id === latest.id) ? 'Keep' : 'Skip'} {latest.id}.
        </strong>
      </Result>
      <details className="sys-investigate">
        <summary>Inspect the current entry · {latest.id}</summary>
        <p>{passage.text}</p>
        <p>
          Compare the query {vec(q.vector)} with {passage.id}{' '}
          {vec(passage.vector)} in boat, bike, night and price order. Their
          differences are {vec(q.vector.map((v, i) => v - passage.vector[i]))}.
        </p>
        <p>
          Closest {k} by distance only. The editor gave this page grade{' '}
          {q.grades[latest.id] ?? 0} for this query. Changing K never alters a
          grade.
        </p>
      </details>
    </Lab>
  );
}

export const story: Story = {
  title: (
    <>
      Can my bike <em>come aboard?</em>
    </>
  ),
  setup:
    'You can leave from either terminal. You type “night ferry bike”. Which passage would you send to a friend who wants to take their bike across?',
  options: ['A · Taking bicycles', 'C · At the terminal'],
  responses: [
    'Yes. A even tells you to reserve a rack. Yet none of your three search words appears in it. How could a computer find A?',
    'C repeats all three words. But it tells you where to leave your bike. The boarding rule is in A, which uses entirely different words.',
  ],
  Visual: ({ choice }) => (
    <div className="guide-choice">
      {[docs[0], docs[2]].map((d, i) => (
        <div key={d.id} data-selected={choice === i}>
          <b>
            {d.id} · {d.zone}
          </b>
          <p>{d.text}</p>
          {choice !== null && (
            <small>
              {
                words(queries[0].text).filter((w) => words(d.text).includes(w))
                  .length
              }{' '}
              of 3 search words
            </small>
          )}
        </div>
      ))}
    </div>
  ),
};
export const transfer: Question = [
  'Two identical copies of “ferry” replace one “ferry” in a one-word query. Which pooled vector changes?',
  ['Mean only', 'Both', 'Neither'],
  2,
  'Both readings have the same value. Their mean and their maximum stay there. Repetition mattered earlier because “bike” took a bigger share away from other words.',
];
export default lesson(
  [
    {
      id: 'pooling',
      label: 'Pooling',
      title: (
        <>
          Can a <em>ferry</em> match a boat?
        </>
      ),
      intro:
        'Search “night ferry bike”. The guide says “Bicycles ride the evening boat.” How could a search engine recognise the match? We gave each word a short list of numbers, an embedding. “Ferry” and “boat” score 1 and 0.9 on our Boat axis. Pooling combines the rows into one vector for the whole text.',
      tryThis:
        'Repeat “bike” and watch its column. Does repetition matter under Max? Now compare the original query with Guide A under Mean.',
      Lab: Pooling,
      caption:
        'We invented the axes and values to make every calculation visible. Real encoders learn representations from data. The remaining lessons use Mean unless stated otherwise.',
      takeaway:
        'Mean pooling records how often features appear. Max remembers only the strongest value in each column. Now we need a way to compare two pooled vectors.',
      explain: 'What does a [CLS] token do?',
      deeper: (
        <>
          <p>
            A Transformer can prepend a special classification token called
            [CLS]. After attention has mixed context into each token, an encoder
            can use the final state at that position as the sentence vector. The
            usefulness of that state depends on training.
          </p>
          <p>
            The toy shows just one possible attention read. Double the bike
            coordinate of every recognised word, exponentiate and divide by the
            sum of those exponentials. Use the resulting shares to average all
            four coordinates. This omits self-attention to [CLS] itself,
            residual updates and learned projections. Real encoders can also
            pool contextual word states by taking their mean or maximum.
          </p>
        </>
      ),
    },
    {
      id: 'geometry',
      label: 'Similarity',
      title: (
        <>
          Which kind of <em>close?</em>
        </>
      ),
      intro:
        'Take the mean vectors for the query and a passage. Draw them as arrows from the same point. A dot product rewards alignment and length. Cosine compares directions. Euclidean distance measures the straight gap between the tips. A search engine has to pick which of these it cares about.',
      tryThis:
        'Double the length of A. Which similarity stays fixed? Switch to B and set the multiplier to 1. Read its first word. What did the vectors miss?',
      Lab: Geometry,
      caption:
        'These two arrows fit in one plane even though each has four coordinates. The dashed segment joins the tips. Higher similarity or lower distance means a closer match.',
      takeaway:
        'B has exactly the query vector because our dictionary drops “no”. The two rules apply to different terminals. A lets you board at North with a reservation. B rules out South. Where will the other passages land?',
      explain: 'How do the three calculations relate?',
      deeper: (
        <p>
          Write q for the query and d for the passage. The double bars give an
          arrow’s length. The squared distance connects both lengths to the dot
          product.
          <Equation>{String.raw`\|q-d\|^2=\|q\|^2+\|d\|^2-2q^\top d`}</Equation>
          After rescaling each nonzero vector to unit length, the dot product
          equals cosine. The squared distance becomes twice one minus the
          cosine, so all three rankings then agree. The guide keeps the original
          lengths.
        </p>
      ),
    },
    {
      id: 'exact',
      label: 'Exact search',
      title: (
        <>
          What if we check <em>every passage?</em>
        </>
      ),
      intro:
        'Our fictional guide has twelve entries, A through L. Measure the gap from the query to each vector and keep the K closest. This is exact nearest-neighbour search. We grade usefulness separately from 0 to 3. A earns 3 for explaining how to board. Since either terminal is an option, B earns 2 for ruling out South.',
      tryThis:
        'Step through A, B and C. Which passage loses its place when K is 2? Play to the end, then raise K to 3.',
      Lab: Exact,
      caption:
        'The outline marks the current passage. Green entries stay on the list. We rank unrounded distances, breaking ties by ID. Grades are synthetic.',
      takeaway:
        'C is about parking, yet it beats the boarding instructions in A. Checking every vector gives a reference ranking for this metric. To improve the representation itself, we can teach it which matches count.',
      explain: 'How much work does this require?',
      deeper: (
        <p>
          With N passages of dimension d, a flat scan compares Nd coordinates
          per query. This demonstration sorts a shortlist after each insertion.
          Larger implementations can select the best K with a heap or
          specialised parallel routines. Changing K changes the shortlist, but
          the scan still touches all N vectors. Later we’ll measure how many of
          these exact neighbours an approximate index finds.
        </p>
      ),
    },
  ],
  <p>
    Sentence-BERT explored pooling contextual token states into reusable
    sentence embeddings. Our lookup leaves word order and unknown terms behind.
    Faiss offers exhaustive flat search for inner product and squared Euclidean
    distance. Squaring a nonnegative distance preserves the ranking.
  </p>,
  [
    ['Devlin et al. · BERT', '1810.04805'],
    ['Reimers and Gurevych · Sentence-BERT', '1908.10084'],
    [
      'Faiss · Metrics and distances',
      'https://github.com/facebookresearch/faiss/wiki/MetricType-and-distances',
    ],
    [
      'Faiss · Indexes',
      'https://github.com/facebookresearch/faiss/wiki/Faiss-indexes',
    ],
  ],
);
