import { Equation } from '../../../components/equation';
/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import type { Question } from '../../../components/prediction';
import { Choice, Lab, Range, Result, lesson } from '../../modern/ui';
import { schedule } from './model';

export const transfer: Question = [
  'Three independent batches each take 5 ms to copy and 2 ms to count. With two alternating buffers and ideal overlap, when does the last count finish?',
  ['15 ms', '17 ms', '21 ms'],
  1,
  'The first result takes 5 + 2 = 7 ms. Each later result takes another 5 ms because copying is slower. The last copy ends at 15 ms and its count ends at 17 ms.',
];

function Timeline({
  data,
  limit,
  focus,
}: {
  data: ReturnType<typeof schedule>;
  limit: number;
  focus?: number;
}) {
  return (
    <div className="coop-chart">
      {[data.moves, data.kernels].map((stages, r) => (
        <div key={r}>
          <p className="sys-caption">
            {r ? 'Count scores on GPU' : 'Copy to GPU'}
          </p>
          <div className="coop-lane">
            {stages.map(({ start, end }, i) => (
              <b
                key={i}
                data-count={!!r}
                data-focus={i === focus}
                style={{
                  left: (100 * start) / limit + '%',
                  width: (100 * (end - start)) / limit + '%',
                }}
                title={'Batch ' + (i + 1) + ' · ' + start + '–' + end + ' ms'}
                aria-label={
                  'Batch ' +
                  (i + 1) +
                  ' from ' +
                  start +
                  ' to ' +
                  end +
                  ' milliseconds'
                }
              >
                {i + 1}
              </b>
            ))}
          </div>
        </div>
      ))}
      <div className="coop-axis">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i}>
            {(i * limit) / 4}
            {i === 4 ? ' ms' : ''}
          </span>
        ))}
      </div>
    </div>
  );
}

function Streams() {
  const [order, select] = useState<
    'One stream' | 'Two, no wait' | 'Two, with event'
  >('One stream');
  const [copy, change] = useState(4);
  const data = schedule(
    1,
    copy,
    3,
    order === 'One stream'
      ? 'Serial'
      : order === 'Two, no wait'
        ? 'Unsafe'
        : 'Pipeline',
  );
  return (
    <Lab>
      <Choice
        label="How should the count wait for the copy?"
        options={['One stream', 'Two, no wait', 'Two, with event']}
        value={order}
        onChange={select}
      />
      <Range
        label="Copy duration"
        min={1}
        max={8}
        unit=" ms"
        value={copy}
        onChange={change}
      />
      <Timeline data={data} limit={copy + 3} />
      <p className="sys-caption">
        Input ready at {copy} ms · first possible read at{' '}
        {data.kernels[0].start} ms.
        {data.finish === null && (
          <> Even a 1 ms copy can still be in progress at the first read.</>
        )}
      </p>
      <Result>
        {data.finish === null ? (
          <>
            Unsafe. The kernel can start at 0 ms, but its input is ready only at{' '}
            {copy} ms. A result from this schedule cannot be trusted.
          </>
        ) : (
          <>
            {order === 'One stream' ? 'Stream order' : 'The event'} holds the
            kernel until {copy} ms. The count takes 3 ms and finishes at{' '}
            {data.finish} ms.
          </>
        )}
      </Result>
    </Lab>
  );
}

