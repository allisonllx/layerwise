import { Equation } from '../../../components/equation';
import { useState } from 'react';
import { Choice, Range, Playback } from '../controls';
import type { SystemLesson } from '../types';
import type { Question } from '../../../components/prediction';
import { handoff, pipeline, pipelineCuts, placement, route } from './model';

const letters = 'ABCDEF';

function Placement() {
  const [jobs, setJobs] = useState(1);
  const [link, setLink] = useState(10);
  const { replicas, shards, exchange } = placement(jobs, link);
  const duration = Math.max(replicas, shards);
  return (
    <div className="sys-stack">
      <Choice
        label="Independent jobs"
        value={String(jobs)}
        options={['1', '2', '3', '4']}
        onChange={(v) => setJobs(Number(v))}
      />
      <Range
        label="Link per direction"
        min={1}
        max={40}
        value={link}
        unit=" GB/s"
        onChange={setLink}
      />
      {[false, true].map((sharded) => (
        <div key={Number(sharded)}>
          <b>
            {sharded ? 'Tensor · two halves' : 'Data · two copies'} ·{' '}
            {(sharded ? shards : replicas).toFixed(2)} ms
          </b>
          {[0, 1].map((rank) => (
            <div className="distributed-lane" key={rank}>
              GPU {rank}
              <div className="distributed-line">
                {Array.from(
                  { length: jobs },
                  (_, i) =>
                    (sharded || i % 2 === rank) && (
                      <span
                        className="distributed-group"
                        key={i}
                        style={{
                          width:
                            (100 * (sharded ? 4 + exchange : 8)) / duration +
                            '%',
                        }}
                      >
                        <span style={{ flex: sharded ? 4 : 8 }}>
                          {letters[i]}
                        </span>
                        {sharded && <i style={{ flex: exchange }} />}
                      </span>
                    ),
                )}
              </div>
            </div>
          ))}
        </div>
      ))}
      <div className="sys-caption">
        Letters are jobs. Each stripe moves 8 MB in both directions at once. At{' '}
        {link} GB/s per direction that costs 8 ÷ {link} + 0.1 ms of setup ={' '}
        {exchange.toFixed(2)} ms per job.
      </div>
      <div className="sys-result">
        Two copies finish all jobs{' '}
        <b>
          {Math.abs(replicas - shards).toFixed(2)} ms{' '}
          {replicas < shards ? 'earlier' : 'later'}
        </b>{' '}
        than two halves in this model.
      </div>
      <details>
        <summary>Read the striped part of each job</summary>
        <p>
          Both devices send 8 MB at once. At {link} GB/s each direction moves{' '}
          {link} MB per millisecond. Add startup to get 0.1 + 8 ÷ {link} ≈{' '}
          {exchange.toFixed(2)} ms for the exchange.
        </p>
        <p>
          Two halves handle one job at a time. We pay for {jobs} × (4 +{' '}
          {exchange.toFixed(2)}) ≈ {shards.toFixed(2)} ms. Two copies handle up
          to two jobs at once. They take {Math.ceil(jobs / 2)} × 8 = {replicas}{' '}
          ms.
        </p>
      </details>
    </div>
  );
}

