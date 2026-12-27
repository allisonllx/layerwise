/* eslint-disable nextjs/no-html-link-for-pages */
import { Equation } from '../../../components/equation';
import type { Question } from '../../../components/prediction';
import { useState } from 'react';
import {
  Lab,
  Range,
  Choice,
  Playback,
  Result,
  Bars,
  lesson,
  fmt,
  vec,
} from '../../modern/ui';
import { docs, queries, dot } from '../corpus';
import { fit, mine } from './model';

const positive = queries.map((q) => docs.find((d) => q.grades[d.id] === 3)!);
function Pairs() {
  const [batch, size] = useState('Two'),
    [temp, adjust] = useState(0.25),
    [step, seek] = useState(0);
  const passages = positive.slice(0, batch === 'Two' ? 2 : 3);
  const batchQueries = queries.slice(0, passages.length);
  const run = fit(
    batchQueries.map((q) => q.vector),
    passages.map((d) => d.vector),
    temp,
    6,
    0.25,
  );
  const current = run[step];
  const first = current.rows[0];
  const weights = first.scores.map((score) => Math.exp(score));
  const bikeMean = passages.reduce(
    (sum, d, j) => sum + d.vector[1] * first.probabilities[j],
    0,
  );
  return (
    <Lab>
      <Choice
        label="Training pairs in this batch"
        options={['Two', 'Three']}
        value={batch}
        onChange={size}
      />
      <Range
        label="Temperature τ"
        min={0.1}
        max={0.5}
        step={0.05}
        value={temp}
        onChange={adjust}
      />
      <div>
        <p className="sys-caption">
          Possible answers · ✓ marks each training target
        </p>
        {passages.map((d) => (
          <div key={d.id}>
            <b>{d.id}</b> · {d.text}
          </div>
        ))}
      </div>
      <p className="sys-caption">
        Read the first row across. Divide the dot products{' '}
        {vec(passages.map((d) => dot(current.queries[0], d.vector)))} by {temp}{' '}
        to get scores {vec(first.scores)}. Softmax turns these into shares. A
        lower temperature magnifies the gaps. We round only for display.
      </p>
      <table className="rv-matrix rv-batch">
        <thead>
          <tr>
            <th>Query</th>
            {passages.map((d) => (
              <th key={d.id}>{d.id}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {current.rows.map((r, i) => (
            <tr key={i}>
              <th scope="row">{batchQueries[i].text}</th>
              {r.probabilities.map((p, j) => (
                <td key={j} data-value={i === j}>
                  {i === j ? '✓ ' : ''}
                  {(p * 100).toFixed(1)}%
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sys-caption">
        How did A earn its share? Softmax raises e (about 2.718) to each score
        to get positive weights. A gets its weight divided by their sum, so{' '}
        {fmt(weights[0])} ÷ ({weights.map(fmt).join(' + ')}) ≈{' '}
        {(first.probabilities[0] * 100).toFixed(1)}%.
      </p>
      <Playback frame={step} max={run.length - 1} onChange={seek} />
      <Result>
        Update {step} · mean loss <strong>{fmt(current.loss)}</strong>
        <br />
        First query {vec(current.queries[0])}
        <br />
        Loss slopes {vec(current.rows[0].gradient)}
        <p>
          For the first query, A gets{' '}
          {(first.probabilities[0] * 100).toFixed(1)}%. Its penalty is −ln(
          {fmt(first.probabilities[0])}) ≈ {fmt(first.loss)}. The natural log,
          ln, asks what power of e produces that share. A share of 1 costs zero
          because e to the power 0 is 1. A smaller share costs more. The slopes
          say how the loss would change if we nudged each coordinate up.
          Training moves the other way.
        </p>
      </Result>
      <details className="sys-investigate">
        <summary>Check the first row</summary>
        <p>
          Dot products{' '}
          {vec(passages.map((d) => dot(current.queries[0], d.vector)))}. Divide
          by temperature {temp} to get {vec(first.scores)}. Exponentiate and
          divide each by the row sum. A receives probability{' '}
          {fmt(current.rows[0].probabilities[0])}. Its loss is −ln(
          {fmt(current.rows[0].probabilities[0])}) ≈ {fmt(current.rows[0].loss)}
          .
        </p>
        <p>
          The bike values of {passages.map((d) => d.id).join(', ')} are{' '}
          {vec(passages.map((d) => d.vector[1]))}. Weight them by the row
          probabilities to get {fmt(bikeMean)}. Subtract A’s bike value and
          divide by the number of rows times the temperature.
        </p>
        <Equation>{String.raw`\text{Bike slope}\approx\frac{${fmt(bikeMean)}-${fmt(passages[0].vector[1])}}{${passages.length}\times ${temp}}\approx ${fmt(first.gradient[1])}`}</Equation>
        <p>
          Subtract 0.25 times that slope from {fmt(current.queries[0][1])}. The
          next bike value is about{' '}
          {fmt(current.queries[0][1] - 0.25 * first.gradient[1])}. Passage
          vectors stay fixed.
        </p>
      </details>
    </Lab>
  );
}

function Mining() {
  const [kind, choose] = useState('Easy'),
    [temp, adjust] = useState(0.25);
  const q = queries[0],
    a = positive[0];
  const ranked = mine(
    q.vector,
    docs.filter((d) => d.id !== a.id),
  );
  const allowed = ranked.filter((d) => !q.grades[d.id]);
  const rival =
    kind === 'Easy'
      ? allowed[allowed.length - 1]
      : kind === 'Screened'
        ? allowed[0]
        : ranked[0];
  const [before, after] = fit(
    [q.vector],
    [a.vector, rival.vector],
    temp,
    1,
    0.25,
  );
  const row = before.rows[0];
  const gap = (v: number[]) => dot(v, a.vector) - dot(v, rival.vector);
  return (
    <Lab>
      <p>
        <b>night ferry bike</b> → A · {a.text}
      </p>
      <Choice
        label="Pick a negative by dot product"
        options={['Easy', 'Screened', 'Unchecked']}
        value={kind}
        onChange={choose}
      />
      <p>
        {kind === 'Easy'
          ? 'Lowest score among irrelevant passages'
          : kind === 'Screened'
            ? 'Highest score among irrelevant passages'
            : 'Highest score outside A'}
        <br />
        <b>
          {rival.id} · {rival.text}
        </b>
      </p>
      <Bars
        names={['A', rival.id]}
        values={[dot(q.vector, a.vector), rival.score]}
        symmetric
        limit={0.5}
      />
      <Range
        label="Temperature τ"
        min={0.1}
        max={0.5}
        step={0.05}
        value={temp}
        onChange={adjust}
      />
      <Result>
        Rival’s share{' '}
        <strong>{(100 * row.probabilities[1]).toFixed(1)}%</strong> · loss{' '}
        {fmt(before.loss)}
        <br />
        Score gap A − {rival.id} after one update
        <br />
        {fmt(gap(q.vector))} → {fmt(gap(after.queries[0]))}
      </Result>
      <p className="sys-caption">
        {q.grades[rival.id] ? (
          <>
            False negative · {rival.id} also answers the question, with grade{' '}
            {q.grades[rival.id]}. Training still pushes the gap in A’s favour.
          </>
        ) : (
          <>
            Grade 0 · {rival.id} does not answer the boarding question. Its
            score affects the size of the learning signal.
          </>
        )}
      </p>
    </Lab>
  );
}

export const transfer: Question = [
  'A new training batch contains two equally useful answers to the same question. What happens if only one is marked positive?',
  ['The other gets rewarded too', 'The other competes against it'],
  1,
  'A single-target loss penalises probability assigned to the other passage. A useful answer treated as a rival is a false negative.',
];
export default lesson(
  [
    {
      id: 'pairs',
      label: 'In-batch negatives',
      title: (
        <>
          Which answer <em>belongs here?</em>
        </>
      ),
      intro:
        'A reader picks A for “night ferry bike” and D for “ferry fare”. Each pick is a positive for its query and a competing answer, or negative, for the other. For training we switch from distance to dot products. Higher scores now win. Contrastive learning tries to raise each positive’s share of its row.',
      tryThis:
        'Add a third pair before training. Which answers now compete with A? Step forward and follow the bike coordinate, the second number in the first query.',
      Lab: Pairs,
      caption:
        'Each row splits 100% across answers using softmax. Lower temperatures sharpen the split. The slopes tell us how loss changes with each query coordinate. We train only these toy queries.',
      takeaway:
        'The model can give A more probability by shifting the query. But the parking passage C never appears in this batch. How can we train on a mistake the search engine actually makes?',
      explain: 'How does the loss move a query?',
      deeper: (
        <>
          <p>
            Here we train a separate four-number vector for each query. The{' '}
            <a href="/training/gradients#prediction">cross-entropy loss</a> is
            the average negative log probability of the marked answer. For each
            row, average the passage vectors using the displayed probabilities
            as weights. Subtract the positive vector and divide by the batch
            size times τ. That is the gradient of the average loss with respect
            to this query.
          </p>
          <p>
            We use dot products for training because they give a smooth score
            for every pair. The previous chapter ranked Euclidean distance. With
            unequal vector lengths these objectives can disagree. This toy does
            not train an encoder that could generalise to a new query. The{' '}
            <a href="/training/finetuning#retriever">LoRA exercise</a> trains a
            projection instead.
          </p>
        </>
      ),
    },
    {
      id: 'mining',
      label: 'Hard negatives',
      title: (
        <>
          Can a rival be <em>too good?</em>
        </>
      ),
      intro:
        'Return to the original query. Mining means searching for competitors to train against. A hard negative is an irrelevant passage the model scores highly. We can screen for grade zero before choosing a rival. Remember, the traveller is still considering both terminals.',
      tryThis:
        'Switch from Easy to Screened. Compare the rival’s share of probability. Then try Unchecked. Read the new passage before trusting its training label.',
      Lab: Mining,
      caption:
        'The bars show raw dot products. One update trains the query against the displayed pair with step size 0.25. A positive gap favours A.',
      takeaway:
        'A close rival can expose a useful distinction, but a missing label can turn a good answer into a training target to suppress. Another source of evidence is the text itself. Which passages actually contain the words you typed?',
      explain: 'Why does a harder rival change the gradient?',
      deeper: (
        <p>
          For one positive A and one rival N, the loss slope with respect to N’s
          dot product is P(N) / τ. The query gradient multiplies that slope by
          the vector difference N − A. A higher-scoring rival increases the
          slope at fixed positive score and temperature. Nearly identical
          vectors can still give a tiny query update. Exactly identical ones
          give zero.
        </p>
      ),
    },
  ],
  <p>
    Dense Passage Retrieval trains query and passage encoders using in-batch
    negatives. ANCE mines competitors with an approximate index. RocketQA
    filters potential false negatives with another model. We scan the full guide
    here and use synthetic relevance labels. Training stays local to each figure
    and never changes the guide.
  </p>,
  [
    ['Karpukhin et al. · Dense Passage Retrieval', '2004.04906'],
    ['Xiong et al. · ANCE', '2007.00808'],
    ['Qu et al. · RocketQA', '2010.08191'],
  ],
);