function Pipeline() {
  const [buffers, select] = useState<'One buffer' | 'Two buffers'>(
    'Two buffers',
  );
  const [batches, setBatches] = useState(4);
  const [copy, setCopy] = useState(3);
  const [compute, setCompute] = useState(4);
  const [picked, choose] = useState('2');
  const i = Math.min(Number(picked), batches) - 1;
  const bufferCount = buffers === 'One buffer' ? 1 : 2;
  const data = schedule(
    batches,
    copy,
    compute,
    buffers === 'One buffer' ? 'Serial' : 'Pipeline',
  );
  const baseline = batches * (copy + compute);
  const saved = baseline - data.finish!;
  return (
    <Lab>
      <Choice
        label="GPU input storage"
        options={['One buffer', 'Two buffers']}
        value={buffers}
        onChange={select}
      />
      <Choice
        label="Independent batches"
        options={['1', '2', '3', '4']}
        value={String(batches)}
        onChange={(n) => setBatches(Number(n))}
      />
      <div className="ml-pair">
        <Choice
          label="Copy time · ms"
          options={['2', '3', '4', '5', '6']}
          value={String(copy)}
          onChange={(n) => setCopy(Number(n))}
        />
        <Choice
          label="Count time · ms"
          options={['2', '3', '4', '5', '6']}
          value={String(compute)}
          onChange={(n) => setCompute(Number(n))}
        />
      </div>
      {batches > 1 && (
        <Choice
          label="Follow one batch"
          options={Array.from({ length: batches }, (_, j) => String(j + 1))}
          value={String(i + 1)}
          onChange={choose}
        />
      )}
      <Timeline data={data} limit={baseline} focus={i} />
      <p className="sys-caption">
        Batch {i + 1} uses buffer {i % bufferCount ? 'B' : 'A'}.{' '}
        {i >= bufferCount && (
          <>
            Batch {i - bufferCount + 1} releases it at{' '}
            {data.kernels[i - bufferCount].end} ms.{' '}
          </>
        )}
        The copy runs from {data.moves[i].start} to {data.moves[i].end} ms.{' '}
        {i > 0 && (
          <>The previous count ends at {data.kernels[i - 1].end} ms. </>
        )}
        Counting starts at {data.kernels[i].start} ms and ends at{' '}
        {data.kernels[i].end} ms.
      </p>
      <Result>
        {batches > 1 && buffers === 'Two buffers' && (
          <Equation>{String.raw`(${copy}+${compute})+${batches - 1}\cdot${Math.max(copy, compute)}=${data.finish}`}</Equation>
        )}
        {data.finish} ms to finish, {saved} ms saved against {baseline} ms in
        sequence.{' '}
        {batches === 1 ? (
          'A single batch has nothing to overlap.'
        ) : buffers === 'One buffer' ? (
          'The next copy would overwrite scores still in use.'
        ) : (
          <>
            After batch 1, a batch finishes every {Math.max(copy, compute)} ms.{' '}
            {copy === compute
              ? 'Both stages stay busy between the first copy and last count.'
              : copy > compute
                ? 'Counting waits for the next copy.'
                : 'The copy engine can run ahead until both buffers fill.'}
          </>
        )}
      </Result>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'streams',
      label: 'CUDA streams',
      title: (
        <>
          When is the input <em>safe to read?</em>
        </>
      ),
      intro:
        'Our scores start in the main computer’s memory. Its processor (CPU) asks the GPU to copy a batch of scores, then run a function called a kernel to count the winners. The CPU can move on before either job finishes. In CUDA, NVIDIA’s programming system, a stream is a queue that runs jobs in order.',
      tryThis:
        'Try two streams with no wait. Is a 1 ms copy safe if the count takes 3 ms? Add an event, a signal that the copy has finished. Compare with one stream.',
      Lab: Streams,
      caption:
        'Numbers identify batches. Bars show one possible schedule with illustrative durations and immediate submission. Without a wait the operations may overlap, even if a particular run happens to finish in order.',
      takeaway:
        'Asynchronous submission frees the CPU to do other work. The GPU still needs the data first. To get useful overlap we need a second batch.',
      explain: 'How can the GPU wait without blocking the CPU?',
      deeper: (
        <p>
          After <code>cudaMemcpyAsync</code>, call{' '}
          <code>cudaEventRecord(ready, copyStream)</code>. Before launching the
          kernel, queue <code>cudaStreamWaitEvent(workStream, ready, 0)</code>.
          Only subsequent work on that stream waits. Keep the source unchanged
          until the transfer finishes. Before the CPU uses a result, wait for
          its return copy too.
        </p>
      ),
    },
    {
      id: 'pipeline',
      label: 'Overlapping batches',
      title: (
        <>
          Can we copy <em>the next batch?</em>
        </>
      ),
      intro:
        'While the GPU counts batch 1, its copy engine could fetch batch 2. But writing into the same input buffer would destroy scores still being read. Give the copy a second buffer and alternate between them. Each copy waits for its buffer to be free, and each kernel waits for its own copy.',
      tryThis:
        'Follow batch 3. Which earlier batch has to release its buffer? Compare one buffer with two. Set both stages to 4 ms, then shorten the count. Does the gap between results shrink?',
      Lab: Pipeline,
      caption:
        'The axis ends when the same jobs would finish one by one. Assume separate streams, CPU memory kept in place for copying (pinned), and one copier and one counter that can work independently. The times are illustrative. Results stay on the GPU.',
      takeaway:
        'Double buffering costs another batch of input memory. Once the pipeline fills, the slower stage sets the pace. Faster counting can still shorten the last batch. Keep that distinction in mind when tuning a kernel.',
      explain: 'Can communication between GPUs overlap too?',
      deeper: (
        <p>
          Yes. For example, an all-reduce sums partial counts across GPUs and
          gives every GPU the total. Queue it on a communication stream after
          those counts are ready. An independent batch can compute while the
          collective runs. A consumer of the total must wait for completion.
          NCCL collectives can share compute and memory resources with kernels,
          so the ideal copy timeline can overstate the saving.
        </p>
      ),
    },
  ],
  <p>
    With N equal batches, copy time C and kernel time K, the first result takes
    C + K. With two buffers each later result adds max(C, K) in this model. Real
    overlap depends on hardware support, page-locked (pinned) host memory and
    available bandwidth. See{' '}
    <a href="/systems/distributed">distributed inference</a> for communication
    between devices.
  </p>,
  [
    [
      'CUDA Programming Guide · Asynchronous Execution',
      'https://docs.nvidia.com/cuda/cuda-programming-guide/02-basics/asynchronous-execution.html',
    ],
    [
      'CUDA Best Practices · Overlapping Transfers with Computation',
      'https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html#asynchronous-and-overlapping-transfers-with-computation',
    ],
    [
      'NCCL · Collective Operations',
      'https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/usage/collectives.html',
    ],
    [
      'NCCL · CUDA Stream Semantics',
      'https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/usage/streams.html',
    ],
  ],
);
