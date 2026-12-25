import { Equation } from '../../../components/equation';
import { useState } from 'react';
import { Choice, Lab, Range, Result, lesson } from '../../modern/ui';
import { audit, missedRisk, zeroEvents, type Slice } from './model';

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
        <strong>{tp + fp} reviews</strong> for 40 releases. Miss rate {fn}/
        {tp + fn} = {pct(fn / (tp + fn))}. False alarm rate {fp}/{fp + tn} ={' '}
        {pct(fp / (fp + tn))}.
      </Result>
    </Lab>
  );
}

function Calibration() {
  const [slice, setSlice] = useState<SliceLabel>('All');
  const key = slices[slice];
  const { calibrationError } = audit(key, 0.5);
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
        {audit(key, 0.5).bins.map((b) => (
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
        Mean absolute gap ·{' '}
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
        viewBox="0 0 335 202"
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
        <text x="32" y="15">
          Chance of zero failures
        </text>
        <path d="M32 24V152H312" fill="none" stroke="var(--muted)" />
        <text x="7" y="31">
          1
        </text>
        <text x="8" y="155">
          0
        </text>
        <path
          d={'M32 ' + y(0.05) + 'H312 M' + x(upper / max) + ' 24V152'}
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
          'Each row is a fresh chance to see a failure.'
        ) : (
          <>
            Ten copies stand or fall together. {n} rows give just {groups}{' '}
            independent {groups === 1 ? 'chance' : 'chances'}.
          </>
        )}{' '}
        The dot tests your risk. At the dashed crossing only 5 in 100 such runs
        would be clean.
      </p>
      <Result>
        At {risk}% risk, the chance of a clean run is (1 − {risk / 100})
        <sup>{groups}</sup> = <strong>{precise(none)}</strong>.<br />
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
        'A circuit test can explain a particular prediction. To measure how often the library hands out reserved books without approval, check actual releases against the ledger. A monitor gives each release a risk score and flags high scores for review.',
      tryThis:
        'Find the highest threshold that catches every violation. How many approved releases would a person have to check?',
      Lab: Threshold,
      caption:
        'A constructed audit of 40 releases. Scores are invented forecasts, not outputs of an AI judge. Changing the threshold reclassifies the same rows.',
      takeaway:
        'Passing a violation is a false negative. Flagging a legitimate release is a false positive. Lowering the threshold can catch more violations and also increase review work.',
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
        'The pooled forecast looks perfect because opposite errors cancel. Calibration in the pooled sample can hide large differences in the groups a decision affects.',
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
        'Coverage matters twice. We need cases from each relevant group and a credible estimate of how often each group will occur. More routine cases cannot fill a gap in disputed ones.',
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
        'Start a fresh evaluation with a fixed policy and a perfect ledger check. Imagine it finds no violations. Even with a 1% failure risk per independent request, a short test often sees none. How large a risk is still compatible with the result?',
      tryThis:
        'Compare 100 independent rows with ten copies of each of ten cases. Keep the proposed risk at 1%. Which test gives a tighter limit?',
      Lab: Uncertainty,
      caption:
        'Exact binomial calculation for a specified population and sample size. Copies repeat the same outcome. This is a separate hypothetical test, not the earlier 40 releases.',
      takeaway:
        'Evidence depends on the population, grader and independent opportunities to fail. No clean run certifies universal safety. If failures can still get through, where should scarce human checks go?',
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
