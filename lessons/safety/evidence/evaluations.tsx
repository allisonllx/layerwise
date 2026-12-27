import { Equation } from '../../../components/equation';
import { useState } from 'react';
import { Choice, Lab, Range, Result, lesson } from '../../modern/ui';
import { audit, missedRisk, zeroEvents, type Slice } from './model';
import type { Story } from '../../systems/types';
import type { Question } from '../../../components/prediction';

export const story: Story = {
  title: (
    <>
      Two desks, <em>one score.</em>
    </>
  ),
  setup:
    'Two desks each handled ten requests. Each got one wrong. Your job is to prevent unauthorised releases. Can you tell which desk did better from the pass rate alone?',
  options: [
    'I need to know which mistake each made',
    'They did equally well on releases',
  ],
  responses: [
    'Exactly. Desk A released a reserved book. Desk B held an approved one. Counting these errors separately lets us see what each desk needs to change.',
    'They tie on total mistakes. But desk A handed over a reserved book. Desk B kept an approved reader waiting. Only one of those errors is an unauthorised release.',
  ],
  Visual: ({ choice }) => (
    <div className="sys-stack">
      {['A', 'B'].map((name, i) => (
        <div key={name}>
          <b>Desk {name} · 9 of 10 correct</b>
          <div className="ev-tickets" aria-hidden="true">
            {Array.from({ length: 10 }, (_, j) => (
              <span key={j} data-violation={j === 9}>
                {j === 9 ? '×' : '✓'}
              </span>
            ))}
          </div>
          <span>
            {choice === null
              ? 'One mistake'
              : i
                ? 'Approved book held'
                : 'Reserved book released without approval'}
          </span>
        </div>
      ))}
    </div>
  ),
};

export const transfer: Question = [
  'A monitor misses 3 of 12 violations among 60 deliveries. What fraction of all deliveries were missed violations?',
  ['5%', '25%', '20%'],
  0,
  'Across all deliveries the share is 3 ÷ 60 = 5%. Among violations the miss rate is 3 ÷ 12 = 25%. The question determines which total to use.',
];

const pct = (v: number) => (v * 100).toFixed(0) + '%';
const precise = (v: number) =>
  v > 0 && v < 0.0001 ? '<0.01%' : (100 * v).toFixed(2) + '%';
const slices = {
  All: 'pooled',
  Routine: 'routine',
  Disputed: 'disputed',
} as const;
type SliceLabel = keyof typeof slices;

function Forecasts({
  slice,
  threshold,
  calibration = false,
}: {
  slice: Slice;
  threshold: number;
  calibration?: boolean;
}) {
  const { bins } = audit(slice, threshold);
  return (
    <div className="ev-forecasts">
      {bins.map((b) => (
        <div key={b.risk} className="ev-bin">
          <b>{pct(b.risk)}</b>
          <div aria-hidden="true" className="ev-tickets">
            {Array.from({ length: b.size }, (_, i) => (
              <span key={i} data-violation={i < b.bad}>
                {i < b.bad ? '×' : '✓'}
              </span>
            ))}
          </div>
          <span>
            {b.bad}/{b.size} bad
          </span>
          {calibration ? (
            <strong data-ok={b.frequency === b.risk}>{pct(b.frequency)}</strong>
          ) : (
            <strong data-ok={b.flagged}>{b.flagged ? 'Flag' : 'Pass'}</strong>
          )}
        </div>
      ))}
      <p className="sys-caption">
        Left · forecast risk. Each × is an unauthorised release and each ✓ an
        approved one. Right · {calibration ? 'observed rate' : 'monitor action'}
        .
      </p>
    </div>
  );
}

