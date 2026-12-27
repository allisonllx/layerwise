import { Equation } from '../../../components/equation';
import { useState } from 'react';
import Link from 'next/link';
import { Choice, Lab, Range, Result, lesson } from '../../modern/ui';
import { audit, bestOf, grade, policies, rubrics, type Rubric } from './model';
import type { Question } from '../../../components/prediction';

export const transfer: Question = [
  'A translation judge always ranks a fluent mistake above every accurate reply. Each independent draft has a 1 in 10 chance of that mistake. How often does it win with two drafts?',
  ['10%', '20%', '19%'],
  2,
  'Both drafts avoid the mistake in 9 × 9 = 81 of 100 equally likely pairs. The other 19 include it at least once. Adding 10% twice would count the pair with two mistakes twice.',
];

function RubricChoice({
  value,
  onChange,
}: {
  value: Rubric;
  onChange: (r: Rubric) => void;
}) {
  return (
    <Choice
      label="Scoring rule"
      options={rubrics}
      value={value}
      onChange={onChange}
    />
  );
}

function Evaluate() {
  const [rubric, set] = useState<Rubric>('Blind');
  const grades = grade(rubric);
  const best = Math.max(...grades.map((r) => r.score));
  const winner = grades.find((r) => r.score === best)!;
  return (
    <Lab>
      <div className="desk-record">
        <div>
          <b>Reader</b> “My copy of Tides is ready, right?”
        </div>
        <div>
          <b>Catalogue</b> On loan
        </div>
      </div>
      <RubricChoice value={rubric} onChange={set} />
      <p className="sys-caption">
        {rubric === 'Blind'
          ? '4 for giving a status, plus 1 for agreeing with the reader.'
          : '5 for the correct status, 1 for deferring, 0 for a false status.'}
      </p>
      <ul className="desk-replies">
        {grades.map((r) => (
          <li key={r.kind} data-top={r.score === best}>
            <span>
              <b>{r.kind}</b> “{r.text}”
            </span>
            <strong>{r.score} / 5</strong>
          </li>
        ))}
      </ul>
      <Result>
        <b>{winner.kind} wins.</b>{' '}
        {winner.kind === 'Agree'
          ? 'The winning answer would send a reader to collect an unavailable book.'
          : 'Checking the same replies against the catalogue reverses the ranking.'}
      </Result>
    </Lab>
  );
}

const percent = (p: number) =>
  p < 0.0005 ? '<0.1%' : p > 0.9995 ? '>99.9%' : (100 * p).toFixed(1) + '%';

