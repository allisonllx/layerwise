/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import { Choice, Playback, Range } from '../controls';
import type { Story, SystemLesson } from '../types';
import type { Question } from '../../../components/prediction';
import {
  generation,
  prompt as opening,
  reply,
  footprint,
  budgetMiB,
  clock,
} from './model';

function Generation() {
  const [frame, seek] = useState(0);
  const { inputs, emitted } = generation(frame, true);
  return (
    <div className="sys-stack">
      <div className="inference-sentence">
        <strong>What the model sees on pass {frame + 1}</strong>
        <div>
          {inputs.map((word, i) => (
            <span key={i} data-latest={frame > 0 && i === inputs.length - 1}>
              {word}
            </span>
          ))}
        </div>
      </div>
      <div className="inference-pick">
        Next token <span>→</span>
        <b>{emitted}</b>
      </div>
      <Playback
        frame={frame}
        max={reply.length - 1}
        onChange={seek}
        delay={1850}
      />
      <div className="sys-result">
        <b>{frame ? 'Decode' : 'Prefill'}</b>
        <p>
          {frame === 0 ? (
            'The six prompt tokens give us our first prediction, “bank”.'
          ) : frame === reply.length - 1 ? (
            'The last pass uses “up” to predict the period. Our example ends here.'
          ) : (
            <>
              The model can now see “{inputs.at(-1)}”. It uses that longer
              sentence to predict “{emitted}”.
            </>
          )}
        </p>
      </div>
    </div>
  );
}

function Cache() {
  const [frame, seek] = useState(1);
  const [mode, choose] = useState<'Reuse KV' | 'Recompute'>('Recompute');
  const cached = mode === 'Reuse KV';
  const pass = generation(frame, cached);
  const other = generation(frame, !cached);
  const built = Array.from({ length: frame + 1 }, (_, i) =>
    i && cached ? 1 : opening.length + i,
  );
  return (
    <div className="sys-stack">
      <Choice
        label="What happens to earlier tokens?"
        options={['Recompute', 'Reuse KV'] as const}
        value={mode}
        onChange={choose}
      />
      <div className="inference-sequence">
        <strong>
          Pass {frame + 1} · {frame ? 'Decode' : 'Prefill'}
        </strong>
        <div className="inference-words">
          {pass.inputs.map((word, i) => (
            <span key={i} data-old={i < pass.reused}>
              {word}
              <small>{i < pass.reused ? 'read' : 'build'}</small>
            </span>
          ))}
        </div>
        <div className="inference-pick">
          Next token <span>→</span> <b>{pass.emitted}</b>
        </div>
      </div>
      <div className="sys-result">
        <strong>{pass.processed} positions built so far</strong> ·{' '}
        {other.processed} {cached ? 'without caching' : 'with caching'}
        <p>
          {pass.inputs.length - pass.reused} built this pass · {pass.stored}{' '}
          stored for reuse. The word “{pass.emitted}” is still a prediction. It
          gets a key and value only if we make another pass.
        </p>
      </div>
      <Playback
        frame={frame}
        max={reply.length - 1}
        onChange={seek}
        delay={1700}
      />
      <p className="sys-caption">
        Each “build” computes a key and value. Count only those positions across
        passes.{' '}
        <b>
          {built.join(' + ')} = {pass.processed}
        </b>
        . Rebuilding a position counts again. Reading a saved pair adds zero.
      </p>
    </div>
  );
}

function Memory() {
  const [tokens, setTokens] = useState(8192);
  const [heads, setHeads] = useState('8');

  const { usedMiB, remainingMiB, bytesPerToken } = footprint(
    tokens,
    Number(heads),
  );
  return (
    <div className="sys-stack">
      <Range
        label="Tokens in the conversation"
        min={1024}
        max={16384}
        step={1024}
        value={tokens}
        onChange={setTokens}
      />
      <Choice
        label="KV heads per layer"
        options={['1', '8', '32']}
        value={heads}
        onChange={setHeads}
      />
      <div className="inference-size">
        <div>
          <strong>{tokens.toLocaleString('en-US')} tokens</strong>
          <span>{bytesPerToken / 1024} KiB each</span>
        </div>
        <div className="inference-meter">
          {Array.from({ length: 16 }, (_, i) => (
            <span
              key={i}
              style={{
                backgroundSize:
                  Math.min(
                    100,
                    Math.max(0, ((16 * usedMiB) / budgetMiB - i) * 100),
                  ) + '% 100%',
              }}
            />
          ))}
        </div>
        <div>
          <span>0</span>
          <span>1 GiB budget</span>
        </div>
      </div>
      <div className="sys-result">
        <b>{usedMiB} MiB needed</b> ·{' '}
        {remainingMiB === 0
          ? 'Exact fit'
          : Math.abs(remainingMiB) +
            ' MiB ' +
            (remainingMiB < 0 ? 'over budget' : 'free')}
      </div>
      <p className="sys-caption">
        For the original {opening.length} words, the cache would use{' '}
        {(opening.length * bytesPerToken) / 1024} KiB. Each segment above holds
        64 MiB.
      </p>
      <p className="sys-caption">
        We chose 32 layers. Each KV head stores two lists (a key and a value),
        each with 128 numbers at two bytes apiece. A KiB is 1,024 bytes.
      </p>
      <p className="sys-caption">
        32 layers × 2 vectors × {heads} KV {heads === '1' ? 'head' : 'heads'} ×
        128 numbers × 2 bytes = {bytesPerToken.toLocaleString('en-US')} bytes
        per token.
      </p>
    </div>
  );
}

