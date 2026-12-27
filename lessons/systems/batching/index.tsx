import { useState } from 'react';
import { Playback, Range } from '../controls';
import type { Story, SystemLesson } from '../types';
import type { Question } from '../../../components/prediction';
import { schedule, line, workload, pace, type Job, type Policy } from './model';

function Race({ jobs, bypass = false }: { jobs: Job[]; bypass?: boolean }) {
  const [frame, seek] = useState(0);
  const modes: Policy[] = bypass
    ? ['Continuous', 'Backfill']
    : ['Static', 'Continuous'];
  const runs = modes.map((mode) => schedule(jobs, mode));
  const demand = jobs.reduce((total, j) => total + j.tokens, 0);
  const width = Math.max(...runs.map((r) => r.steps.length));
  return (
    <div className="sys-stack">
      <p className="sys-caption">
        {bypass
          ? 'KV units / decode tokens, all ready at t = 0'
          : 'Reply length when each request joins'}{' '}
        ·{' '}
        {jobs
          .map((j) => j.id + ' ' + (bypass ? j.memory + '/' : '') + j.tokens)
          .join(' · ')}
      </p>
      <p className="sys-caption">
        The highlighted column shows who runs now. The totals count the whole
        schedule. Each has {demand} words to deliver.
      </p>
      {runs.map(({ steps, start, idle }, r) => {
        const step = steps[frame];
        const nextJob = jobs.find((j) => j.id === step?.queue[0]);
        const hole = step?.lanes.includes(null);
        const blocked = hole && nextJob;
        return (
          <div className="batching-run" key={modes[r]}>
            <div className="batching-summary">
              <strong>
                {bypass ? (r ? 'Allow bypass' : 'Strict order') : modes[r]}
              </strong>
              <span>
                {steps.length} ticks · {idle} idle{' '}
                {idle === 1 ? 'slot' : 'slots'}
              </span>
            </div>
            {[0, 1].map((lane) => (
              <div
                className="batching-lane"
                key={lane}
                aria-label={
                  'Slot ' +
                  (lane + 1) +
                  ' by tick · ' +
                  steps.map((s) => s.lanes[lane] ?? 'idle').join(', ')
                }
              >
                {Array.from({ length: width }, (_, i) => {
                  const id = steps[i]?.lanes[lane];
                  return (
                    <span
                      key={i}
                      data-job={id}
                      data-focus={!!step && i === frame}
                      title={'t = ' + i}
                    >
                      {id ?? (steps[i] ? '·' : '')}
                    </span>
                  );
                })}
              </div>
            ))}
            <div className="sys-caption">
              t = {frame} ·{' '}
              {step ? (
                <>
                  Waiting {step.queue.join(', ') || '—'} ·{' '}
                  {bypass ? step.free + ' KV free · ' : ''}Finishing{' '}
                  {step.ending.join(', ') || '—'}
                  {blocked ? (
                    <div>
                      {bypass ? (
                        <>
                          {blocked.id} needs {blocked.memory} KV units. Only{' '}
                          {step.free} remain.
                          {!r &&
                            step.queue.length > 1 &&
                            ' C would fit, but B is ahead of it.'}
                        </>
                      ) : (
                        <>
                          The static batch is still running. {blocked.id} must
                          wait for the other slot to finish.
                        </>
                      )}
                    </div>
                  ) : (
                    hole && <div>No request is waiting to fill the gap.</div>
                  )}
                </>
              ) : (
                'All done'
              )}
            </div>
            {bypass && (
              <div>
                Starts at t = {start.B} for B, t = {start.C} for C
              </div>
            )}
          </div>
        );
      })}
      <Playback frame={frame} max={width - 1} onChange={seek} />
      <div className="sys-result">
        {bypass ? (
          <>
            Bypassing saves C {runs[0].start.C - runs[1].start.C} ticks. B waits{' '}
            {runs[1].start.B - runs[0].start.B} extra.{' '}
            {runs[1].start.B === runs[0].start.B
              ? 'C releases its memory by the time A finishes.'
              : 'After A finishes, C still holds two units. B needs three and only two are free.'}
          </>
        ) : (
          <>
            C’s wait in ticks · {runs[0].start.C - jobs[2].arrival} in static
            and {runs[1].start.C - jobs[2].arrival} in continuous batching.
          </>
        )}
      </div>
      <p className="sys-caption">
        Full simulated runs. Each column is one tick, starting at 0. A letter
        emits one token at tick end. A dot marks an unused slot. Blank space is
        time after a run ends.
      </p>
      <details>
        <summary>Count the idle slots and {bypass ? 'B' : 'C'}’s wait</summary>
        <p>
          Each run emits {jobs.map((j) => j.tokens).join(' + ')} = {demand}{' '}
          tokens. Each tick has two places to emit one. Subtract the letters
          from the available places to count the dots.
        </p>
        {runs.map(({ steps, idle, start }, i) => (
          <p key={i}>
            <b>{bypass ? (i ? 'Allow bypass' : 'Strict order') : modes[i]}</b> ·
            2 × {steps.length} − {demand} = {idle} idle.{' '}
            {bypass
              ? `B arrives at ${jobs[1].arrival} and starts at ${start.B}. Wait = ${start.B - jobs[1].arrival} ticks.`
              : `C arrives at ${jobs[2].arrival} and starts at ${start.C}. Wait = ${start.C - jobs[2].arrival} ticks.`}
          </p>
        ))}
      </details>
    </div>
  );
}

