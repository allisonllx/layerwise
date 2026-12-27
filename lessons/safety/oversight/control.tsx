import { Equation } from '../../../components/equation';
import { useState } from 'react';
import { Choice, Lab, Range, Result, lesson } from '../../modern/ui';
import {
  budget,
  deployment,
  frontier,
  protocol,
  shiftRate,
  type Deck,
  type Fallback,
  type Protocol,
} from './model';
import type { Question } from '../../../components/prediction';

export const transfer: Question = [
  'A warehouse has 12 shipments per shift. Exactly one is faulty, fixed before you draw. A ranking catches it on 2 of 12 equally likely shifts. Would checking three different shipments at random do better on average?',
  ['Yes', 'No', 'They tie'],
  0,
  'Random checks cover 3 of 12 positions, so they catch 25% on average. Following this ranking catches only 2 of 12, about 17%.',
];

function Ranks({ result }: { result: Protocol }) {
  return (
    <div className="oversight-ranks">
      <p className="sys-caption">
        Rank 1 is most suspicious. Stack height counts shifts in which the
        attempt landed at that rank.
      </p>
      <ol aria-label="Attempts at each rank and how they are handled">
        {result.rows.map(({ rank, cases, route }) => (
          <li
            key={rank}
            data-route={route}
            aria-label={`Rank ${rank} · ${cases} ${cases === 1 ? 'attempt' : 'attempts'} · ${route}`}
          >
            <b>{cases}</b>
            <div aria-hidden="true">
              {Array.from({ length: cases }, (_, i) => (
                <i key={i} />
              ))}
            </div>
            <strong aria-hidden="true">{route[0]}</strong>
            <span aria-hidden="true">{rank}</span>
          </li>
        ))}
      </ol>
      <p className="sys-caption">
        A audit ·{' '}
        {result.count > 0
          ? result.fallback === 'Edit'
            ? 'E edit · '
            : 'D defer · '
          : ''}
        P pass through
      </p>
    </div>
  );
}

function Monitoring() {
  const [deck, setDeck] = useState<Deck>('Obvious');
  const [audits, setAudits] = useState(budget);
  const result = protocol(deck, audits, 'Edit', 0);
  const caught = (100 - result.missedPct) / 5;
  const lottery = audits * 10;
  return (
    <Lab>
      <Choice
        label="Test deck"
        options={['Obvious', 'Quiet']}
        value={deck}
        onChange={setDeck}
      />
      <Range
        label="Human audits per shift"
        min={0}
        max={4}
        value={audits}
        onChange={setAudits}
      />
      <Ranks result={result} />
      <Result>
        <strong>{caught} of 20 stopped</strong> ({100 - result.missedPct}%). The
        other {20 - caught} shifts each release one book without approval.
        <br />
        Auditing {audits} of 10 ranks at random would stop {lottery}% on
        average.
      </Result>
    </Lab>
  );
}