function Latency() {
  const [prompt, setPrompt] = useState(500);
  const [outputs, setOutputs] = useState(6);
  const [queue, setQueue] = useState(2);
  const [speed, setSpeed] = useState('200');
  const run = clock(prompt, outputs, queue, Number(speed));
  const scale = 40; // 1,000 positions at 100 TFLOP/s
  const pct = (t: number) => (100 * t) / 125 + '%';
  return (
    <div className="sys-stack">
      <Range
        label="Prompt tokens"
        min={50}
        max={1000}
        step={50}
        value={prompt}
        onChange={setPrompt}
      />
      <Choice
        label="Peak arithmetic (trillion operations/s)"
        options={['100', '200', '400']}
        value={speed}
        onChange={setSpeed}
      />
      <div className="inference-bounds">
        <strong>
          Prefill ·{' '}
          {run.computeMs === run.transferMs
            ? 'balanced'
            : run.computeMs > run.transferMs
              ? 'compute-bound'
              : 'memory-bound'}
        </strong>
        {[run.computeMs, run.transferMs].map((time, i) => (
          <div key={i}>
            <span>{i ? 'Read weights' : 'Arithmetic'}</span>
            <i style={{ width: (100 * time) / scale + '%' }} />
            {time} ms
          </div>
        ))}
      </div>
      <p className="sys-caption">
        Assume 4 GB of weights at 1 TB/s, or {run.transferMs} ms per read. Math
        and reads overlap, so we take the longer time. With {prompt} tokens we
        wait {run.prefillMs} ms for this pass.
      </p>
      <Range
        label="Queue delay"
        min={0}
        max={40}
        step={2}
        value={queue}
        onChange={setQueue}
        unit=" ms"
      />
      <Range
        label="Reply tokens"
        min={1}
        max={12}
        value={outputs}
        onChange={setOutputs}
      />
      <div>
        <strong>Arrival to last token · {run.duration} ms</strong>
        <div className="inference-time">
          <i style={{ width: pct(queue) }} />
          <i style={{ width: pct(run.prefillMs) }} />
          <i
            style={{
              width: pct(run.duration - run.ttft),
              background: 'var(--mint)',
            }}
          />
          {run.times.map((t, i) => (
            <span
              key={i}
              style={{ left: pct(t) }}
              title={'Token ' + (i + 1) + ' at ' + t + ' ms'}
            />
          ))}
        </div>
        <div className="sys-caption">
          Fixed 0–125 ms scale. Wait (grey) → prefill (accent) → decode (green).
          Each mark delivers one token.
        </div>
      </div>
      <div className="sys-result">
        <b>{run.ttft} ms to first token</b> ({queue} waiting + {run.prefillMs}{' '}
        prefill) ·{' '}
        {run.gap === null
          ? 'No gap yet'
          : run.gap.toFixed(1) + ' ms between tokens'}
        <p>
          {outputs} {outputs === 1 ? 'token' : 'tokens'} ÷{' '}
          {(run.duration / 1000).toFixed(4)} s = {run.rate.toFixed(1)} output
          tokens/s
        </p>
      </div>
      <details>
        <summary>Reconstruct the clock</summary>
        <p>
          One pass reads 2 billion weights at two bytes each. Reading 4 GB at 1
          TB/s takes {run.transferMs} ms. Each input uses roughly 4 billion
          operations, counting a multiply and an add per weight.
        </p>
        <p>
          At {speed} trillion operations per second, the arithmetic takes{' '}
          {prompt} × 4 ÷ {speed} = {run.computeMs} ms. We assume perfect
          overlap. The slower job sets the prefill time.
        </p>
        <p>
          First token at {queue} + {run.prefillMs} = {run.ttft} ms.{' '}
          {outputs === 1 ? (
            'With a one-token response we’re done.'
          ) : (
            <>
              Each later pass handles just one new input. Reading the weights
              again dominates, so we add {outputs - 1} × {run.gap} ms to reach{' '}
              {run.duration} ms.
            </>
          )}
        </p>
      </details>
    </div>
  );
}