function Slots() {
  const [length, setLength] = useState(6);
  const [arrival, setArrival] = useState(2);
  return (
    <div className="sys-stack">
      <Range
        label="A’s length"
        min={2}
        max={8}
        value={length}
        onChange={setLength}
        unit={length === 1 ? ' token' : ' tokens'}
      />
      <Range
        label="C and D arrive at t ="
        min={0}
        max={6}
        value={arrival}
        onChange={setArrival}
      />
      <Race jobs={workload(length, arrival)} key={length + '-' + arrival} />
    </div>
  );
}
function Queue() {
  const [length, setLength] = useState(5);
  return (
    <div className="sys-stack">
      <Range
        label="C’s length"
        min={1}
        max={7}
        value={length}
        onChange={setLength}
        unit={length === 1 ? ' token' : ' tokens'}
      />
      <Race jobs={line(length)} bypass key={length} />
    </div>
  );
}
function Width() {
  const [n, setN] = useState(1);
  const { rate, gap } = pace(n);
  return (
    <div className="sys-stack">
      <Range label="Active streams" min={1} max={8} value={n} onChange={setN} />
      <div>
        <strong>Time for one decode step</strong>
        <div className="batching-cost">
          <b>4 ms</b>
          {Array.from({ length: n }, (_, i) => (
            <span key={i}>1</span>
          ))}
        </div>
        <p className="sys-caption">Shared work plus 1 ms per stream</p>
      </div>
      {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <div key={i} className="batching-bars" data-focus={i === n}>
          <b>×{i}</b>
          <div>
            <div style={{ width: (pace(i).rate / pace(8).rate) * 100 + '%' }} />
          </div>
          <span>{Math.round(pace(i).rate)} tok/s</span>
          <span>{pace(i).gap} ms</span>
        </div>
      ))}
      <div className="sys-result">
        {n} {n === 1 ? 'token' : 'tokens'} every {gap} ms → {Math.round(rate)}{' '}
        tokens/s overall. Each stream sees {Math.round(1000 / gap)} tokens/s.
      </div>
      <p className="sys-caption">
        One stream receives one token per step, so it gets 1,000 ÷ {gap} ≈{' '}
        {Math.round(1000 / gap)} tokens/s. The whole batch delivers {n} per
        step. These are rounded estimates for steady traffic.
      </p>
    </div>
  );
}

export const story: Story = {
  title: (
    <>
      Who gets <em>the empty seat?</em>
    </>
  ),
  setup:
    'A server can write one word for each of two people per tick. A wants six words. B needs only two. Just as B finishes, C and D join the queue. What should we do with B’s slot?',
  options: ['Leave it empty until A finishes', 'Give it to C immediately'],
  responses: [
    'A keeps getting one word per tick. B’s empty lane can’t write a second word for A because that word depends on the first. C waits four extra ticks.',
    'C can make progress while A keeps the same pace. This assumes adding a request costs no time and both requests fit in memory.',
  ],
  Visual: ({ choice }) => {
    const run = schedule(
      workload(6, 2),
      choice === 1 ? 'Continuous' : 'Static',
    );
    return (
      <div className="serve-letter">
        <small>One column per tick · each letter is one word</small>
        {[0, 1].map((i) => (
          <div key={i} className="serve-slots">
            {run.steps.slice(0, choice === null ? 2 : 6).map((step, t) => (
              <span key={t} data-wait={step.lanes[i] === null}>
                {step.lanes[i] ?? '–'}
              </span>
            ))}
            {choice === null && <span>?</span>}
          </div>
        ))}
        <b>
          {choice === null
            ? 'C and D arrive now'
            : 'C starts at tick ' + run.start.C}
        </b>
      </div>
    );
  },
};

export const transfer: Question = [
  'A call costs 4 ms plus 1 ms per active stream. Can two people both receive a token every 5 ms if they share each call?',
  ['Yes, the work is shared', 'No, they each wait 6 ms'],
  1,
  'Together they get two tokens every 6 ms, about 333 per second. Alone each could get one every 5 ms. A higher combined rate can still mean a longer individual wait.',
];