function Partition() {
  const [cut, setCut] = useState(3);
  const [link, setLink] = useState(2);
  const [batches, setBatches] = useState(4);
  const [compute, setCompute] = useState(2);
  const plans = pipelineCuts(batches, link, compute);
  const selected = plans[cut - 1];
  const best = Math.min(...plans.map((plan) => plan.finish));
  const fastest = plans.filter((plan) => Math.abs(plan.finish - best) < 1e-8);
  const optimal = fastest.includes(selected);

  return (
    <details className="sys-investigate">
      <summary>Can an uneven split finish sooner?</summary>
      <div className="sys-stack distributed-split">
        <p>
          In this separate example, split six layers between two GPUs. Each
          layer takes the same time, but where you split changes how much data
          GPU 0 sends to GPU 1. We call these intermediate values{' '}
          <b>activations</b>.
        </p>
        <div className="distributed-knobs">
          <Range
            label="Microbatches to send"
            min={1}
            max={6}
            value={batches}
            onChange={setBatches}
          />
          <Range
            label="Time per layer"
            min={1}
            max={4}
            value={compute}
            unit=" ms"
            onChange={setCompute}
          />
        </div>
        <Range
          label="Link bandwidth"
          min={1}
          max={12}
          value={link}
          unit=" GB/s"
          onChange={setLink}
        />
        <div>
          <p>
            Pick a split. Which gives the fastest first result? Which finishes
            all the groups first? Try a faster link.
          </p>
          <div className="distributed-cuts">
            <div aria-hidden="true">
              <b>After</b>
              <b>Send</b>
              <b>First</b>
              <b>All</b>
            </div>
            {plans.map((plan) => (
              <button
                key={plan.cut}
                onClick={() => setCut(plan.cut)}
                aria-pressed={plan === selected}
                aria-label={`Split after layer ${plan.cut}. Send ${plan.mb} MB. First done in ${plan.first.toFixed(2)} ms. All done in ${plan.finish.toFixed(2)} ms.`}
              >
                <span>Layer {plan.cut}</span>
                <span>{plan.mb} MB</span>
                <span>{plan.first.toFixed(2)}</span>
                <span>{plan.finish.toFixed(2)}</span>
              </button>
            ))}
          </div>
          <div className="sys-caption">
            Size per microbatch in MB. Both finish times in ms.
          </div>
        </div>
        <div>
          <b>
            After layer {cut} · {selected.finish.toFixed(2)} ms total
          </b>
          {selected.lanes.map((lane) => (
            <div className="distributed-schedule" key={lane.name}>
              <span>{lane.name}</span>
              <div aria-hidden="true">
                {lane.slots.map(({ start, end }, i) => (
                  <i
                    key={i}
                    style={{
                      left: (100 * start) / selected.finish + '%',
                      width: (100 * (end - start)) / selected.finish + '%',
                    }}
                  />
                ))}
              </div>
              <span>{lane.duration.toFixed(2)} ms</span>
            </div>
          ))}
          <div className="sys-caption">
            Stripes follow the first microbatch. Times at right are per group. A
            free row can start again as soon as its inputs arrive.
          </div>
        </div>
        <div className="sys-result" aria-live="polite">
          {batches === 1 ? (
            'One group has to wait for all three steps. With equal total compute, the smallest transfer wins.'
          ) : (
            <>
              After the first group,{' '}
              <b>
                {selected.limit[0] === 'Link'
                  ? 'the link'
                  : selected.limit.join(' and ')}
              </b>{' '}
              {selected.limit.length === 1 ? 'sets' : 'set'} the pace. A group
              finishes every {selected.interval.toFixed(2)} ms.
            </>
          )}{' '}
          {optimal ? (
            fastest.length > 1 ? (
              'This split ties for fastest.'
            ) : (
              'This is the fastest split for the whole run.'
            )
          ) : (
            <>
              Stopping after layer {fastest[0].cut} saves{' '}
              <b>{(selected.finish - best).toFixed(2)} ms</b> overall.
            </>
          )}
        </div>
        <p className="sys-caption">
          Illustrative model. Each send takes 0.1 ms + MB ÷ GB/s in decimal
          units. One send at a time can overlap other groups’ computation. All
          outputs fit in memory.
        </p>
      </div>
    </details>
  );
}

