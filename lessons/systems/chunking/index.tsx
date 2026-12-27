import { useState } from 'react';
import { Range, Choice } from '../controls';
import type { SystemLesson } from '../types';
import type { Question } from '../../../components/prediction';
import { run, type Policy } from './model';

type Run = ReturnType<typeof run>;
function Trace({
  name,
  result,
  scale,
}: {
  name: string;
  result: Run;
  scale: number;
}) {
  const { calls, duration, ttft, gap } = result;
  const [chosen, choose] = useState(1);
  const number = Math.min(calls.length, chosen);
  const call = calls[number - 1];
  const previous =
    calls
      .slice(0, number - 1)
      .filter((c) => c.decode)
      .at(-1)?.end ?? 0;
  return (
    <div>
      <div className="chunking-key">
        <strong>{name}</strong>
        <span>
          {duration} ms · {calls.length} calls
        </span>
      </div>
      <div className="chunking-time">
        {calls.map((c, i) => (
          <div
            key={c.start}
            className="chunking-call"
            data-inspect={number === i + 1}
            style={{ width: ((c.end - c.start) / scale) * 100 + '%' }}
            title={c.start + '–' + c.end + ' ms'}
          >
            <span data-on={!!c.decode}>{c.decode ? '1' : ''}</span>
            <span data-on={!!c.prompt} data-first={c.first}>
              {c.prompt || ''}
            </span>
          </div>
        ))}
      </div>
      <div className="sys-caption">
        Your longest wait <strong>{gap} ms</strong> · ◆ Their first token{' '}
        <strong>{ttft} ms</strong>
      </div>
      <details className="chunking-inspector">
        <summary>Trace the calls · {name}</summary>
        <label>
          Inspect call{' '}
          <select
            aria-label={'Call in ' + name}
            value={number}
            onChange={(e) => choose(Number(e.target.value))}
          >
            {calls.map((c, i) => (
              <option value={i + 1} key={i}>
                {i + 1} · {c.start}–{c.end} ms
              </option>
            ))}
          </select>
        </label>
        <p>
          From {call.start} ms, add 2 ms of setup + {call.decode} decode +{' '}
          {call.prompt} prompt at 1 ms each. This call ends at{' '}
          <b>{call.end} ms</b>.
        </p>
        <p>
          {call.decode ? (
            <>
              Your reply advances. Since your previous token at {previous} ms
              you waited {call.end} − {previous} = {call.end - previous} ms.
            </>
          ) : previous && !calls.slice(number).some((c) => c.decode) ? (
            'Your reply is complete.'
          ) : (
            <>Your reply waits. Its last token arrived at {previous} ms.</>
          )}{' '}
          {call.first && (
            <>
              The final chunk delivers the other user’s first token at{' '}
              {call.end} ms.
            </>
          )}
        </p>
      </details>
    </div>
  );
}
function Stall() {
  const [tokens, setTokens] = useState(12);
  const whole = run(tokens, 4, 'Whole prompt');
  const mixed = run(tokens, 4, 'Decode first');
  const scale = Math.max(whole.duration, mixed.duration);
  return (
    <div className="sys-stack">
      <Range
        label="New prompt"
        min={2}
        max={18}
        step={2}
        value={tokens}
        onChange={setTokens}
        unit=" tokens"
      />
      <div className="sys-caption">
        Time → Each column lasts one model call. Each 1 on top adds a token to
        your reply. The bottom row counts how many tokens of the new prompt the
        server reads. ◆ marks their first output.
      </div>
      <Trace name="Whole prompt first" result={whole} scale={scale} />
      <Trace name="Mix in chunks" result={mixed} scale={scale} />
      <div className="sys-result">
        Mixing cuts the longest gap by {whole.gap - mixed.gap} ms. The new user
        waits {mixed.ttft - whole.ttft} ms longer for a first token.
        <p>
          Before mixing, you wait through {whole.calls[0].end} ms of prompt work
          and a 3 ms decode. With mixing, your first word arrives after{' '}
          {mixed.calls[0].end} ms. The prompt spans{' '}
          {mixed.calls.filter((call) => call.prompt > 0).length} calls.
        </p>
      </div>
      <p className="sys-caption">
        Simulated · 2 ms per call + 1 ms per input token. Mixed calls reserve
        one decode and take up to three prompt tokens. The final prompt call
        emits the first reply (◆).
      </p>
    </div>
  );
}
function Budget() {
  const [budget, setBudget] = useState(1);
  const [policy, setPolicy] = useState<Policy>('Decode first');
  const priority = run(12, budget, policy);
  const other: Policy =
    policy === 'Decode first' ? 'Prompt first' : 'Decode first';
  const alt = run(12, budget, other);
  const mixed = priority.calls.filter((c) => c.prompt && c.decode);
  const mixedCount = mixed.length;
  const first = mixed[0];
  const scale = Math.max(alt.duration, priority.duration);
  return (
    <div className="sys-stack">
      <Range
        label="Total tokens per call"
        min={1}
        max={13}
        value={budget}
        onChange={setBudget}
      />
      <Choice
        label="Inspect a policy"
        options={['Decode first', 'Prompt first']}
        value={policy}
        onChange={setPolicy}
      />
      <Trace name={policy} result={priority} scale={scale} />
      <p className="sys-caption">
        Each 1 on top delivers a live token at the right edge. Below, only the
        final prompt chunk (◆) delivers the new user’s first token. Width shows
        time.
      </p>
      <table className="chunking-table">
        <thead>
          <tr>
            <th>Policy</th>
            <th>
              Gap
              <br />
              (max)
            </th>
            <th>
              First
              <br />
              reply
            </th>
            <th>
              Output
              <br />
              tok/s
            </th>
          </tr>
        </thead>
        <tbody>
          {[priority, alt].map((r, i) => (
            <tr key={i}>
              <th>{i ? other : policy}</th>
              <td>{r.gap} ms</td>
              <td>{r.ttft} ms</td>
              <td>{Math.round(r.rate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="sys-result">
        {first && (
          <p>
            First mixed call · {first.decode} reply + {first.prompt} prompt at 1
            ms each, plus 2 ms to start = <b>{first.end - first.start} ms</b>.
          </p>
        )}
        {mixedCount} mixed {mixedCount === 1 ? 'call' : 'calls'}. Seven output
        tokens in {priority.duration} ms → {Math.round(priority.rate)} tokens/s.
      </div>
      <p className="sys-caption">
        Fixed 12-token prompt and six remaining decodes · same 2 ms per call + 1
        ms per input. Simulated rates rounded.
      </p>
    </div>
  );
}

export const transfer: Question = [
  'A server can take four input tokens per call. Two ongoing replies each use one slot every call. How many calls to finish a five-token prompt if replies always go first?',
  ['Two', 'Three', 'Five'],
  1,
  'Two prompt tokens fit alongside the replies. The chunks are 2, 2 and 1, so the new reader waits until call three. A call with spare budget can still advance each reply only once in ordinary decoding.',
];

const lesson: SystemLesson = {
  chapters: [
    {
      id: 'stall',
      label: 'Prefill interference',
      title: (
        <>
          Why did my reply <em>stop mid-sentence?</em>
        </>
      ),
      intro: (
        <>
          <p>
            You’ve just received a token and expect six more. Someone else sends
            a long prompt. Even if there’s room for both caches, you still have
            to share the GPU.
          </p>
          <p>
            The first schedule reads the entire new prompt before your next
            decode step. Your reply pauses. The second splits that initial work,
            called <b>prefill</b>, into chunks and fits one of your tokens into
            each call while you’re still waiting.
          </p>
          <p>
            Each chunk leaves its keys and values in the cache so the next chunk
            can use them.
          </p>
        </>
      ),
      tryThis:
        'Make the new prompt longer. Watch the first 1 in the top row and the diamond marking the other person’s first token.',
      Lab: Stall,
      takeaway:
        'Smaller chunks give the server more chances to continue your reply. The other person may wait longer because their prompt now takes several calls.',
      caption:
        'Both timelines start when the new prompt arrives. Times are simulated.',
      explain: 'How are the two waits measured?',
      next: 'Choose a token budget',
      deeper: (
        <>
          <p>
            The clock starts when the prompt arrives, just as an earlier token
            appears. The longest gap includes that first wait. The new user asks
            for only one output, emitted by the last prompt call. Each
            old-stream decode consumes one input and emits one output.
          </p>
          <p>
            This comparison changes both splitting and mixing. The whole prompt
            runs alone. Mixed execution shares a fixed call cost. Real
            efficiency also depends on attention over earlier chunks, kernel
            shapes and how much memory traffic can overlap computation.
          </p>
        </>
      ),
    },
    {
      id: 'budget',
      label: 'Token budgets',
      title: (
        <>
          Who gets the <em>last token</em> in the budget?
        </>
      ),
      intro: (
        <>
          <p>
            Keep the same two people. This time the new prompt has 12 tokens and
            you have six left to receive. You get to choose the{' '}
            <b>token budget</b>, the most input tokens the GPU may process per
            call.
          </p>
          <p>
            With decode first, continuing your reply uses one token from the
            budget. The prompt can use the rest. With prompt first, the new
            arrival can take the entire budget. At a budget of one, the two
            requests can’t share a call.
          </p>
        </>
      ),
      tryThis:
        'Can you keep your longest gap under 7 ms and give the other person a first token within 25 ms?',
      Lab: Budget,
      takeaway:
        'A smaller budget can shorten each call but force the server to make more calls. A budget of 13 fits the entire prompt and a decode step together. We still get just one new token for your reply per call.',
      caption:
        'The two policies share the same simulated workload and token budget.',
      explain: 'Which budget meets both deadlines?',
      deeper: (
        <>
          <p>
            At four inputs, each of four mixed calls spends 2 + 4 = 6 ms on one
            decode and three prompt tokens. The new reply arrives after 24 ms.
            Two more decodes at 3 ms each bring the total to 30 ms.
          </p>
          <p>
            vLLM documents decode priority with a shared{' '}
            <code>max_num_batched_tokens</code> budget. A busy system can have
            many decodes, more than one waiting prompt, limits on active
            sequences and KV memory constraints. A token budget alone cannot
            guarantee a latency target.
          </p>
        </>
      ),
    },
  ],
  sources: [
    ['Agrawal et al. · SARATHI', 'https://arxiv.org/abs/2308.16369'],
    ['Holmes et al. · Dynamic SplitFuse', 'https://arxiv.org/abs/2401.08671'],
    [
      'vLLM · Chunked prefill and performance tuning',
      'https://docs.vllm.ai/en/stable/configuration/optimization/#chunked-prefill',
    ],
  ],
};
export default lesson;
