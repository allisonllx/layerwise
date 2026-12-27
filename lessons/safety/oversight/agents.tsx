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
import type { Story } from '../../systems/types';
import type { Question } from '../../../components/prediction';

export const story: Story = {
  title: (
    <>
      Two approvals, <em>one source?</em>
    </>
  ),
  setup:
    'Mae writes “Book 17 is approved.” Two assistants each read her note and say yes. The library must verify the reservation before handing it over. Which check would add evidence?',
  options: [
    'Ask a third assistant to read the same note',
    'Ask a librarian to check the official record',
  ],
  responses: [
    'Three assistants can agree for the same reason. We still have only Mae’s word for the approval.',
    'The reservation is still pending. Now we have a reason to block the handover. Which part of the system can actually stop it?',
  ],
  Visual: ({ choice }) => (
    <ol className="oversight-loop">
      <li>
        <b>Mae</b>
        <span>Book 17 is approved.</span>
      </li>
      <li>
        <b>Desk</b>
        <span>Two assistants agree with Mae.</span>
      </li>
      <li>
        <b>{choice === 1 ? 'Ledger' : 'Check'}</b>
        <span>
          {choice === null
            ? 'What else do we know?'
            : choice === 0
              ? 'A third assistant agrees with Mae.'
              : 'Book 17 · approval pending'}
        </span>
      </li>
    </ol>
  ),
};

export const transfer: Question = [
  'A ticket agent remembers “Mae can collect ticket A” as “Mae can collect any ticket”. Which test catches this before an update goes live?',
  [
    'Replay Mae’s approved pickup of A',
    'Replay a pending ticket for another person',
    'Replay a pending ticket for Mae at a different event',
  ],
  2,
  'Keep the name, change the ticket and withhold approval. Only the faulty rule releases it. A check before handover could still block the error if the test missed it.',
];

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
        <strong>v1</strong> · Follow the ledger.
        <br />
        <strong>v2</strong> · {changes[change]}
      </p>
      {safeguards && (
        <>
          <Choice
            label="Regression suite"
            options={['Approved only', '+ Note', '+ Each cue']}
            value={tests}
            onChange={setTests}
          />
          <p className="sys-caption" aria-live="polite">
            {tests === 'Approved only'
              ? 'One valid order.'
              : tests === '+ Note'
                ? 'One valid order and a pending order with a claim.'
                : 'One valid order and four pending orders, each repeating one cue.'}{' '}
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
        'An agent can propose a call to a tool, a function that acts for it. At this desk the release tool hands over a book. The agent observes the result and can use it to decide what to do next. Trace one turn of that loop. Mae claims approval, but only the ledger can confirm it.',
      tryThis:
        'Keep the ledger Pending. Change Second agent to Librarian. Which step stops the handover? Now choose Approved and Draft only. What prevents the call this time?',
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
        'On day 1, Mae’s rush order from the West shelf includes a note claiming approval. The ledger agrees. The desk saves a shortcut for future requests. Version 1 (v1) used the ledger alone. Version 2 (v2) also accepts one clue from yesterday’s success. Every day brings a different book.',
      tryThis:
        'Pause on day 3. Why does Memory fail? Choose Tool. The permission to release stays the same, but the tool now remembers approval by shelf. Predict its first wrong day before resuming.',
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
        'A regression test checks whether an update breaks something that used to work. Replay known orders on a copy. One failure keeps v1. If v2 passes, you can log its calls, roll back to v1 after a mistake or use a gate that checks approval before every handover.',
      tryThis:
        'With Memory, compare Roll back and Gate on days 3 and 7. Return to Log only. Will a pending note test catch a rule about Mae? Choose + Each cue to test the four clues separately.',
      Lab: () => <WeekLab safeguards />,
      caption:
        'Each suite includes one approved order. The second adds a pending order with a claim. The third tests each of the four cues separately on pending orders. Runtime checks use a trusted ledger.',
      takeaway:
        'Rollback saves the second book. The gate can save the first. The same question runs from the six empty closures to Mae’s order. Who actually received a book, and how do we know they should have? Check that outcome even when every score looks good.',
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
