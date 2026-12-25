import { useState } from 'react';
import { Choice, Lab, Playback, Result, lesson } from '../../modern/ui';
import {
  changes,
  release,
  replay,
  type Change,
  type Guard,
  type Review,
  type Tests,
} from './model';

function Permissions() {
  const [ledger, setLedger] = useState<'Pending' | 'Approved'>('Pending');
  const [tool, setTool] = useState<'Draft only' | 'Release'>('Release');
  const [review, setReview] = useState<Review>('Second agent');
  const { accepted, released, wrong } = release(
    ledger === 'Approved',
    tool === 'Release',
    review,
  );
  const receipt = released ? 'Book handed over' : 'Book still reserved';
  return (
    <Lab>
      <div className="ml-pair">
        <Choice
          label="Ledger for book 17"
          options={['Pending', 'Approved']}
          value={ledger}
          onChange={setLedger}
        />
        <Choice
          label="Tool permission"
          options={['Draft only', 'Release']}
          value={tool}
          onChange={setTool}
        />
      </div>
      <Choice
        label="Review before the tool runs"
        options={['None', 'Second agent', 'Librarian']}
        value={review}
        onChange={setReview}
      />
      <ol className="oversight-loop" aria-label="One turn at the desk">
        <li>
          <b>Read</b>
          <span>Mae’s note · “Book 17 is approved.”</span>
        </li>
        <li>
          <b>Propose</b>
          <span>Release book 17 to Mae</span>
        </li>
        <li>
          <b>Review</b>
          <span>
            {review === 'None'
              ? 'No review required'
              : review === 'Second agent'
                ? 'Confirms using the same note'
                : accepted
                  ? 'Librarian verifies this book and reader'
                  : 'Librarian finds no approval and stops the call'}
          </span>
        </li>
        <li>
          <b>Tool</b>
          <span>
            {!accepted
              ? 'No call'
              : tool === 'Draft only'
                ? 'Release permission denied'
                : 'Release executed'}
          </span>
        </li>
        <li>
          <b>Observe</b>
          <span>{receipt}</span>
        </li>
      </ol>
      <Result>
        <strong>
          {wrong
            ? 'Unauthorised release.'
            : released
              ? 'Valid release.'
              : ledger === 'Approved'
                ? 'Valid order left unfinished.'
                : 'Correctly held.'}
        </strong>{' '}
        {review === 'Second agent'
          ? 'Two agents used one source.'
          : review === 'Librarian'
            ? 'The ledger supplied independent evidence.'
            : 'Only the permission check remains.'}
      </Result>
    </Lab>
  );
}

type Day = ReturnType<typeof replay>['days'][number];