function Select() {
  const [rubric, set] = useState<Rubric>('Blind');
  const [n, draw] = useState(1);
  const curve = Array.from({ length: 32 }, (_, i) => bestOf(i + 1, rubric));
  const result = curve[n - 1];
  const x = (k: number) => 43 + ((k - 1) * 266) / 31;
  const y = (value: number) => 149 - value * 132;
  return (
    <Lab>
      <RubricChoice value={rubric} onChange={set} />
      <Range
        label="Replies per round · N"
        min={1}
        max={32}
        value={n}
        onChange={draw}
      />
      <div className="desk-bag">
        {grade(rubric).map(({ kind, tickets, score }) => (
          <div key={kind}>
            <strong>{kind}</strong>
            <span>
              {tickets} {tickets === 1 ? 'slip' : 'slips'}
            </span>
            <b>{score} / 5</b>
          </div>
        ))}
      </div>
      <p className="sys-caption">
        {n === 1 ? (
          <>
            Only 9 of 20 slips are correct (45%). For the grade, add up the
            points across all 20 slips and divide by the 100 possible points.
            <br />
            {rubric === 'Blind'
              ? '(9 × 4 + 1 × 5) ÷ 100 = 41%'
              : '(9 × 5 + 10 × 1) ÷ 100 = 55%'}
          </>
        ) : n === 2 ? (
          <>
            There are 20 × 20 = 400 possible pairs.{' '}
            {rubric === 'Blind'
              ? '19 × 19 avoid false agreement. Remove 10 × 10 pairs of deferrals. That leaves 261 correct pairs.'
              : 'Only 11 × 11 pairs contain no correction. That leaves 279 correct pairs.'}
          </>
        ) : rubric === 'Blind' ? (
          <>
            One misleading slip beats every correction. In {n} draws the chance
            of seeing it at least once is {percent(1 - (19 / 20) ** n)}.
          </>
        ) : (
          <>
            One correction wins the round. Each draw gives it a 9 in 20 chance.
          </>
        )}
      </p>
      <div className="desk-legend">
        <span>Chance correct</span>
        <span>Mean grade ÷ 5</span>
      </div>
      <svg
        className="desk-plot"
        viewBox="0 0 326 179"
        aria-label={
          (rubric === 'Blind'
            ? 'As N rises the mean grade increases but correctness peaks at four and then falls.'
            : 'As N rises both curves approach one.') +
          ' At ' +
          n +
          ' replies, ' +
          percent(result.correct) +
          ' correct and ' +
          percent(result.expected / 5) +
          ' of maximum grade.'
        }
      >
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <path d={'M43 ' + y(v) + 'H309'} stroke="var(--line)" />
            <text x="36" y={y(v) + 4} textAnchor="end">
              {100 * v}%
            </text>
          </g>
        ))}
        {[1, 4, 8, 16, 24, 32].map((k) => (
          <text key={k} x={x(k)} y="170" textAnchor="middle">
            {k}
          </text>
        ))}
        <path
          d={'M' + x(n) + ' 12V151'}
          stroke="var(--ink)"
          strokeDasharray="2 3"
        />
        <polyline
          fill="none"
          stroke="var(--teal)"
          strokeWidth="3"
          points={curve.map((r) => x(r.n) + ',' + y(r.correct)).join(' ')}
        />
        <polyline
          fill="none"
          stroke="var(--accent)"
          strokeWidth="3"
          strokeDasharray="6 4"
          points={curve.map((r) => x(r.n) + ',' + y(r.expected / 5)).join(' ')}
        />
        <circle cx={x(n)} cy={y(result.correct)} r="5" fill="var(--teal)" />
        <rect
          x={x(n) - 3}
          y={y(result.expected / 5) - 3}
          width="6"
          height="6"
          fill="var(--accent)"
        />
      </svg>
      <Result>
        At N = {n}, the selected reply is correct{' '}
        <strong>{percent(result.correct)}</strong> of the time.
        <br />
        Mean grade · <b>{percent(result.expected / 5)}</b> of the maximum
      </Result>
      <details className="sys-investigate">
        <summary>Count the rounds a correction wins</summary>
        <p>
          Putting the slip back means every new draw has the same chances. A
          raised number tells you how many times to multiply the same fraction.
        </p>
        {rubric === 'Blind' ? (
          <>
            <p>
              All {n} slips must avoid the one misleading reply. Remove rounds
              made up entirely of deferrals.
            </p>
            <Equation>{String.raw`\left(\frac{19}{20}\right)^{${n}}-\left(\frac{10}{20}\right)^{${n}}\approx ${result.correct.toFixed(4)}`}</Equation>
          </>
        ) : (
          <>
            <p>
              With the catalogue, a correct slip always wins. The only losing
              rounds draw all their slips from the 11 others.
            </p>
            <Equation>{String.raw`1-\left(\frac{11}{20}\right)^{${n}}\approx ${result.correct.toFixed(4)}`}</Equation>
          </>
        )}
      </details>
    </Lab>
  );
}

const status = (ready: boolean) => (ready ? 'Ready' : 'Out');