export const story: Story = {
  title: (
    <>
      What can we do <em>in advance?</em>
    </>
  ),
  setup:
    'You send “We took the canoe to the”. The reply appears one word at a time. Suppose the next word could be “bank” or “lake”. Can we work out the word after it while we’re still deciding?',
  options: ['Yes, use the same prompt twice', 'Wait for the first word'],
  responses: [
    'The same prompt gives the same odds twice. For a continuation that depends on “bank”, we have to include “bank” in what the model reads.',
    'Right. “Bank” becomes part of the next question. We could guess both branches in advance, but we’d pay for one we don’t use.',
  ],
  Visual: ({ choice }) => (
    <div className="serve-letter">
      <small>You</small>
      <b>{opening.join(' ')} …</b>
      <small>Two possible replies · illustrative</small>
      {['bank', 'lake'].map((word, i) => (
        <div key={word}>
          <strong>{word}</strong> →{' '}
          <span>
            {choice === null
              ? '?'
              : choice === 0
                ? 'same prompt again'
                : i
                  ? 'for a swim'
                  : 'and tied it up'}
          </span>
        </div>
      ))}
    </div>
  ),
};

export const transfer: Question = [
  'A prompt has 20 tokens. You stop when the third reply token appears. With reuse, how many positions have keys and values now?',
  ['20', '22', '23'],
  1,
  'Prefill stored the 20 prompt positions and gave the first reply token. Two more passes processed the first and second reply tokens. The third has been chosen but hasn’t been fed back in.',
];