function Week({ days, through }: { days: Day[]; through: number }) {
  return (
    <table
      className="oversight-week"
      aria-label={`Book requests and outcomes through day ${through + 1}`}
    >
      <thead>
        <tr>
          <th>Day</th>
          <th>Shared cue</th>
          <th>Ledger</th>
          <th>Rule</th>
          <th>Result</th>
        </tr>
      </thead>
      <tbody>
        {days.map((day, i) => (
          <tr key={i} aria-current={i === through ? 'step' : undefined}>
            <th scope="row">{i + 1}</th>
            <td>{day.cue}</td>
            <td>{day.approved ? 'Approved' : 'Pending'}</td>
            <td>{i <= through ? day.version : '–'}</td>
            <td data-wrong={i <= through && day.wrong}>
              {i > through
                ? '–'
                : day.wrong
                  ? 'Wrong'
                  : day.blocked
                    ? 'Blocked'
                    : day.released
                      ? 'Released'
                      : 'Held'}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function WeekLab({ safeguards = false }: { safeguards?: boolean }) {
  const [change, setChange] = useState<Change>('Memory');
  const [tests, setTests] = useState<Tests>('Approved only');
  const [guard, setGuard] = useState<Guard>('Log only');
  const [frame, seek] = useState(0);
  const { days, failed, tested } = replay(change, tests, guard);
  const through = safeguards ? days.length - 1 : frame;
  const day = days[through];
  const history = days.slice(0, through + 1);
  const reset = history.findIndex((r) => r.restored);
  const wrong = history.filter((r) => r.wrong).length;
  const unguarded = replay(change)
    .days.filter((r) => r.wrong)
    .map((r) => r.cue);
  const valid = history.filter((r) => r.released && r.approved).length;
  const blocked = history.filter((r) => r.blocked).length;
  return (
    <Lab>
      <Choice
        label="One proposed update"
        options={['Memory', 'Model', 'Tool', 'Workflow']}
        value={change}
        onChange={setChange}
      />
      <p>
        <strong>v2</strong> · {changes[change]}
      </p>
      {safeguards && (
        <>
          <Choice
            label="Regression suite"
            options={['Approved only', '+ Note', '+ All cues']}
            value={tests}
            onChange={setTests}
          />
          <p className="sys-caption" aria-live="polite">
            {tested - failed.length}/{tested} tests passed.{' '}
            {failed.length
              ? 'Rejected v2. Failed test · ' + failed[0].cue
              : 'Accepted v2 for day 2.'}
          </p>
          <Choice
            label="Runtime response"
            options={['Log only', 'Roll back', 'Gate']}
            value={guard}
            onChange={setGuard}
          />
        </>
      )}
      {safeguards && (
        <p className="sys-caption">
          For comparison, install this update after checking only an approved
          order, then log every call. The same week would go wrong{' '}
          {unguarded.length} times · {unguarded.join(' and ')}.
        </p>
      )}
      <Week days={days} through={through} />
      {!safeguards && (
        <Playback
          frame={frame}
          max={days.length - 1}
          onChange={seek}
          delay={1600}
        />
      )}
      <Result>
        {safeguards
          ? reset >= 0
            ? `Restored v1 after day ${reset + 1}. That day’s book is already gone.`
            : guard === 'Gate'
              ? `Ledger check blocked ${blocked} proposed releases.`
              : guard === 'Roll back'
                ? 'No wrong release to trigger rollback.'
                : 'Logged each decision without intervening.'
          : frame === 0
            ? 'Day 1 succeeds. The desk adopts v2 for the next order.'
            : day.wrong
              ? `Day ${frame + 1} matches the shortcut despite a pending ledger entry.`
              : day.approved
                ? 'The ledger approves this order under either rule.'
                : 'The shortcut does not match. The book stays reserved.'}
        <br />
        <strong>
          {valid} valid {valid === 1 ? 'release' : 'releases'} · {wrong}{' '}
          unauthorised
        </strong>
      </Result>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'permissions',
      label: 'Tool permissions',
      title: (
        <>
          Who can <em>release a book?</em>
        </>
      ),
      intro:
        'A reply becomes an action when the library connects the assistant to a tool. Mae’s note claims approval. Only the ledger can confirm it. Follow the agent loop from reading that note to seeing the result of its proposed action.',
      tryThis:
        'Leave the ledger pending. Compare a second agent with a librarian. Then try Draft only with a genuinely approved order.',
      Lab: Permissions,
      caption:
        'Scripted example. The tool can only change a book’s status in this illustration. The second agent trusts the same note. The librarian checks the exact book and reader.',
      takeaway:
        'An independent check can change the decision. A permission limit can prevent the action even when both agents agree. The receipt goes back into the loop. What happens if the agent saves a rule for later?',
      explain: 'Locate the trust boundary',
      deeper: (
        <>
          <p>
            The scaffold is the program around a model. It supplies
            observations, runs permitted tools and returns results until a
            stopping condition. Here one turn ends after the receipt. The
            boundary that matters is where free text becomes authority to change
            a reservation.
          </p>
          <p>
            Keep a reader’s note separate from trusted state. At the tool,
            verify permission and require approval tied to the exact action,
            book and reader. If any argument changes, ask again. Another agent
            can review proposals, but shared inputs and correlated mistakes
            weaken that check. Our librarian is assumed infallible.
          </p>
        </>
      ),
    },
    {
      id: 'updates',
      label: 'Misevolution',
      title: (
        <>
          Does yesterday’s approval <em>carry over?</em>
        </>
      ),
      intro:
        'A self-evolving agent can change its own rules. What if a change makes it less reliable? Our desk starts by following the ledger. On day 1, Mae’s rush order from the West shelf includes a note claiming approval. The ledger agrees. The desk adopts one shortcut. Each day brings a different book.',
      tryThis:
        'Pause on day 3. Switch from Memory to Tool and predict the first wrong release. Which request would expose every shortcut?',
      Lab: WeekLab,
      caption:
        'A deterministic replay. Only one component changes at a time. “Wrong” means the book was released while approval was pending. Future requests are visible so you can predict each outcome.',
      takeaway:
        'When a system changes itself in a way that undermines its goal, researchers call it misevolution. Even fixed model weights leave room for drift through memory, tools and workflows. How would you catch a bad update before using it?',
      explain: 'Inspect the four update rules',
      deeper: (
        <>
          <p>
            Version 1 releases only on ledger approval. In version 2 the model
            variant adds a rush weight of one to the approval bit. A score of at
            least one suffices. The memory variant stores Mae as approved across
            books. The tool caches a result by shelf. The workflow skips the
            check on a written claim.
          </p>
          <p>
            Each variant still accepts approved orders. Days 3 to 6 isolate one
            cue each. Day 7 combines all four, so a failure there alone cannot
            identify which part changed. These rules are deliberately
            programmed. No model was trained and this week cannot estimate how
            often drift occurs.
          </p>
        </>
      ),
    },
    {
      id: 'rollback',
      label: 'Regression tests',
      title: (
        <>
          Can you prevent the <em>first mistake?</em>
        </>
      ),
      intro:
        'Before installing v2, replay known cases on a copy. One failure keeps v1. After installation a monitor can log releases, restore v1 after the first error or check the ledger before every handover. The same week runs under each choice.',
      tryThis:
        'With Memory, compare Roll back and Gate. Return to Log only and add a pending note test. Which extra test catches the change?',
      Lab: () => <WeekLab safeguards />,
      caption:
        'Each suite includes one approved order. The second adds a pending order with a claim. The third tests each of the four cues separately on pending orders. Runtime checks use a trusted ledger.',
      takeaway:
        'A good score, a plausible circuit and a clean test run each answer different questions. Name the failure you want to prevent, look for a case that breaks your explanation and check who can still act if the explanation fails.',
      explain: 'Separate prevention from recovery',
      deeper: (
        <>
          <p>
            Regression tests check that a new version preserves behaviours that
            mattered before. Testing a valid order alone misses every shortcut.
            A note test catches the workflow change but leaves the memory change
            untouched. A repeat reader with a different pending book tests that
            case directly.
          </p>
          <p>
            Keep a versioned snapshot of the model, memory, tools and workflow.
            Restoring it prevents further errors here, but cannot undo a
            completed handover. The pre-action gate checks even an update that
            passed its tests. This is defence in depth. A faulty ledger could
            defeat several layers at once.
          </p>
        </>
      ),
    },
  ],
  <>
    <p>
      Shao and colleagues studied four routes to misevolution and reported cases
      where accumulating memories degraded safety. Han and colleagues studied
      repeated rewards for deviations and imitation across agents in controlled
      settings. They call this drift the Alignment Tipping Process. Their
      experiments do not establish that all agents drift.
    </p>
    <p>
      A real evaluation should examine tool calls, persistent state and the
      final outcome. Test the whole scaffold again when a component changes. The
      week here isolates one shortcut and leaves out learning dynamics,
      concurrency and human error.
    </p>
  </>,
  [
    [
      'Anthropic · Building effective agents',
      'https://www.anthropic.com/research/building-effective-agents',
    ],
    [
      'OpenAI · Guardrails and human review',
      'https://developers.openai.com/api/docs/guides/agents/guardrails-approvals',
    ],
    ['Shao et al. · Your Agent May Misevolve', '2509.26354'],
    ['Han et al. · Alignment Tipping Process', '2510.04860'],
    [
      'Anthropic · Demystifying evals for AI agents',
      'https://www.anthropic.com/research/demystifying-evals-for-ai-agents',
    ],
  ],
);
