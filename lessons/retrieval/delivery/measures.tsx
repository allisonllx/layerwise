import type { Question } from '../../../components/prediction';
import type { Story } from '../../systems/types';
import { useState } from 'react';
import { Choice, Lab, Range, Result, lesson, fmt } from '../../modern/ui';
import { Equation } from '../../../components/equation';
import { queries } from '../corpus';
import { graphSearch } from '../indexes/model';
import {
  doc,
  lists,
  measure,
  ranked,
  mean,
  check,
  replies,
  intent,
} from './model';
function Recall() {
  const options = [...lists, 'Graph'] as const;
  const [mode, set] = useState<(typeof options)[number]>('Vectors'),
    [k, limit] = useState(2);
  const scores = queries.map((q) => {
    const ids =
      mode === 'Graph' ? graphSearch(q.vector, 3).ids : ranked(q, mode);
    return { ids: ids.slice(0, k), ...measure(ids, q.grades, k) };
  });
  return (
    <Lab>
      <Choice
        label="Retrieve with"
        options={options}
        value={mode}
        onChange={set}
      />
      <Range
        label="Results to inspect · K"
        min={1}
        max={3}
        value={k}
        onChange={limit}
      />
      <div>
        {scores.map((s, i) => (
          <div className="sr-score" key={i}>
            <strong>{queries[i].text}</strong>
            <div className="sr-flow">
              {s.ids.map((id, j) => (
                <span key={id} data-hit={s.labels[j] > 0}>
                  {id}
                  {s.labels[j] > 0 ? ' ✓' : ''}
                </span>
              ))}
            </div>
            <p>
              Recall {s.hits}/{s.relevant} · reciprocal rank{' '}
              {s.first ? '1/' + s.first : '0'}
            </p>
          </div>
        ))}
      </div>
      <Result>
        Mean recall@{k} · (
        {scores.map((r) => r.hits + '/' + r.relevant).join(' + ')}) ÷ 3 ≈{' '}
        <strong>{fmt(mean(scores.map((r) => r.recall)))}</strong>
        <br />
        MRR@{k} · (
        {scores.map((r) => (r.first ? '1/' + r.first : '0')).join(' + ')}) ÷ 3 ≈{' '}
        <strong>{fmt(mean(scores.map((r) => r.rr)))}</strong>
      </Result>
      <details className="sys-investigate">
        <summary>Inspect the synthetic judgements</summary>
        {queries.map((q, i) => (
          <div key={i} className="sr-passage">
            <b>{intent[i]}</b>
            {Object.entries(q.grades).map(([id, g]) => (
              <p key={id}>
                {id} · grade {g} · {doc(id).text}
              </p>
            ))}
          </div>
        ))}
        <p>Every other entry has grade zero.</p>
      </details>
    </Lab>
  );
}
function Gain() {
  const orders = ['B C A', 'C A B', 'B A C', 'A B C'] as const;
  const [order, choose] = useState<(typeof orders)[number]>(orders[2]),
    [k, set] = useState(3);
  const ids = order.split(' '),
    m = measure(ids, queries[0].grades, k);
  return (
    <Lab>
      <Choice
        label="Rank “night ferry bike”"
        options={orders}
        value={order}
        onChange={choose}
      />
      <Range label="Cutoff K" min={1} max={3} value={k} onChange={set} />
      <div>
        <p className="sys-caption">
          Ranks one to three keep 100%, about 63% and 50% of the points. At rank
          two we divide by log₂(3), the power you raise 2 to get 3. That’s about
          1.585, so each point keeps 1 ÷ 1.585 ≈ 0.631.
        </p>
        {ids.map((id, i) => (
          <div key={id} className="sr-passage" data-muted={i >= k}>
            <b>
              {i + 1} · {id} · grade {queries[0].grades[id] ?? 0}
            </b>
            <p>{doc(id).text}</p>
            {i < k ? (
              <div className="sr-gain">
                <span style={{ width: (100 * m.gains[i]) / 7 + '%' }} />
                {2 ** m.labels[i] - 1} ÷ log₂({i + 2}) ≈ {fmt(m.gains[i])}
              </div>
            ) : (
              <small>Beyond cutoff</small>
            )}
          </div>
        ))}
      </div>
      <p className="sys-caption">
        Ideal order through rank {k} · {['A', 'B', 'C'].slice(0, k).join(' → ')}
        <br />
        Best DCG ·{' '}
        {Array.from({ length: k }, (_, i) => fmt(m.ideal[i] ?? 0)).join(
          ' + ',
        )}{' '}
        ≈ {fmt(m.best)}
      </p>
      <Result>
        Recall {fmt(m.recall)} · reciprocal rank {fmt(m.rr)}
        <br />
        NDCG@{k} = {fmt(m.dcg)} ÷ {fmt(m.best)} = <strong>{fmt(m.ndcg)}</strong>
      </Result>
    </Lab>
  );
}
function Support() {
  const options = ['C', 'B + C', 'A + C'] as const;
  const [evidence, choose] = useState<(typeof options)[number]>('C'),
    [answer, set] = useState(replies[0].label);
  const ids = evidence.split(' + '),
    report = check(
      ids,
      replies.findIndex((r) => r.label === answer),
    );
  return (
    <Lab>
      <b>Can I take a bike on the North evening boat, and how?</b>
      <Choice
        label="Retrieved evidence"
        options={options}
        value={evidence}
        onChange={choose}
      />
      <div>
        {ids.map((id) => (
          <p className="sr-passage" key={id}>
            <b>
              {id} · {doc(id).zone}
            </b>{' '}
            {doc(id).text}
          </p>
        ))}
      </div>
      <Choice
        label="Proposed reply"
        options={replies.map((r) => r.label)}
        value={answer}
        onChange={set}
      />
      <div>
        {report.rows.map((row) => (
          <div className="sr-score" key={row.text}>
            {row.text}
            <p>
              <b>
                {row.supported
                  ? 'Supported by ' + row.supportedBy
                  : 'Unsupported'}
              </b>{' '}
              ·{' '}
              {row.required ? 'requested fact' : 'does not answer the question'}
            </p>
          </div>
        ))}
      </div>
      <Result>
        North rule retrieved · {report.found ? 'yes' : 'no'}
        <br />
        Claims supported · {report.supported}/{report.rows.length} · all true in
        the guide · {report.correct ? 'yes' : 'no'}
        <br />
        Requested facts stated · <strong>{report.covered}/2</strong>
      </Result>
    </Lab>
  );
}
export const story: Story = {
  title: (
    <>
      What counts as <em>a good result?</em>
    </>
  ),
  setup:
    'Your friend wants a crossing that takes bikes. The search engine can show only two results. Would you lead with a crossing they can use or with a restriction?',
  options: ['A first, then B', 'B first, then A'],
  responses: [
    'The useful rule comes first. Both lists contain the same two facts, though. A simple count of useful passages gives them equal credit.',
    'You warn your friend about South first. If their priority is finding a way across, the more useful rule comes second. How could we put a number on that cost?',
  ],
  Visual: ({ choice }) => (
    <div className="guide-choice">
      {(choice === 1 ? ['B', 'A'] : ['A', 'B']).map((id, i) => (
        <div key={id} data-selected={choice !== null && i === 0}>
          <b>
            {choice !== null ? i + 1 + ' · ' : ''}
            {id} · {doc(id).zone}
          </b>
          <p>{doc(id).text}</p>
        </div>
      ))}
    </div>
  ),
};
export const transfer: Question = [
  'Three passages are relevant. The first two results are a miss and then a hit. What are Recall@2 and reciprocal rank at 2?',
  ['½ and ⅓', '⅓ and ½'],
  1,
  'We recovered one of three relevant passages. The first one arrived in position two, so its reciprocal rank is one half.',
];
export default lesson(
  [
    {
      id: 'recall',
      label: 'Recall and MRR',
      title: (
        <>
          Did we find <em>what mattered?</em>
        </>
      ),
      intro:
        'Return to the twelve original entries and both terminals. Suppose an editor marked the useful passages for each query. K is the number of results the reader sees. If two passages matter and just one makes the cut, Recall@K is 1/2. For reciprocal rank divide one by the position of the first hit. Score zero if all K miss. Average that second number across queries for mean reciprocal rank (MRR).',
      tryThis:
        'Raise K to three. Compare Vectors with Graph. Why can the bus query earn zero? Then try Words. Can MRR be perfect while recall falls short?',
      Lab: Recall,
      caption:
        'A tick marks a positive synthetic grade. Misses score zero at the cutoff. Graph uses breadth three. Reranked scores the first five exact neighbours.',
      takeaway:
        'Matching the exact vector ranking measures the index. Finding the passages an editor wanted measures the retrieval system. Even the right set of passages can put the best one last.',
      explain: 'Which query counts the most?',
      deeper: (
        <p>
          We give each query equal weight. If one query finds one of two
          relevant entries and another finds all three, their mean recall is (½
          + 1)/2 = 0.75. Pooling the counts instead gives 4/5. We truncate
          reciprocal rank at K and use 1-based ranks. For a real evaluation,
          specify how to handle unjudged documents and queries with no known
          positives.
        </p>
      ),
    },
    {
      id: 'gain',
      label: 'NDCG',
      title: (
        <>
          Which answer should <em>come first?</em>
        </>
      ),
      intro:
        'A explains how to board at North. B rules out South. C only mentions parking. Give them grades 3, 2 and 0. For each grade, raise 2 to that power and subtract one. A earns 7 points, B earns 3 and C earns 0. Discounted cumulative gain (DCG) gives those points less weight at lower ranks. Divide by the best possible DCG to normalise it.',
      tryThis:
        'At K = 3, swap B A C for A B C. Which metric changes? Reduce K to one and try C first.',
      Lab: Gain,
      caption:
        'Synthetic grades for the original two-terminal question. Each green bar shows one contribution, scaled to the largest possible gain of seven.',
      takeaway:
        'Recall ignores the order of a fixed set. Reciprocal rank stops at the first hit. NDCG can reward a better ordering even when both of those scores stay fixed.',
      explain: 'How is the ideal ranking chosen?',
      deeper: (
        <p>
          At rank r, convert grade g into points. Divide by the base-two
          logarithm of the rank plus one. At rank 1 the divisor is 1. At rank 3
          it is 2, so A earns 3.5 points there instead of 7.
          <Equation>{String.raw`\mathrm{DCG}@K=\sum_{r=1}^K\frac{2^{g_r}-1}{\log_2(r+1)}`}</Equation>
          The ideal uses the same cutoff and the highest grades from the entire
          judged collection. Some evaluations use linear gains. State the
          convention before comparing scores.
        </p>
      ),
    },
    {
      id: 'support',
      label: 'RAG evaluation',
      title: (
        <>
          Does the evidence <em>back the answer?</em>
        </>
      ),
      intro:
        'Retrieval-augmented generation (RAG) supplies retrieved text to a generator. Now ask about North specifically. Only A contains both required facts, permission and the need to reserve a rack. Separate what the retriever found, whether the reply is true and whether its claims follow from the supplied text.',
      tryThis:
        'Give the boarding reply only C. Add A, then switch to Parking only. Can a reply be supported and still fail the traveller?',
      Lab: Support,
      caption:
        'Scripted replies and hand-labelled claim checks. A South restriction cannot justify a North claim. No language model or automatic judge is running.',
      takeaway:
        'Missing context calls for a retrieval fix. Ignoring a supplied rule calls for a closer look at the answer. Next, trace where an actual search pipeline loses that rule.',
      explain: 'How would you evaluate a larger system?',
      deeper: (
        <p>
          Build a held-out set of questions, acceptable evidence and required
          facts. Label claim support separately from answer correctness and
          completeness. Replay failures with verified evidence to isolate the
          reader. Check multiple sources, contradictory documents and cases
          where the safest response is to abstain. Automated judges need
          validation against people on the task.
        </p>
      ),
    },
  ],
  <p>
    Use labelled queries for retrieval metrics and inspect generated claims
    against their evidence. RAGChecker develops finer-grained tests for
    retrieval and generation. This small checklist illustrates the distinction
    without reproducing that evaluator.
  </p>,
  [
    [
      'IR measures · Recall, reciprocal rank and nDCG',
      'https://ir-measur.es/en/latest/measures.html',
    ],
    [
      'TensorFlow Ranking · NDCG',
      'https://www.tensorflow.org/ranking/api_docs/python/tfr/keras/metrics/NDCGMetric',
    ],
    ['Lewis et al. · Retrieval-augmented generation', '2005.11401'],
    ['Ru et al. · RAGChecker', '2408.08067'],
  ],
);