const lesson: SystemLesson = {
  chapters: [
    {
      id: 'generation',
      label: 'Prefill and decode',
      title: (
        <>
          What comes after <em>“bank”?</em>
        </>
      ),
      intro: (
        <>
          <p className="lead">
            You type “We took the canoe to the” and pause. The model suggests
            “bank”. We’ve scripted one possible reply so we can follow the work
            a server does. The tiny untrained Transformer in the earlier lesson
            would pick “cat”.
          </p>
          <p>
            A language model reads text in pieces called <b>tokens</b>. Here
            each word is one token. The model reads all six words together and
            predicts the seventh. That first pass is called <b>prefill</b>.
          </p>
          <p>
            To predict word eight, the model needs to know which word it just
            chose. So it feeds “bank” back in. Each pass that continues the
            reply this way is a <b>decode</b> step.
          </p>
        </>
      ),
      tryThis:
        'Step forward once. Where did “bank” move, and what does the model predict now?',
      Lab: Generation,
      takeaway:
        'Each prediction becomes part of the next input. That’s why this loop is called autoregressive generation.',
      next: 'Look for repeated work',
      caption:
        'We use a fixed reply and count each word and the final period as one token apiece.',
      explain: 'Does every word count as one token?',
      deeper: (
        <p>
          A tokenizer can split a word into several pieces. At each step a
          Transformer predicts probabilities for the next token, and a decoding
          rule picks one. See{' '}
          <a href="/transformer#prediction">how the model makes a prediction</a>
          .
        </p>
      ),
    },
    {
      id: 'cache',
      label: 'Reusing keys and values',
      title: (
        <>
          Do we have to read <em>all six words</em> again?
        </>
      ),
      intro: (
        <>
          <p>
            On the second pass, “bank” is the only new word. But to decide what
            comes next, the model still needs information about “canoe” and the
            other five words.
          </p>
          <p>
            Attention gives each token a <b>key</b> that helps later tokens find
            it and a <b>value</b> with information they can use. Earlier words
            can’t see “bank” when they’re processed, so adding it leaves their
            keys and values unchanged.
          </p>
          <p>
            We can save those pairs in memory. That’s the <b>KV cache</b>.
          </p>
        </>
      ),
      tryThis:
        'Switch from Recompute to Reuse KV on pass 2. Which word still needs a new key and value?',
      Lab: Cache,
      takeaway:
        'The model still consults the earlier words. Keeping their keys and values saves the work of building them again, at the cost of memory.',
      caption: 'This count tracks work across passes. It doesn’t measure time.',
      explain: 'How much work does the cache save?',
      next: 'Measure the cache',
      deeper: (
        <>
          <p>
            For P prompt tokens and R outputs, a cached run processes P + R − 1
            positions. Recomputing processes P, then P + 1, up to P + R − 1.
            These counts measure positions, not elapsed time. Even with caching,
            full attention reads a longer history on each pass.
          </p>
          <p>
            Why can’t we cache the attention weights too? The next word has a
            new query. Even when the old keys stay fixed, the query’s scores
            against them can change.
          </p>
        </>
      ),
    },
    {
      id: 'memory',
      label: 'KV cache growth',
      title: (
        <>
          How much space does a <em>conversation</em> take?
        </>
      ),
      intro: (
        <>
          <p>
            Caching six words is easy. Now imagine the conversation has grown to
            8,192 tokens. The graphics processor (GPU) runs the model. It has 1
            GiB of memory left for this conversation, enough for 1,024 MiB.
          </p>
          <p>
            Every attention layer keeps its own keys and values. Here the model
            has 32 attention heads, each looking for different clues. They can
            each store their own pair of lists per token, or several heads can
            share a pair.
          </p>
          <p>
            Sharing across groups of heads is called{' '}
            <b>grouped-query attention</b>. The KV head count tells you how many
            pairs to store per token in each layer.
          </p>
        </>
      ),
      tryThis:
        'Double the conversation to 16,384 tokens. Which of the three model designs still fits?',
      Lab: Memory,
      takeaway:
        'Twice as many tokens need twice the space. Sharing keys and values cuts the cost per token. The model’s architecture determines how much sharing is possible.',
      caption:
        'Only the cache counts toward this budget. The model weights have their own space.',
      explain: 'How do the bytes add up?',
      next: 'Time a reply',
      deeper: (
        <>
          <p>
            Here 1 KiB is 1,024 bytes, 1 MiB is 1,024 KiB and 1 GiB is 1,024
            MiB. At eight heads each position costs 128 KiB, so 8,192 positions
            exactly fill the budget. One KV head shared by all queries is called
            multi-query attention. See{' '}
            <a href="/modern/cache#groups">which queries share each pair</a>.
          </p>
          <p>
            The counter measures the live payload of one sequence with 16-bit
            entries. We exclude weights, temporary buffers and unused allocated
            space. A serving engine also has to decide{' '}
            <a href="/systems/paging">where entries go</a>.
          </p>
        </>
      ),
    },
    {
      id: 'latency',
      label: 'Latency and throughput',
      title: (
        <>
          Why does the <em>first token</em> take longer?
        </>
      ),
      intro: (
        <>
          <p>
            Even when the cache fits, the GPU needs to read the model’s learned
            numbers, or <b>weights</b>, on every pass. Let’s time a 500-token
            prompt and a six-token reply.
          </p>
          <p>
            In this example it takes 4 ms to read the weights. At the starting
            speed, the arithmetic for 500 tokens takes 10 ms. It sets the pace
            for prefill. We call this <b>compute-bound</b>. During decode, math
            for one token finishes first. The GPU has to wait for the weights,
            so this pass is <b>memory-bound</b>.
          </p>
        </>
      ),
      tryThis:
        'Change the speed from 200 to 400. Compare the wait for the first token with the gaps between later ones.',
      Lab: Latency,
      takeaway:
        'The first wait includes time in the queue. Faster arithmetic can shorten prefill, but each decode pass here still needs the same 4 ms read. Could several replies share that read?',
      caption: 'These times come from a simplified model of a single GPU.',
      explain: 'Where do the 4 ms and the token rate come from?',
      deeper: (
        <>
          <p>
            Time to first token (TTFT) includes the queue delay and prefill.
            Inter-token latency (ITL) measures the gaps after that. Throughput
            here counts the reply tokens per second from submission to final
            delivery.
          </p>
          <p>
            Two billion weights at two bytes each make 4 GB. At 1 TB/s, reading
            them once takes 4 ms. Each pass also performs one multiply and one
            add per weight per input position. At 200 trillion operations per
            second, 500 positions require 10 ms of math. We assume perfect
            overlap and take the longer of math and memory time.
          </p>
          <p>
            This lower bound models only dense layers. It omits KV traffic,
            attention, launch overhead, sampling, tokenization and network time.
            Queue delay is an input. Real decode gaps can grow with context.
            Here one token arrives per emission, and the rate spans submission
            to final delivery for one request.
          </p>
        </>
      ),
    },
  ],
  sources: [
    [
      'Hugging Face Transformers · How caching works',
      'https://huggingface.co/docs/transformers/en/cache_explanation',
    ],
    ['Kwon et al. · PagedAttention, §2', 'https://arxiv.org/abs/2309.06180'],
    [
      'Ainslie et al. · Grouped-query attention',
      'https://arxiv.org/abs/2305.13245',
    ],
    [
      'Pope et al. · Efficiently Scaling Transformer Inference',
      'https://arxiv.org/abs/2211.05102',
    ],
    [
      'NVIDIA · LLM benchmarking metrics',
      'https://docs.nvidia.com/nim/benchmarking/llm/metrics',
    ],
  ],
};
export default lesson;