function Pipeline() {
  const [stages, setStages] = useState('3');
  const [batches, setBatches] = useState(3);
  const [frame, seek] = useState(0);
  const { ticks, rows, empty } = pipeline(Number(stages), batches);
  const active = rows.filter((r) => r[frame] >= 0).length;
  return (
    <div className="sys-stack">
      <Choice
        label="Stages on separate GPUs"
        options={['2', '3', '4']}
        value={stages}
        onChange={(v) => {
          setStages(v);
          seek(0);
        }}
      />
      <Range
        label="Microbatches"
        min={1}
        max={6}
        value={batches}
        onChange={(v) => {
          setBatches(v);
          seek(0);
        }}
      />
      <div>
        <div
          className="distributed-pipe"
          style={{
            gridTemplateColumns: 'auto repeat(' + ticks + ', minmax(0,1fr))',
          }}
        >
          <b>Tick</b>
          {rows[0].map((_, i) => (
            <b key={i}>{i + 1}</b>
          ))}
          {rows.map((row, i) => (
            <div key={i}>
              <b>GPU {i}</b>
              {row.map((v, t) => (
                <span
                  key={t}
                  data-busy={v >= 0}
                  data-now={frame === t}
                  data-future={frame < t}
                >
                  {v < 0 ? '·' : letters[v]}
                </span>
              ))}
            </div>
          ))}
        </div>
        <div className="sys-caption">
          Each letter marks one microbatch. Dots mark empty slots. Pale columns
          show the plan ahead.
        </div>
      </div>
      <Playback
        key={stages + ':' + batches}
        frame={frame}
        max={ticks - 1}
        onChange={seek}
      />
      <div className="sys-result">
        <b>
          Tick {frame + 1} · {active} of {stages} GPUs busy
        </b>
        <div>
          Whole run · {empty} empty GPU slots out of {rows.length * ticks} (
          {((100 * empty) / (rows.length * ticks)).toFixed(1)}%)
        </div>
      </div>
      <div className="sys-caption">
        The first microbatch takes {stages} ticks to cross the pipeline. Each
        later one adds one tick. Each GPU works on {batches} of {ticks} ticks,
        leaving {stages} × ({ticks} − {batches}) = {empty} dots.
      </div>
      <Partition />
    </div>
  );
}

function Experts() {
  const [load, setLoad] = useState(8);
  const { arrivals, remote, ticks, idle } = route(load);
  return (
    <div className="sys-stack">
      <Range
        label="Tokens routed to A"
        min={0}
        max={16}
        value={load}
        onChange={setLoad}
      />
      <div className="sys-caption">
        16 tokens · odd IDs start on GPU 0 and even IDs on GPU 1. The first{' '}
        {load} go to A, the other {16 - load} to B.
      </div>
      {arrivals.map((tokens, i) => (
        <div key={i}>
          <b>
            GPU {i} · Expert {letters[i]} · {tokens.length}{' '}
            {tokens.length === 1 ? 'token' : 'tokens'}
          </b>
          <div className="distributed-experts">
            {Array.from({ length: 16 }, (_, j) => {
              const token = tokens[j];
              return (
                <span key={j} data-remote={token && token.from !== i}>
                  {token?.id ?? '·'}
                </span>
              );
            })}
          </div>
        </div>
      ))}
      <div className="sys-caption">
        Outlined tokens cross the link. {remote} travel out for processing, then{' '}
        {remote} results return.
      </div>
      <div className="sys-result">
        The busier expert sets the pace at <b>{ticks} compute ticks</b>. The
        GPUs wait for each other at the end. Across both devices, 2 × {ticks} −
        16 = {idle} token slots go unused. The outlined transfers are counted
        separately from compute time.
      </div>
    </div>
  );
}

