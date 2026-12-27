import type { Question } from '../../../components/prediction';
import { useState } from 'react';
import { Lab, Choice, Range, Result, lesson, fmt, vec } from '../../modern/ui';
import { queries, docs, distance } from '../corpus';
import { bm25Score, pairScore } from '../ranking/model';
import { defaults, doc, compare, run, type Plan } from './model';

function Results({ name, ids }: { name: string; ids: string[] }) {
  return (
    <div className="sr-stage">
      <b>{name}</b>
      <div className="sr-flow">
        {ids.length
          ? ids.map((id) => <span key={id}>{id}</span>)
          : 'No matches'}
      </div>
    </div>
  );
}
function Settings({
  plan,
  onChange,
  compareMode = false,
}: {
  plan: Plan;
  onChange: (plan: Plan) => void;
  compareMode?: boolean;
}) {
  return (
    <>
      <Choice
        label="Candidate source"
        options={
          compareMode ? ['Dense', 'Hybrid'] : ['Dense', 'Words', 'Hybrid']
        }
        value={plan.mode}
        onChange={(mode) => onChange({ ...plan, mode })}
      />
      <Range
        label="Candidate limit"
        min={2}
        max={6}
        value={plan.window}
        onChange={(window) => onChange({ ...plan, window })}
      />
      <Choice
        label="Final order"
        options={['Keep ranks', 'Rerank pairs']}
        value={plan.rescore ? 'Rerank pairs' : 'Keep ranks'}
        onChange={(v) => onChange({ ...plan, rescore: v === 'Rerank pairs' })}
      />
    </>
  );
}
function Trace() {
  const [text, set] = useState(queries[0].text),
    [plan, change] = useState<Plan>({ ...defaults, window: 2 });
  const r = run(text, plan);
  const boarding = r.coverage?.find(({ id }) => id === 'A');
  return (
    <Lab>
      <label className="sr-query">
        Search the twelve entries
        <input
          type="search"
          maxLength={80}
          value={text}
          onChange={(e) => set(e.target.value)}
          placeholder="Try evening boat"
        />
      </label>
      <div className="sr-presets">
        {queries.map((q) => (
          <button
            key={q.text}
            onClick={() => set(q.text)}
            aria-pressed={text === q.text}
          >
            {q.text}
          </button>
        ))}
      </div>
      <Settings plan={plan} onChange={change} />
      <div>
        {plan.mode !== 'Words' && (
          <>
            <p>
              Vector {vec(r.vector)} · {r.checked} distances
            </p>
            {!r.checked && <p>No usable vector. Try Words or a guide term.</p>}
            <Results name="Nearest" ids={r.dense} />
          </>
        )}
        {plan.mode !== 'Dense' && (
          <>
            <p>{r.postings} posting entries</p>
            <Results name="BM25" ids={r.sparse} />
          </>
        )}
        {plan.mode === 'Hybrid' && <Results name="Fused" ids={r.candidates} />}
        <Results
          name={plan.rescore ? r.pairs + ' pairs' : 'Original'}
          ids={r.results}
        />
      </div>
      {boarding && (
        <p className="sys-caption" aria-live="polite">
          {!boarding.candidate
            ? 'A never reached the shortlist. A reranker can only reorder what it receives.'
            : boarding.position > 2
              ? 'A made the shortlist but the reader gets only two results. The last ordering step matters here.'
              : 'A is visible. Look for both facts in the passage below. Can you board at North, and what must you reserve?'}
        </p>
      )}
      {r.coverage && (
        <div className="sr-diag">
          <b>Follow the relevant entries</b>
          {r.coverage.map(({ id, grade, position, candidate }) => (
            <p key={id}>
              {id} · grade {grade} ·{' '}
              {candidate
                ? 'candidate ' +
                  candidate +
                  ' → rank ' +
                  position +
                  (position > 2 ? ' (outside top two)' : '')
                : 'missed before final ordering'}
            </p>
          ))}
        </div>
      )}
      <Result>
        {r.metrics ? (
          <>
            Recall@2 · <strong>{fmt(r.metrics.recall)}</strong> · NDCG@2 ·{' '}
            {fmt(r.metrics.ndcg)}
          </>
        ) : (
          <>Custom query · no relevance judgements</>
        )}
        {r.results.length ? (
          r.results.slice(0, 2).map((id) => (
            <p className="sr-passage" key={id}>
              <b>
                {id} · {doc(id).zone}
              </b>{' '}
              {doc(id).text}
            </p>
          ))
        ) : (
          <p>No evidence found.</p>
        )}
      </Result>
      <details className="sys-investigate">
        <summary>Inspect scores and guide entries</summary>
        <p>
          Vector distance ↓ · BM25 ↑ · pair score ↑. Shown for inspection even
          when a stage skipped the entry. The counters above exclude this
          diagnostic work.
        </p>
        {docs.map((d) => (
          <div className="sr-score" key={d.id}>
            <b>
              {d.id} · {d.zone}
            </b>{' '}
            {d.text}
            <p>
              {r.vector.some(Boolean) ? fmt(distance(r.vector, d.vector)) : '—'}{' '}
              · {fmt(bm25Score(text, d.id))} · {fmt(pairScore(text, d.id))}
            </p>
          </div>
        ))}
      </details>
    </Lab>
  );
}
function Compare() {
  const [plan, set] = useState<Plan>({ ...defaults, engine: 'HNSW' });
  const base = compare({ ...plan, engine: 'Scan' }),
    test = compare(plan);
  const items = [
    ['Vector overlap@2', base.agreement, test.agreement],
    ['Candidate recall', base.candidate, test.candidate],
    ['Final recall@2', base.recall, test.recall],
    ['MRR@2', base.mrr, test.mrr],
    ['NDCG@2', base.ndcg, test.ndcg],
    ['Doc distances', base.checked, test.checked],
    ['Centre distances', base.centroids, test.centroids],
    ['Posting entries', base.postings, test.postings],
    ['Pairs rescored', base.pairs, test.pairs],
  ] as const;
  return (
    <Lab>
      <Choice
        label="Compare with exact scan"
        options={['HNSW', 'IVF']}
        value={plan.engine}
        onChange={(engine) => set({ ...plan, engine })}
      />
      {plan.engine === 'HNSW' ? (
        <Range
          label="Graph breadth"
          min={1}
          max={12}
          value={plan.breadth}
          onChange={(breadth) => set({ ...plan, breadth })}
        />
      ) : (
        <Range
          label="Lists to probe"
          min={1}
          max={4}
          value={plan.probes}
          onChange={(probes) => set({ ...plan, probes })}
        />
      )}
      <Settings plan={plan} onChange={set} compareMode />
      <p className="sys-caption">
        Compare the first two vector hits with the exact two. Then let up to{' '}
        {plan.window} candidates compete for the final two places. Only the
        grades tell us how many useful pages made it through.
      </p>
      <table className="sr-table">
        <thead>
          <tr>
            <th>Mean per query</th>
            <th>Scan</th>
            <th>{plan.engine}</th>
          </tr>
        </thead>
        <tbody>
          {items.map(([label, b, t]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{fmt(b ?? 0)}</td>
              <td data-changed={b !== t}>{fmt(t ?? 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Result>
        {queries.map((q, i) => (
          <p key={q.text}>
            {q.text} · {base.rows[i].results.slice(0, 2).join(' ')} →{' '}
            <strong>
              {test.rows[i].results.slice(0, 2).join(' ') || 'none'}
            </strong>{' '}
            · {test.rows[i].metrics!.hits}/{test.rows[i].metrics!.relevant}{' '}
            useful pages
          </p>
        ))}
        <p>
          {plan.engine} final recall = (
          {test.rows
            .map((r) => r.metrics!.hits + '/' + r.metrics!.relevant)
            .join(' + ')}
          ) ÷ {test.rows.length} ≈ {fmt(test.recall)}.
        </p>
      </Result>
      <details className="sys-investigate">
        <summary>Inspect candidates before reranking</summary>
        {queries.map((q, i) => (
          <div className="sr-passage" key={q.text}>
            <b>{q.text}</b>
            <Results name="Scan" ids={base.rows[i].candidates} />
            <Results name={plan.engine} ids={test.rows[i].candidates} />
            <p>Relevant IDs · {Object.keys(q.grades).join(', ')}</p>
            <p>
              {plan.engine} recall before ordering{' '}
              {fmt(test.rows[i].available!)} → after the two-result cutoff{' '}
              {fmt(test.rows[i].metrics!.recall)}
            </p>
          </div>
        ))}
      </details>
    </Lab>
  );
}

export const transfer: Question = [
  'The index returns exactly the same neighbours as a full scan, yet no entry explains boarding at North. What should you inspect next?',
  ['Increase search breadth', 'Inspect the query representation and shortlist'],
  1,
  'You already matched the scan. Check how A scores, whether word or vector candidates include it and whether it survives the final ordering. Exact neighbour search and a useful answer are different goals.',
];
export default lesson(
  [
    {
      id: 'trace',
      label: 'Follow a query',
      title: (
        <>
          Where did the boarding rule <em>go?</em>
        </>
      ),
      intro:
        'Our traveller is comparing both terminals again. B helps by ruling out South, but only A says how to take a bike aboard at North. Follow “night ferry bike” through the guide. Where does A disappear before the reader sees the final two results?',
      tryThis:
        'Raise the limit from two to three. Turn reranking off and on. Now try Words alone, then search for “evening boat”.',
      Lab: Trace,
      caption:
        'Dense is the vector search from earlier. It scans for nearby vectors. Words uses BM25. Hybrid fuses both lists by rank with constant 60 and trims to the same limit. Rerank pairs checks token matches and adds the clue bonus. Only the three preset queries have synthetic grades.',
      takeaway:
        'A can reach the candidate list without reaching the reader. To diagnose a miss, inspect the first stage that loses it. Now replace the scan and check all three questions.',
      explain: 'What happens to custom text?',
      deeper: (
        <p>
          We lowercase English words and ignore punctuation. The four
          illustrative coordinates represent boat, bike, night and price.
          Unknown words still count in lexical matching. The dense branch skips
          a zero vector. The optional pair scorer uses the mean of each query
          word’s best nonnegative token similarity plus a text clue bonus. It
          never reads the relevance labels. This rule can miss negation and does
          not understand new questions.
        </p>
      ),
    },
    {
      id: 'compare',
      label: 'Compare strategies',
      title: (
        <>
          How much work <em>can we save?</em>
        </>
      ),
      intro:
        'Replay all three labelled searches. Both plans share the same candidate limit, optional word list and final scoring rule. Only the vector index changes. The first row measures agreement with exact neighbours. The next four use the editor’s grades.',
      tryThis:
        'At breadth three look at the bus results. Try four, then switch to IVF. Can you recover the scan’s final recall using fewer document distances?',
      Lab: Compare,
      caption:
        'Mean counts and scores over three queries. A short list is never padded. Arrows show scan results followed by the alternative. Counts are work proxies, not measured latency.',
      takeaway:
        'First compare neighbours, then candidate coverage, then the final order. They answer different questions. A search plan worth benchmarking preserves the evidence you need within the work you can afford.',
      explain: 'How do I read the counters?',
      deeper: (
        <>
          <p>
            Vector overlap@2 is the fraction of the two exact neighbours found
            in the first two dense results. Candidate recall counts all relevant
            items surviving the shortlist before reranking. At most two items
            reach the final metrics. HNSW can return fewer than the requested
            limit if its search breadth is smaller. IVF charges for four centre
            distances as well as vectors inside opened lists.
          </p>
          <p>
            Posting entries count matching word–document pairs. Rescoring counts
            query–passage pairs. Neither costs the same as a distance
            computation. The comparison excludes offline construction, graph
            maintenance, embedding, network transfer and diagnostic work. On a
            real service, measure tail latency and quality on held-out traffic.
          </p>
        </>
      ),
    },
  ],
  <p>
    Faiss exposes different search settings for graph and inverted-file indexes.
    Elasticsearch can combine ranked results with reciprocal rank fusion. This
    browser lab uses a fixed guide and transparent scoring functions, so every
    choice can be checked against the exact scan.
  </p>,
  [
    [
      'Faiss · Index types and storage',
      'https://github.com/facebookresearch/faiss/wiki/Faiss-indexes',
    ],
    [
      'Elastic · Reciprocal rank fusion',
      'https://www.elastic.co/docs/reference/elasticsearch/rest-apis/reciprocal-rank-fusion',
    ],
    ['BEIR · Evaluating retrieval across datasets', '2104.08663'],
  ],
);