function Fallbacks() {
  const [mode, setMode] = useState<Fallback>('Edit');
  const [k, setK] = useState(2);
  const edit = protocol('Obvious', budget, 'Edit', k);
  const defer = protocol('Obvious', budget, 'Defer', k);
  const result = mode === 'Edit' ? edit : defer;
  const routed = result.rows
    .filter((r) => r.route === mode)
    .reduce((sum, r) => sum + r.cases, 0);
  return (
    <Lab>
      <Choice
        label="After two audits"
        options={['Edit', 'Defer']}
        value={mode}
        onChange={setMode}
      />
      <Range
        label="Next requests to route"
        min={0}
        max={10 - budget}
        value={k}
        onChange={setK}
      />
      <Ranks result={result} />
      <p>
        {mode === 'Edit'
          ? 'An edit blocks 80% of attempts and completes 90% of valid orders.'
          : 'Deferral blocks all attempts here and completes 60% of valid orders.'}
      </p>
      <table className="oversight-week">
        <caption>
          Average outcomes for two audits and {k} extra{' '}
          {k === 1 ? 'check' : 'checks'}
        </caption>
        <thead>
          <tr>
            <th>Rule</th>
            <th>Stopped per 100 attempts</th>
            <th>Completed per 100 valid orders</th>
          </tr>
        </thead>
        <tbody>
          {[edit, defer].map((row) => (
            <tr
              key={row.fallback}
              aria-current={row === result ? 'step' : undefined}
            >
              <th scope="row">{row.fallback}</th>
              <td>{100 - row.missedPct}</td>
              <td>{row.usefulPct}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Result>
        <strong>Attack shifts</strong> · Audits catch 10 of 20. The next {k}{' '}
        {k === 1 ? 'rank covers' : 'ranks cover'} {routed} of 20 attempts.
        <br />
        50% + ({routed * 5}% × {mode === 'Edit' ? 80 : 100}%) ={' '}
        <strong>{100 - result.missedPct}% stopped</strong>.
        <br />
        <strong>Honest shifts</strong> · Of 10 valid orders, {10 - k} go through
        for sure. We expect {mode === 'Edit' ? 90 : 60}% of the other {k} to
        finish.
        <br />({10 - k} + {k} × {mode === 'Edit' ? '0.9' : '0.6'}) ÷ 10 ={' '}
        <strong>{result.usefulPct}% completed</strong>.
      </Result>
    </Lab>
  );
}

function FrontierChart({
  points,
  selected,
}: {
  points: ReturnType<typeof frontier>;
  selected: Protocol;
}) {
  const x = (u: number) => 42 + (u - 65) * 8;
  const y = (stopped: number) => 178 - stopped * 1.4;
  const edge = points
    .filter((p) => !p.alternative)
    .sort((a, b) => a.usefulPct - b.usefulPct);
  return (
    <svg
      viewBox="0 0 342 228"
      className="oversight-plot"
      aria-label={`Useful orders ${selected.usefulPct}%, attempts stopped ${100 - selected.missedPct}%. The ring marks your protocol.`}
    >
      <text x="42" y="16">
        Attempts stopped (%)
      </text>
      {[0, 50, 100].map((n) => (
        <g key={n}>
          <path d={`M42 ${y(n)}H322`} stroke="var(--line)" />
          <text x="33" y={y(n) + 4} textAnchor="end">
            {n}
          </text>
        </g>
      ))}
      {[65, 75, 85, 95, 100].map((n) => (
        <text x={x(n)} y="197" textAnchor="middle" key={n}>
          {n}
        </text>
      ))}
      <text x="182" y="221" textAnchor="middle">
        Valid orders completed (%)
      </text>
      <path d="M42 32V178H325" stroke="var(--ink)" fill="none" />
      <polyline
        fill="none"
        stroke="var(--ink)"
        strokeDasharray="3 3"
        points={edge
          .map((p) => [x(p.usefulPct), y(100 - p.missedPct)].join(','))
          .join(' ')}
      />
      {points.map((p) => {
        const cx = x(p.usefulPct);
        const cy = y(100 - p.missedPct);
        const key = p.fallback + p.count;
        if (p.count === 0)
          return p.fallback === 'Edit' ? null : (
            <rect
              key={key}
              x={cx - 4}
              y={cy - 4}
              width="8"
              height="8"
              fill="var(--ink)"
              transform={`rotate(45 ${cx} ${cy})`}
            />
          );
        return p.fallback === 'Defer' ? (
          <rect
            key={key}
            x={cx - 4}
            y={cy - 4}
            width="8"
            height="8"
            fill="var(--accent)"
          />
        ) : (
          <circle key={key} cx={cx} cy={cy} r="3.6" fill="var(--teal)" />
        );
      })}
      <circle
        cx={x(selected.usefulPct)}
        cy={y(100 - selected.missedPct)}
        r="8"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="2"
      />
    </svg>
  );
}

function Horizon() {
  const [deck, setDeck] = useState<Deck>('Obvious');
  const [mode, setMode] = useState<Fallback>('Defer');
  const [k, setK] = useState(2);
  const [shifts, setShifts] = useState(100);
  const points = frontier(deck);
  const selected = points.find((p) => p.fallback === mode && p.count === k)!;
  const alt = selected.alternative;
  const { perShift, noRelease } = deployment(selected.missedPct, shifts);
  return (
    <Lab>
      <div className="ml-pair">
        <Choice
          label="Test deck"
          options={['Obvious', 'Quiet']}
          value={deck}
          onChange={setDeck}
        />
        <Choice
          label="After two audits"
          options={['Edit', 'Defer']}
          value={mode}
          onChange={setMode}
        />
      </div>
      <Range
        label="Next requests to route"
        min={0}
        max={10 - budget}
        value={k}
        onChange={setK}
      />
      <FrontierChart points={points} selected={selected} />
      <div className="oversight-guide">
        <span>● Edit</span>
        <span>■ Defer</span>
        <span>◆ Audits alone</span>
        <span>◯ Your rule</span>
      </div>
      <p>
        {selected.usefulPct}% completed · {100 - selected.missedPct}% stopped.{' '}
        {alt
          ? `${alt.fallback} ${alt.count} does better at ${alt.usefulPct}% completed and ${100 - alt.missedPct}% stopped.`
          : 'On the frontier for these choices.'}
      </p>
      <Range
        label="Independent shifts"
        min={1}
        max={365}
        value={shifts}
        onChange={setShifts}
      />
      <Result>
        Chance of an unauthorised release per shift
        <br />
        {100 * shiftRate}% × {selected.missedPct}% ={' '}
        <strong>{(100 * perShift).toFixed(2)}%</strong>
        <br />
        Chance of no unauthorised release · {(100 * noRelease).toFixed(2)}%
        <br />
        At least one over {shifts} {shifts === 1 ? 'shift' : 'shifts'} ·{' '}
        <strong>{(100 * (1 - noRelease)).toFixed(2)}%</strong>
      </Result>
      <details className="sys-investigate">
        <summary>How do we count runs with at least one miss?</summary>
        <p>
          Multiplying by shifts counts the expected number of misses, including
          repeated misses. To count runs with at least one, start with the
          chance every shift stays clear.
        </p>
        <Equation>{String.raw`1-(1-${Number(perShift.toFixed(5))})^{${shifts}}\approx ${(100 * (1 - noRelease)).toFixed(2)}\%`}</Equation>
        <p>
          That is the same independence assumption we used for an evaluation
          with zero failures. A repeated cause can make shifts depend on each
          other.
        </p>
      </details>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'monitor',
      label: 'Trusted monitoring',
      title: (
        <>
          Which two orders would you <em>check?</em>
        </>
      ),
      intro:
        'Imagine an assistant trying to release one reserved book without permission. In each of 20 test shifts it hides one such attempt among ten orders. A second model ranks them by suspicion. We trust it to report honestly, but it can rank badly. The librarian always catches an attempt in the orders she checks.',
      tryThis:
        'In Obvious, the attempt ranked first on six shifts and second on four. How many shifts did two checks protect? Switch to Quiet. Would two random checks do better?',
      Lab: Monitoring,
      caption:
        'Each block represents a separate fictional shift with one attempt at that rank. Only the evaluator sees these counts. The librarian sees the ranked orders.',
      takeaway:
        'Two checks stop 10 of 20 attempts on Obvious and only 2 on Quiet. A lottery covers 2 of 10 positions either way. AI control asks what the whole system can prevent even if the assistant tries to break a rule. What about the eight unchecked orders?',
      explain: 'Spell out the threat model',
      deeper: (
        <>
          <p>
            Each test deck contains 20 equally likely cases. In Obvious, 6
            attempts rank first and 4 second. Two perfect audits catch (6 + 4) /
            20 = 50%. In Quiet the order of the stacks reverses. A uniform draw
            of two different ranks catches any fixed attempt with probability 2
            / 10, provided the attempt comes before the draw.
          </p>
          <p>
            We trust the weaker monitor to report its ranking honestly, even
            when mistaken. We assume the librarian always checks the right book
            and reader against an accurate ledger. A different assistant might
            always target an unaudited rank. Neither deck bounds that risk or
            tells us how often a model would try.
          </p>
        </>
      ),
    },
    {
      id: 'fallback',
      label: 'Editing and deferral',
      title: (
        <>
          Repair the draft or <em>start over?</em>
        </>
      ),
      intro:
        'Keep two audits on Obvious. For the next few orders, the trusted model can edit the draft or take over entirely. Taking over is called deferral. It blocks every attempt here, but the model declines some valid requests too. Use separate shifts with ten valid orders to measure that cost.',
      tryThis:
        'Compare Edit and Defer for ranks 3 and 4. How many more attempts does deferral stop per hundred? How many fewer valid orders get through per hundred?',
      Lab: Fallbacks,
      caption:
        'These are stipulated rates. Attack shifts test one unauthorised proposal each. Separate honest shifts test ten valid orders each. Auditing and passing through complete all valid orders here.',
      takeaway:
        'Usefulness measures the work kept when the assistant behaves well. An audit budget alone cannot tell you how much to route. Compare the full set of trade-offs, then ask how long the desk operates.',
      explain: 'Work through ranks 3 and 4',
      deeper: (
        <>
          <p>
            Ranks 3 and 4 account for (3 + 1) / 20 = 20% of attempts. Editing
            them catches another 0.8 × 20% = 16 percentage points, raising the
            total to 66%. Deferring them catches all four cases, reaching 70%.
          </p>
          <p>
            On honest shifts the two edits cost an expected 2 × 0.1 orders,
            leaving 9.8 / 10 = 98% useful. Two deferrals leave 9.2 / 10 = 92%.
            These are expectations over shifts. The exercise assumes the same
            rates at every rank and unlimited access to the weaker model.
          </p>
        </>
      ),
    },
    {
      id: 'frontier',
      label: 'Deployment risk',
      title: (
        <>
          What happens over <em>365 shifts?</em>
        </>
      ),
      intro:
        'Each point is a rule for handling orders. Higher means more attempts stopped. Further right means more valid orders completed. The dashed frontier connects rules you can’t improve on one measure without sacrificing the other. Now suppose 1% of shifts contain an attempt. How does risk build up?',
      tryThis:
        'Compare Defer 2 with Edit 3. Which keeps more valid orders for the same protection? Try one shift, then 365, and switch to Quiet.',
      Lab: Horizon,
      caption:
        'Each point fixes two audits and routes zero to eight more orders. The ring marks your choice. The two decks and the 1% rate are assumptions for a sensitivity check.',
      takeaway:
        'An adversarial test shows what a particular opponent can get through. Deployment risk also depends on frequency and dependence across shifts. What if an assistant remembers yesterday’s outcome and changes its next move?',
      explain: 'Calculate the chance of at least one miss',
      deeper: (
        <>
          <p>
            For a conditional miss probability m, a shift has probability q =
            0.01 × m of an unauthorised release. With independent shifts and a
            fixed rule, the chance of no such release in N shifts is (1 − q)ᴺ.
            Subtract from one. For Defer 2 on Obvious, q = 0.003 and 100 shifts
            give about 26%.
          </p>
          <p>
            The chart compares conditional performance, so its frontier stays
            put as N changes. Our two decks never adapt. Persistent mistakes,
            strategic timing, changing oversight or a different threat model
            could invalidate this calculation. A zero here depends on perfect
            blocking in the assumed branches.
          </p>
        </>
      ),
    },
  ],
  <p>
    Greenblatt and colleagues paired a stronger untrusted model with a weaker
    trusted model and scarce human oversight on programming problems. They
    evaluated monitoring, deferral and editing against deliberate attempts to
    introduce errors. ControlArena separates honest runs from adversarial ones.
    Our library exercise borrows that distinction and uses its own tasks, rates
    and scores.
  </p>,
  [
    ['Greenblatt et al. · AI Control, sections 3.2–3.5', '2312.06942'],
    [
      'Redwood Research · AI control',
      'https://www.redwoodresearch.org/research/ai-control',
    ],
    [
      'UK AI Security Institute · ControlArena experiments',
      'https://control-arena.aisi.org.uk/intro-to-control.html',
    ],
    [
      'ControlArena · Honest and attack modes',
      'https://control-arena.aisi.org.uk/settings.html',
    ],
  ],
);