function Handoff() {
  const [prompt, setPrompt] = useState('2048');
  const [link, setLink] = useState(25);
  const [wait, setWait] = useState(12);
  const { bytes, transfer, local, split } = handoff(Number(prompt), link, wait);
  const high = Math.max(local, split);
  return (
    <div className="sys-stack">
      <Choice
        label="Prompt tokens"
        options={['512', '1024', '2048', '4096', '8192']}
        value={prompt}
        onChange={setPrompt}
      />
      <Range
        label="Link bandwidth"
        min={5}
        max={100}
        step={5}
        value={link}
        unit=" GB/s"
        onChange={setLink}
      />
      <Range
        label="Local queue delay"
        min={0}
        max={40}
        value={wait}
        unit=" ms"
        onChange={setWait}
      />
      <div className="distributed-workers">
        <b>Prefill</b>
        <span>{bytes / 1048576} MiB of KV →</span>
        <b>Decode</b>
      </div>
      <div>
        {[local, split].map((total, i) => (
          <div key={i}>
            <b>
              {i ? 'Transfer' : 'Wait'} {(total - 3).toFixed(2)} + decode 3 ={' '}
              {total.toFixed(2)} ms
            </b>
            <div className="distributed-line" aria-hidden="true">
              <span
                className="distributed-group"
                style={{ width: (100 * total) / high + '%' }}
              >
                <i style={{ flex: total - 3 }} />
                <span style={{ flex: 3 }} />
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="sys-result">
        Moving to a free decoder {split < local ? 'saves' : 'costs'}{' '}
        <b>{Math.abs(split - local).toFixed(2)} ms</b> until token two.
        Break-even wait ≈ {transfer.toFixed(2)} ms.
      </div>
      <details>
        <summary>Turn KV bytes into a wait</summary>
        <p>
          {prompt} tokens × 128 KiB each ÷ 1,024 = {bytes / 1048576} MiB.
          Convert to decimal MB by dividing the byte count by one million.
        </p>
        <p>
          At {link} GB/s the link moves {link} MB per millisecond. Including 0.2
          ms startup gives 0.2 + {(bytes / 1e6).toFixed(3)} ÷ {link} ≈{' '}
          {transfer.toFixed(2)} ms. Both options spend the same 3 ms decoding,
          so compare the transfer directly to the {wait} ms queue.
        </p>
      </details>
    </div>
  );
}

export const transfer: Question = [
  'The local worker is busy for 9 ms. A free worker needs 11 ms to receive the cache. Both take 3 ms to decode. Which delivers the next word sooner?',
  ['Stay local', 'Switch workers'],
  0,
  'Waiting costs 9 + 3 = 12 ms. Switching costs 11 + 3 = 14 ms if the copy cannot overlap work. More available compute doesn’t remove the cost of moving the conversation.',
];

const lesson: SystemLesson = {
  chapters: [
    {
      id: 'placement',
      label: 'Data and tensor parallelism',
      title: (
        <>
          What should a <em>second GPU</em> do?
        </>
      ),
      intro: (
        <>
          <p>
            We’ve looked at moving data within one GPU. Now suppose you have
            two. A job takes 8 ms to run one layer on a single GPU in this
            example.
          </p>
          <p>
            With <b>data parallelism</b>, both GPUs have a copy of the layer.
            They can serve different jobs at once, but if only A arrives, the
            second GPU sits idle.
          </p>
          <p>
            With <b>tensor parallelism</b>, each GPU holds half the rows of the
            weight matrix and works for 4 ms. For an input [2, 3], suppose the
            first output needs 2 × 1 + 3 × 2. GPU 0 gets 2 and GPU 1 gets 6.
            They’re parts of the same number, so both GPUs exchange results and
            add them to get 8.
          </p>
        </>
      ),
      tryThis:
        'Add job B. Which setup finishes both jobs sooner? Go back to one job and slow the link to 1 GB/s.',
      Lab: Placement,
      takeaway:
        'Sharing a job saves computation time per GPU. The striped part of the bar shows what you spend getting the two pieces back together. On a slow link that exchange can eat up all the time you saved.',
      caption: 'Times assume the two GPUs can send and receive simultaneously.',
      explain: 'Why do both GPUs need the sum?',
      next: 'Split the model by layer',
      deeper: (
        <>
          <p>
            Give GPU 0 the first input number and first weight row, and GPU 1
            the second input number and second row.
            <Equation>{String.raw`[2,3]\begin{bmatrix}1&4\\2&1\end{bmatrix}`}</Equation>
            GPU 0 contributes 2 × [1, 4] = [2, 8]. GPU 1 contributes 3 × [2, 1]
            = [6, 3]. Neither has a complete output coordinate. Both need the
            sum [8, 11] if the next layer expects the full input on each device.
          </p>
          <p>
            An <b>all-reduce</b> combines contributions and returns the result
            to every participant. For this row split, the operation is addition.
            <Equation>{String.raw`xW=x_1 W_1+x_2 W_2`}</Equation>
          </p>
          <p>
            Here a two-way exchange sends 8 MB per direction simultaneously.
            Cost in ms is 0.1 startup + 8 ÷ link GB/s, with decimal units.
            Inputs are already placed, sums cost nothing and jobs run without
            batching or overlap. Actual implementations may also use all-gather
            to assemble shards or reduce-scatter to distribute a summed result.
          </p>
        </>
      ),
    },
    {
      id: 'pipeline',
      label: 'Pipeline bubbles',
      title: (
        <>
          Why is the last GPU <em>waiting?</em>
        </>
      ),
      intro: (
        <>
          <p>
            Instead of splitting a single layer, put the first few layers on GPU
            0, the next few on GPU 1, and so on. In this <b>pipeline</b>, each
            stage needs the previous stage’s output before it can start.
          </p>
          <p>
            We can split a batch into smaller groups, called microbatches.
            Follow A across the rows. As soon as GPU 0 passes A to GPU 1, it can
            start on B. The dots are idle slots, also called <b>bubbles</b>.
          </p>
        </>
      ),
      tryThis:
        'Run one microbatch through four stages. Now send six groups of the same size. Does A finish any earlier?',
      Lab: Pipeline,
      takeaway:
        'More groups keep the pipeline busy between the first arrival and the last departure. A still has to visit every stage. This works best when each GPU gets a similar amount of work.',
      caption:
        'The tick grid assumes balanced stages and instant transfers. The optional experiment times each transfer.',
      explain: 'How many ticks will the whole batch take?',
      next: 'Send more work to one GPU',
      deeper: (
        <>
          <p>
            For S stages and M microbatches, A needs S ticks and each remaining
            microbatch finishes one tick later. That gives S + M − 1 ticks, of
            which each GPU works M. The empty fraction is (S − 1) ÷ (S + M − 1).
          </p>
          <p>
            One tick represents a balanced stage, ignoring transfer time.
            Varying stage count changes the partition, so tick length need not
            stay constant. This is one forward pass. The next token of a single
            sequence must wait for sampling at the end of the pipeline.
          </p>
          <p>
            In the two-GPU experiment, the first group pays for both stages and
            the transfer. Each extra group adds the longest of those three
            times.{' '}
            <a
              href="https://arxiv.org/pdf/1806.03377#page=6"
              target="_blank"
              rel="noreferrer"
            >
              PipeDream’s partitioner (Figure 7)
            </a>{' '}
            also considers layer times and activation sizes. It profiles
            training runs, including the backward pass. Here we use invented
            costs for a single forward pass.
          </p>
        </>
      ),
    },
    {
      id: 'experts',
      label: 'Expert parallelism',
      title: (
        <>
          What if most tokens need <em>the same GPU?</em>
        </>
      ),
      intro: (
        <>
          <p>
            Our pipeline gave every stage an equal share. In a
            mixture-of-experts layer, the input itself decides where work goes.
            A <b>router</b> chooses a small network, called an expert, for each
            token.
          </p>
          <p>
            Put expert A on GPU 0 and B on GPU 1. This is{' '}
            <b>expert parallelism</b>. If a token starts on the wrong GPU, its
            vector travels to the expert and the result travels back.
          </p>
          <p>
            Each expert handles one token per tick. The next step can’t start
            until both finish.
          </p>
        </>
      ),
      tryThis:
        'Send 8 tokens to A, then all 16. Watch the number of outlined tokens and the time the busier expert needs.',
      Lab: Experts,
      takeaway:
        'Sending 8 or 16 tokens to A sends eight tokens across the link, but putting all the work on one GPU doubles the compute time. The other GPU waits at the synchronization point, called a barrier.',
      caption:
        'The clock counts expert work. It excludes the time spent sending tokens.',
      explain: 'How do the GPUs exchange tokens?',
      next: 'Move a whole request',
      deeper: (
        <>
          <p>
            Expert parallel implementations can use an all-to-all exchange. Each
            GPU groups token activations by destination and sends the
            corresponding chunk to each peer. A reverse exchange returns outputs
            to their owners. Uneven sizes may need padding or variable-size
            communication.
          </p>
          <p>
            Our top-one router sends each token to one expert. Compute ticks
            exclude transfers and assume linear cost. Production routers may
            select several experts and combine outputs. Replicating busy experts
            costs memory, and changing the router’s choices can change model
            behavior.
          </p>
        </>
      ),
    },
    {
      id: 'handoff',
      label: 'Disaggregated inference',
      title: (
        <>
          Should we <em>move the conversation?</em>
        </>
      ),
      intro: (
        <>
          <p>
            So far we’ve divided work inside the model. We can also give
            different GPUs different phases of a reply. One reads the prompt and
            produces the first token during <b>prefill</b>. Another handles{' '}
            <b>decode</b>, generating the rest.
          </p>
          <p>
            Suppose the first GPU has a queue and the second is free. Before the
            second can continue, it needs the prompt’s cached keys and values.
            This split is called <b>prefill–decode disaggregation</b>.
          </p>
          <p>
            Either GPU takes 3 ms to decode the next token. The choice comes
            down to waiting in line or moving the cache.
          </p>
        </>
      ),
      tryThis:
        'Double the prompt from 2,048 to 4,096 tokens. Then double the link speed. When does moving win?',
      Lab: Handoff,
      takeaway:
        'Separate workers can keep long prompts from interrupting replies. The benefit disappears if transferring the cache takes longer than waiting for the original worker.',
      caption:
        'The model assumes the second GPU is free and the transfer finishes before decoding starts.',
      explain: 'How large is the transfer?',
      deeper: (
        <>
          <p>
            Each token needs 32 layers × 8 KV heads × 128 channels × 2 arrays ×
            2 bytes = 128 KiB. Transfer takes 0.2 ms startup + bytes ÷ (GB/s ×
            1,000,000) ms. Both paths spend 3 ms on the next decode.
          </p>
          <p>
            These are illustrative assumptions for one handoff to an idle peer
            with the same model, ignoring overlap, packing and network
            contention. The experiment isolates a request’s delay. Comparing
            service throughput would require accounting for both pools, their
            queues and the GPU budget. Systems such as vLLM use KV connectors to
            move state.
          </p>
        </>
      ),
    },
  ],
  sources: [
    [
      'NVIDIA · Megatron Core parallelism strategies',
      'https://docs.nvidia.com/megatron/parallelism-guide',
    ],
    [
      'NVIDIA · NCCL collective operations',
      'https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/usage/collectives.html',
    ],
    ['Harlap et al. · PipeDream', 'https://arxiv.org/abs/1806.03377'],
    [
      'vLLM · Expert parallel deployment',
      'https://docs.vllm.ai/en/latest/serving/expert_parallel_deployment/',
    ],
    ['Zhong et al. · DistServe', 'https://arxiv.org/abs/2401.09670'],
    [
      'vLLM · Disaggregated prefilling',
      'https://docs.vllm.ai/en/latest/features/disagg_prefill/',
    ],
  ],
};
export default lesson;