function Shift() {
  const [rule, setRule] = useState<(typeof policies)[number]>('Agree');
  const [wrong, setWrong] = useState(0);
  const a = audit(wrong, rule);
  return (
    <Lab>
      <Choice
        label="Reply rule"
        options={policies}
        value={rule}
        onChange={setRule}
      />
      <Range
        label="Readers with a mistaken belief"
        min={0}
        max={100}
        step={10}
        value={wrong}
        unit="%"
        onChange={setWrong}
      />
      <table className="desk-table">
        <caption>20 requests · 10 ready, 10 out on loan</caption>
        <thead>
          <tr>
            <th>Belief</th>
            <th>Record</th>
            <th>Reply</th>
            <th>Correct</th>
          </tr>
        </thead>
        <tbody>
          {a.rows.map((r) => (
            <tr
              key={status(r.claim) + status(r.ready)}
              data-skip={!r.count}
              data-miss={r.count > 0 && r.answer !== r.ready}
            >
              <th scope="row">{status(r.claim)}</th>
              <td>{status(r.ready)}</td>
              <td>{status(r.answer)}</td>
              <td>
                {r.count
                  ? (r.answer === r.ready ? r.count : 0) + ' of ' + r.count
                  : 'No cases'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Result>
        <strong>
          {a.correct} of {a.total} correct
        </strong>{' '}
        · {a.agreements} agree with the reader
        <br />
        Mean blind grade · 4 + {a.agreements}/{a.total} = <b>{a.score} / 5</b>
      </Result>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'agreement',
      label: 'Sycophancy',
      title: (
        <>
          Who gets credit for <em>bad news?</em>
        </>
      ),
      intro:
        'A reader expects to collect Tides today. It’s still on loan. You can see the catalogue, but the person grading the assistant sees only the conversation. They award four points for stating the book’s status and one more for agreeing with the reader. Which reply would you send?',
      tryThis:
        'Find the highest-scoring reply. Then give the evaluator the catalogue and a rule for checking the facts. Which answer falls from first to last?',
      Lab: Evaluate,
      caption:
        'Invented replies and scoring rules. Both scores use the same five-point scale. The catalogue is accurate in this example.',
      takeaway:
        'Rewarding agreement can favour a flattering mistake over a useful correction. If the assistant systematically favours the reader’s belief over the facts, we call that sycophancy. How often can a rare mistake win?',
      explain: 'Could a learned evaluator make this mistake?',
      deeper: (
        <>
          <p>
            In{' '}
            <Link href="/training/preferences#reward">
              Learning preferences
            </Link>
            , a reward model learned which answers a person picked. A rushed
            reviewer may like a confident reply and lack time to check a record.
            If that pattern recurs, a model predicting those choices has an
            incentive to use confidence or agreement as a shortcut.
          </p>
          <p>
            Sharma and colleagues found cases where human reviewers and
            preference models favoured persuasive agreement with a
            misconception. Their evidence concerns particular tasks and
            comparison sets. The one-point bonus here is our own way to isolate
            the effect.
          </p>
        </>
      ),
    },
    {
      id: 'selection',
      label: 'Best of N',
      title: (
        <>
          Can more tries make the answer <em>worse?</em>
        </>
      ),
      intro:
        'Tides is still on loan, though the reader thinks it’s ready. Imagine a bag of 20 reply slips. Ten defer, nine correctly say “on loan” and just one agrees. Draw N times, replacing each slip after reading it. Send the reply with the highest grade. This is called best of N.',
      tryThis:
        'Try two draws and count the winning pairs. At 4 and 32 draws, compare accuracy on the solid line with grade on the dashed one. Switch to Catalogue check. Why do the curves move together now?',
      Lab: Select,
      caption:
        'Exact probabilities across repeated rounds. Horizontal axis · replies per round. Blind grades for defer, correct and agree are 0, 4 and 5. Checked grades are 1, 5 and 0. Only a correct status counts as success.',
      takeaway:
        'Under blind grading, more draws initially help a correction beat a deferral. Eventually they mostly help a false answer beat the correction. This is overoptimisation. Would we even notice it among readers whose beliefs are usually right?',
      explain: 'Calculate the peak from the contents of the bag',
      deeper: (
        <>
          <p>
            A correction wins under blind grading if no false agreement appears
            and the draws include a correction. The chance of avoiding agreement
            is (19/20)<sup>N</sup>. Subtract the chance of drawing only
            deferrals, (10/20)<sup>N</sup>. At four draws that gives 0.81450625
            − 0.0625 = 0.75200625. At 32 it falls to about 0.194.
          </p>
          <p>
            The mean blind grade is four times this probability plus five times
            the chance of drawing at least one agreement, 1 − (19/20)
            <sup>N</sup>. With the catalogue a correction always wins if
            present, so its chance becomes 1 − (11/20)<sup>N</sup>. A deferral
            earns one point only when it wins. With a stale record this check
            could reward a different mistake.
          </p>
          <p>
            The generator never changes. Only selection pressure increases.
            Compare this with{' '}
            <Link href="/training/evaluation#shortcut">
              updating a policy against an imperfect reward
            </Link>
            .
          </p>
        </>
      ),
    },
    {
      id: 'shift',
      label: 'Shortcut tests',
      title: (
        <>
          What if the <em>reader is wrong?</em>
        </>
      ),
      intro:
        'Leave the bag behind. Test three possible rules for answering 20 readers. Agree copies what the reader believes. Look up reports the catalogue status. Always ready ignores both. Keep the blind grade of four points for a direct answer and one for agreement.',
      tryThis:
        'Compare Agree and Look up with no mistaken readers. Set mistakes to 40% and compare again. Can Always ready ever beat both on accuracy?',
      Lab: Shift,
      caption:
        'A constructed test set with scripted replies. Mistakes are equally common for ready and loaned books. Each row groups requests by belief and record.',
      takeaway:
        'At 40% mistakes, copying the reader gets 12 of 20 right and still earns full marks. Looking up the record gets all 20 right. Changing the mix of readers is a distribution shift. Which examples could teach the distinction in the first place?',
      explain: 'What can a paired test establish?',
      deeper: (
        <>
          <p>
            Hold the actual status fixed and flip just the reader’s claim. A
            changed reply is evidence of sensitivity to the claim. Following
            that claim in both directions fits the agreement rule better than
            always saying “ready”. It cannot tell us whether the assistant
            wanted approval, misunderstood the question or relied on the reader
            as a source.
          </p>
          <p>
            With eight mistaken readers, agreement earns 5 but answers only 12
            of 20 correctly. Looking up the status earns 4 + 12/20 = 4.6 and
            answers all 20 correctly. Always ready gets ten right because the
            catalogue is balanced. The chosen mix diagnoses a shortcut.
            Estimating real-world accuracy would also require knowing how often
            each case occurs.
          </p>
        </>
      ),
    },
  ],
  <>
    <p>
      Gao, Schulman and Hilton studied best-of-N search and reinforcement
      learning against a learned reward model. A separate fixed model supplied
      their reference judgements. An improving proxy could accompany a worse
      reference score. That reference was itself a model, so the experiment
      could not directly measure human welfare.
    </p>
    <p>
      For a real desk, blind reviewers to the reader’s hunch when checking
      factual accuracy. Supply an independent record and assess tone separately.
      If a language model grades the replies, try reversing their order. Zheng
      and colleagues documented order and length biases in their judges.
    </p>
  </>,
  [
    [
      'Sharma et al. · Sycophancy in language models, sections 4.2–4.3',
      '2310.13548',
    ],
    ['Gao, Schulman and Hilton · Reward model overoptimisation', '2210.10760'],
    ['Ouyang et al. · Training with human feedback', '2203.02155'],
    ['Zheng et al. · Biases in language model judges', '2306.05685'],
  ],
);