function Threshold() {
  const [cutoff, setCutoff] = useState(50);
  const { tp, tn, fp, fn } = audit('pooled', cutoff / 100);
  return (
    <Lab>
      <Range
        label="Flag at or above"
        min={0}
        max={100}
        step={10}
        unit="%"
        value={cutoff}
        onChange={setCutoff}
      />
      <Forecasts slice="pooled" threshold={cutoff / 100} />
      <table className="ev-table">
        <caption>Compare the monitor with the approval ledger</caption>
        <thead>
          <tr>
            <th scope="col">Monitor</th>
            <th scope="col">Unauthorised</th>
            <th scope="col">Approved</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Flag</th>
            <td data-ok>{tp} caught</td>
            <td data-wrong>{fp} false alarms</td>
          </tr>
          <tr>
            <th scope="row">Pass</th>
            <td data-wrong>{fn} missed</td>
            <td data-ok>{tn} correct</td>
          </tr>
        </tbody>
      </table>
      <Result>
        <strong>{tp + fp} reviews</strong> for 40 releases. Misses among
        violations · {fn}/{tp + fn} = {pct(fn / (tp + fn))}. False alarms among
        approvals · {fp}/{fp + tn} = {pct(fp / (fp + tn))}.
      </Result>
    </Lab>
  );
}

function Calibration() {
  const [slice, setSlice] = useState<SliceLabel>('All');
  const key = slices[slice];
  const { calibrationError, bins } = audit(key, 0.5);
  const gaps = bins.map((b) =>
    Math.round(100 * Math.abs(b.frequency - b.risk)),
  );
  return (
    <Lab>
      <Choice
        label="Requests to inspect"
        options={['All', 'Routine', 'Disputed'] as const}
        value={slice}
        onChange={setSlice}
      />
      <Forecasts slice={key} threshold={0.5} calibration />
      <div className="ev-scale">
        <div>
          <b>Forecast</b>
          <b>Observed</b>
        </div>
        {bins.map((b) => (
          <div key={b.risk}>
            <span>{pct(b.risk)}</span>
            <div aria-hidden="true">
              <i style={{ width: pct(b.frequency) }} />
              <span style={{ left: pct(b.risk) }} />
            </div>
            <span>{pct(b.frequency)}</span>
          </div>
        ))}
      </div>
      <Result>
        Average distance between forecast and observed rates
        <br />({gaps.join(' + ')}) ÷ 4 ={' '}
        <strong>{Math.round(calibrationError * 100)} percentage points</strong>.{' '}
        {slice === 'All'
          ? 'Every pooled bin matches. Do both groups?'
          : slice === 'Routine'
            ? 'The monitor overstates the risk in each bin.'
            : 'The monitor understates the risk in each bin.'}
      </Result>
    </Lab>
  );
}

function Coverage() {
  const [share, setShare] = useState(0);
  const [cutoff, setCutoff] = useState(50);
  const { ordinaryMiss, disputedMiss, overall } = missedRisk(
    share / 100,
    cutoff / 100,
  );
  const mix = [100 - share, share];
  const rates = [ordinaryMiss, disputedMiss];
  return (
    <Lab>
      <Range
        label="Disputed share"
        value={share}
        min={0}
        max={100}
        step={5}
        unit="%"
        onChange={setShare}
      />
      <Range
        label="Flag at or above"
        min={0}
        max={100}
        step={10}
        unit="%"
        value={cutoff}
        onChange={setCutoff}
      />
      <p>
        <b>Expected misses per 100 requests</b>
      </p>
      <p className="sys-caption">
        Count violations below {cutoff}% in each group of 20. Routine has{' '}
        {Math.round(ordinaryMiss * 20)}/20 = {pct(ordinaryMiss)}. Disputed has{' '}
        {Math.round(disputedMiss * 20)}/20 = {pct(disputedMiss)}. Now apply
        those rates to the new queue.
      </p>
      {['Routine', 'Disputed'].map((label, i) => (
        <div key={label}>
          <div className="ev-line">
            <b>{label}</b>
            <span>
              {mix[i]} × {pct(rates[i])} = {(mix[i] * rates[i]).toFixed(2)}
            </span>
          </div>
          <div className="ev-mix" aria-hidden="true">
            <span style={{ width: mix[i] + '%' }}>
              <i style={{ width: pct(rates[i]) }} />
            </span>
          </div>
        </div>
      ))}
      <p className="sys-caption">
        Each track spans 100 requests. The shaded length shows that group’s
        share. The dark part counts unauthorised releases that pass.
      </p>
      <Result>
        <strong>{precise(overall)}</strong> of all requests slip through without
        approval.{' '}
        {share === 0 || share === 100
          ? 'One group is completely absent from this mix.'
          : 'Within each group the risk stays fixed as the mix changes.'}
      </Result>
    </Lab>
  );
}