const lesson: SystemLesson = {
  chapters: [
    {
      id: 'slots',
      label: 'Static vs continuous batching',
      title: (
        <>
          Can someone else use <em>B’s slot?</em>
        </>
      ),
      intro: (
        <>
          <p>
            Two people are waiting for replies, A and B. Both prompts have been
            processed. The server can read the weights once and work on both
            replies in a single call. That group of requests is a <b>batch</b>.
          </p>
          <p>
            Each row is a slot for one reply. Every tick, the server generates
            one token in each occupied slot. B needs two more tokens. A starts
            out needing six.
          </p>
          <p>
            A static batch keeps its original members until everyone finishes.
            With continuous batching, the server can fill a free slot before the
            very next call.
          </p>
        </>
      ),
      tryThis:
        'Step to t = 2, when C and D arrive. Look at the space after B. Then shorten A to two tokens.',
      Lab: Slots,
      takeaway:
        'The empty squares after B are chances to serve C. They only help if someone is waiting and there’s enough memory to let them in.',
      caption:
        'Both schedules get the same arrivals. Each column is one simulated call.',
      explain: 'How do the two schedules count idle time?',
      next: 'Add a memory limit',
      deeper: (
        <>
          <p>
            A and B arrive at time zero. C and D enter this decode queue
            together, in that order. Each run admits as many as fit, without
            waiting to form a bigger batch. We record completions immediately,
            even under static batching.
          </p>
          <p>
            Idle slots count dots through each run’s own finish, including quiet
            periods. These are unused opportunities under a fixed tick cost.
            Real calls vary with batch size and context. Orca also distinguishes
            operations that can be grouped from attention over different
            histories.
          </p>
        </>
      ),
    },
    {
      id: 'queue',
      label: 'Head-of-line blocking',
      title: (
        <>
          Why is a slot <em>still empty?</em>
        </>
      ),
      intro: (
        <>
          <p>
            Try a new queue with three requests and the same two slots. This
            time the server has just four units of memory for keys and values.
            Each request holds its share until it finishes.
          </p>
          <p>
            A takes two units. B is next and needs three, so it has to wait. C
            only needs two, but a strict queue makes it wait behind B. That’s{' '}
            <b>head-of-line blocking</b>.
          </p>
          <p>
            The second schedule lets C go ahead. Whether that costs B any time
            depends on how long C stays.
          </p>
        </>
      ),
      tryThis:
        'Set C’s length to two tokens, then seven. Check when B starts in each schedule.',
      Lab: Queue,
      takeaway:
        'If C finishes before A, B loses nothing. If C outlasts A, B has to wait for C’s memory too.',
      caption:
        'The two schedules start with the same queue and four units of memory.',
      explain: 'Could a request wait forever?',
      next: 'Try a wider batch',
      deeper: (
        <>
          <p>
            Both replays scan A, B, C in arrival order. Strict order stops at
            the first request that cannot fit. Bypass takes the first one that
            fits. Repeated bypass could starve a large job. A scheduler might
            reserve a future slot or raise priority with age.
          </p>
          <p>
            Reservations are fixed upper bounds for this example. Paged KV
            caches can grow on demand, shifting the problem toward predicting
            future growth and handling memory pressure after admission.
          </p>
        </>
      ),
    },
    {
      id: 'width',
      label: 'Latency vs throughput',
      title: (
        <>
          How many people can we serve <em>at once?</em>
        </>
      ),
      intro: (
        <>
          <p>
            So far we’ve counted empty slots and treated every tick as equally
            long. Now assume there’s plenty of memory and a queue long enough to
            keep every slot full. What happens if we add more slots?
          </p>
          <p>
            The server spends 4 ms on work the whole batch shares, plus 1 ms per
            reply. Each person gets one token when that call ends.
          </p>
          <p>
            The time between tokens is one person’s <b>inter-token latency</b>.
            The total number of tokens everyone gets per second is the server’s{' '}
            <b>throughput</b>.
          </p>
        </>
      ),
      tryThis:
        'Keep the gap at or below 8 ms. How many streams give the highest throughput within that limit?',
      Lab: Width,
      takeaway:
        'Adding a stream spreads the shared cost across more people, but everyone waits through the extra millisecond. How many streams fit also depends on where we put their caches.',
      caption: 'The time per call is an estimate for this example.',
      explain: 'How do I read the two rates?',
      deeper: (
        <>
          <p>
            Four streams deliver 500 tokens/s in total with an 8 ms gap. A fifth
            lifts the total but makes each user wait 9 ms. Divide the active
            count by the step duration in seconds for aggregate throughput.
            Divide one by that same duration for an individual stream. With
            equal, uninterrupted streams each gets an equal share.
          </p>
          <p>
            This steady-state calculation excludes arrivals, queueing, prefill
            and memory limits. Real kernels may have nearly flat cost at small
            widths or slow sharply under resource pressure. Test actual prompt
            lengths and tail latencies before setting an admission limit.
          </p>
        </>
      ),
    },
  ],
  sources: [
    [
      'Yu et al. · Orca, iteration-level scheduling',
      'https://www.usenix.org/conference/osdi22/presentation/yu',
    ],
    [
      'Kwon et al. · PagedAttention and KV memory',
      'https://arxiv.org/abs/2309.06180',
    ],
    [
      'Holmes et al. · DeepSpeed-FastGen, latency and throughput',
      'https://arxiv.org/abs/2401.08671',
    ],
  ],
};
export default lesson;