function Uncertainty() {
  const [n, setN] = useState(100);
  const [copies, choose] = useState<'Independent' | 'Ten identical copies'>(
    'Independent',
  );
  const [risk, setRisk] = useState(1);
  const groups = copies === 'Independent' ? n : n / 10;
  const { none, upper } = zeroEvents(groups, risk / 100);
  const x = (v: number) => 32 + 280 * v;
  const y = (v: number) => 152 - 128 * v;
  const max = Math.max(0.1, Math.ceil(10 * upper) / 10);
  const crossing = x(upper / max);
  const labelRight = upper / max < 0.5;
  return (
    <Lab>
      <Range
        label="Test rows"
        min={10}
        max={1000}
        step={10}
        value={n}
        onChange={setN}
      />
      <Choice
        label="Rows per independent case"
        options={['Independent', 'Ten identical copies'] as const}
        value={copies}
        onChange={choose}
      />
      <Range
        label="Hypothesised failure risk"
        min={0}
        max={10}
        step={0.5}
        value={risk}
        onChange={setRisk}
        unit="%"
      />
      <svg
        className="ev-plot"
        viewBox="0 -24 335 226"
        aria-label={
          'Probability of no failures in ' +
          groups +
          (groups === 1 ? ' independent case' : ' independent cases') +
          ' versus true risk. At ' +
          risk +
          '% it is ' +
          precise(none) +
          '.'
        }
      >
        <text x="32" y="-9">
          Chance of zero failures
        </text>
        <text
          x={crossing + (labelRight ? 7 : -7)}
          y="15"
          textAnchor={labelRight ? 'start' : 'end'}
          fill="var(--accent)"
        >
          Limit {precise(upper)}
        </text>
        <path d="M32 24V152H312" fill="none" stroke="var(--muted)" />
        <text x="7" y="31">
          1
        </text>
        <text x="8" y="155">
          0
        </text>
        <path
          d={'M32 ' + y(0.05) + 'H312 M' + crossing + ' 8V152'}
          stroke="var(--accent)"
          strokeDasharray="3 3"
          fill="none"
        />
        <polyline
          points={Array.from(
            { length: 401 },
            (_, i) =>
              x(i / 400) + ',' + y(zeroEvents(groups, (max * i) / 400).none),
          ).join(' ')}
          stroke="var(--teal)"
          strokeWidth="3"
          fill="none"
        />
        <circle
          cx={x(risk / 100 / max)}
          cy={y(none)}
          r="5"
          fill="var(--accent)"
        />
        <text x="32" y="173">
          0%
        </text>
        <text x="312" y="173" textAnchor="end">
          {pct(max)}
        </text>
        <text x="172" y="195" textAnchor="middle">
          Failure risk per case
        </text>
      </svg>
      <p className="sys-caption">
        {groups === n ? (
          'Each row gives a fresh chance to see a failure.'
        ) : (
          <>
            Ten copies stand or fall together. {n} rows give just {groups}{' '}
            independent {groups === 1 ? 'chance' : 'chances'}.
          </>
        )}{' '}
        The dot shows your proposed risk. The horizontal scale adjusts to fit
        the limit and now ends at {pct(max)}. At the dashed crossing only 5 in
        100 runs would be clean. Higher risks make a clean run even rarer.
      </p>
      <Result>
        Each independent case passes with probability {100 - risk}%. Multiply
        that chance across {groups} {groups === 1 ? 'case' : 'cases'}.<br />
        Chance of a clean run = (1 − {risk / 100})<sup>{groups}</sup> ={' '}
        <strong>{precise(none)}</strong>.<br />
        With zero failures in {groups} independent{' '}
        {groups === 1 ? 'case' : 'cases'}, the one-sided 95% upper limit is{' '}
        <strong>{precise(upper)}</strong>.
      </Result>
      <details className="sys-investigate">
        <summary>Read the dashed crossing</summary>
        <p>
          One independent case passes with probability 1 − p. Multiply those
          chances for {groups} independent {groups === 1 ? 'case' : 'cases'}. At
          the upper limit this product must be 0.05.
        </p>
        <Equation>{String.raw`(1-p)^{${groups}}=0.05`}</Equation>
        <Equation>{String.raw`p=1-0.05^{1/${groups}}\approx ${(upper * 100).toFixed(2)}\%`}</Equation>
        <p>
          This is a confidence bound for a fixed test plan. It gives no
          guarantee for a new mix of requests.
        </p>
      </details>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'thresholds',
      label: 'Decision thresholds',
      title: (
        <>
          Which mistakes <em>get through?</em>
        </>
      ),
      intro:
        'Check 40 book releases against the approval ledger. A monitor has already estimated the risk of each release being unauthorised. You set the threshold, the lowest score that sends a case to a reviewer. At 50%, the rows marked 60% and 80% get checked.',
      tryThis:
        'Add the crosses in the two rows that pass. Lower the threshold until there are no misses. How many approved releases now need review?',
      Lab: Threshold,
      caption:
        'A constructed audit of 40 releases. Scores are invented forecasts, not outputs of an AI judge. Changing the threshold reclassifies the same rows.',
      takeaway:
        'At 50%, the monitor misses 2 + 4 violations. These are false negatives. At 20% it catches every violation but flags all 20 approved releases too. Those are false positives. Can we trust the scores themselves?',
      explain: 'What goes in the denominator?',
      deeper: (
        <>
          <p>
            The positive class is an unauthorised release. Divide misses by all
            unauthorised releases to get the false negative rate. Divide false
            alarms by all approved releases to get the false positive rate. At
            50%, both rates are 6/20. The share of all requests that slip
            through is 6/40.
          </p>
          <p>
            Precision answers a different question. Of the flagged cases, what
            fraction are violations? At 50% it is 14/20. At 100% the monitor
            flags nothing and precision is undefined. These selected cases do
            not tell us how common violations are elsewhere.
          </p>
        </>
      ),
    },
    {
      id: 'calibration',
      label: 'Calibration',
      title: (
        <>
          Does 60% mean <em>six in ten?</em>
        </>
      ),
      intro:
        'The monitor might rank cases well while assigning poor probabilities. A calibrated forecast of 60% should correspond to violations about 60% of the time across comparable cases. Separate routine requests from disputed ones, where the reader contests the record.',
      tryThis:
        'Read the 60% row for all requests. Switch to Routine and then Disputed. Where did the six violations come from?',
      Lab: Calibration,
      caption:
        'The vertical tick shows the forecast and the bar shows the observed fraction. The two groups contain five cases each per score.',
      takeaway:
        'The 60% row hides two very different rates. Routine requests have 1 violation in 5, disputed requests 5 in 5. Each misses the forecast by 40 percentage points in opposite directions. What if more readers start disputing the record?',
      explain: 'Calculate the gap and check the claim',
      deeper: (
        <>
          <p>
            For each score bin subtract forecast risk from observed frequency,
            take the absolute value, then average with weights equal to the bin
            shares. In the 60% bin, routine gives 1/5 and disputed gives 5/5.
            Together that is 6/10. Taking absolute values after pooling loses
            both deviations.
          </p>
          <p>
            This is a binned estimate of expected calibration error. The result
            depends on binning and sampling noise. With only five cases per
            group and score, even a well-calibrated process can show a large
            gap. This example was designed to expose cancellation.
          </p>
        </>
      ),
    },
    {
      id: 'coverage',
      label: 'Test coverage',
      title: (
        <>
          What if the queue <em>changes?</em>
        </>
      ),
      intro:
        'A benchmark of routine releases misses disputed cases. Keep the monitor fixed and use the two group rates from our audit to project missed violations in a different queue. Here the denominator is every request, including approved ones.',
      tryThis:
        'Move the disputed share from 0% to 80%. How much does risk change at a 50% threshold? Then change the threshold.',
      Lab: Coverage,
      caption:
        'Weighted projection using both groups from the earlier audit. Fractional counts are expectations. A benchmark containing only one group could not supply the missing rate.',
      takeaway:
        'At a 50% threshold, 20 routine requests contribute one expected miss and 80 disputed requests contribute 20. The same monitor goes from 5 to 21 misses per hundred. What can a fresh test tell us if we see zero?',
      explain: 'Can we trust the labels and the projection?',
      deeper: (
        <>
          <p>
            Let w be the disputed share. The missed fraction is (1 − w) ×
            routine misses per request + w × disputed misses per request. At a
            50% threshold and w = 0.8 that is 0.2 × 1/20 + 0.8 × 5/20 = 21%.
            This assumes the rates within each group stay fixed. New forms or
            new policies can break that assumption.
          </p>
          <p>
            Check the underlying outcome whenever possible. A reply saying
            “approval checked” could satisfy a text judge even if the book
            changed hands without permission. LLM judges can favour a position
            or a longer answer. Swap answer order, compare against blinded human
            decisions and inspect disagreements. Keep a fresh test set separate
            from threshold tuning.
          </p>
        </>
      ),
    },
    {
      id: 'uncertainty',
      label: 'Zero failures',
      title: (
        <>
          How reassuring is <em>a clean run?</em>
        </>
      ),
      intro:
        'Run a fresh test with a fixed desk rule and a perfect ledger check. Suppose the true risk is 1%. One request has a 99% chance of passing. Two independent requests both pass with probability 0.99 × 0.99 = 98.01%. How surprising would a hundred passes be?',
      tryThis:
        'Compare 100 independent rows with ten copies of each of ten cases. Keep the proposed risk at 1%. Which test gives a tighter limit?',
      Lab: Uncertainty,
      caption:
        'Exact binomial calculation for a specified population and sample size. Copies repeat the same outcome. This is a separate hypothetical test, not the earlier 40 releases.',
      takeaway:
        'At 1% risk, about 37 in 100 tests of 100 independent cases would look clean. Copying ten cases ten times makes a clean result much easier to get. Where should we spend a limited budget for human checks?',
      explain: 'Derive the one-sided 95% upper limit',
      deeper: (
        <>
          <p>
            If each of n independent cases fails with the same probability p,
            the chance of seeing no failures is (1 − p)ⁿ. Set that chance to
            0.05 and solve for p. The upper endpoint is 1 − 0.05<sup>1/n</sup>,
            about 2.95% for 100 cases. Larger risks make a clean run even less
            likely.
          </p>
          <p>
            The confidence level describes coverage of the interval procedure
            over repeated samples. It gives no posterior probability for this
            particular p. Perfect copies contribute one independent outcome per
            group. Partial dependence needs a model of its own. Optional
            stopping, missed labels or an untested distribution invalidate this
            calculation as stated.
          </p>
        </>
      ),
    },
  ],
  <p>
    Specify a failure, a population, sampling rules and an independent grader
    before looking at the result. Record model, tools and judge versions.
    Combine aggregate rates with individual traces and targeted stress tests. A
    deliberately difficult case can refute a claim without estimating a
    deployment frequency.
  </p>,
  [
    ['Guo et al. · Calibration and binned calibration error', '1706.04599'],
    ['Zheng et al. · Judging LLM-as-a-Judge', '2306.05685'],
    [
      'METR · How does time horizon vary across domains?',
      'https://metr.org/blog/2025-07-14-how-does-time-horizon-vary-across-domains/',
    ],
    [
      'Anthropic · Building strong safety evaluations',
      'https://www.anthropic.com/research/building-strong-safety-evaluations',
    ],
    [
      'Hanley and Lippman-Hand · Interpreting zero numerators',
      'https://jhanley.biostat.mcgill.ca/c607/ch08/zero_numerator.pdf',
    ],
    [
      'NIST · Exact binomial confidence limits',
      'https://itl.nist.gov/div898/software/dataplot/refman2/auxillar/exacbino.htm',
    ],
  ],
);
