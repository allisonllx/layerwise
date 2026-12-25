/* eslint-disable nextjs/no-html-link-for-pages */
import { Equation } from '../../../components/equation';
import { useState } from 'react';
import { Lab, Range, Choice, Result, lesson, fmt } from '../../modern/ui';
import { replicas, shards, stages } from './model';

function Replicas() {
  const [count, set] = useState(2),
    [mode, pick] = useState('Local means');
  const data = replicas(0, count, mode === 'Weight by count');
  const target = replicas(0, count, true);
  return (
    <Lab>
      <Range
        label="Examples on GPU B"
        min={1}
        max={8}
        value={count}
        onChange={set}
      />
      <Choice
        label="Gradients sent for averaging"
        options={['Local means', 'Weight by count']}
        value={mode}
        onChange={pick}
      />
      <p className="sys-caption">
        Both models start at P(4) = 0.5. Subtract 1 for a target of 4 and 0 for
        a target of 5. Each copy on GPU A contributes −0.5. On B it contributes
        +0.5.
      </p>
      <div className="tm-replicas">
        {data.means.map((mean, i) => (
          <div key={i}>
            <b>
              GPU {'AB'[i]} · {data.counts[i]}×
            </b>
            <p>
              2 + {2 + i} = {4 + i}
            </p>
            <p>Mean {fmt(mean)}</p>
            <p>Send {fmt(data.sent[i])}</p>
          </div>
        ))}
        <span aria-hidden="true">↘</span>
        <span aria-hidden="true">↙</span>
        <strong>All-reduce · average {fmt(data.gradient)}</strong>
        <span aria-hidden="true">↙</span>
        <span aria-hidden="true">↘</span>
        {['A', 'B'].map((gpu) => (
          <b key={gpu}>
            {gpu} · bias {fmt(data.updated)}
          </b>
        ))}
      </div>
      <Result>
        <Equation>{String.raw`\frac{2(-0.5)+${count}(0.5)}{2+${count}}\approx ${fmt(target.gradient)}`}</Equation>
        All {count + 2} examples on one GPU would give gradient{' '}
        <strong>{fmt(target.gradient)}</strong>.{' '}
        {Math.abs(data.gradient - target.gradient) < 1e-10
          ? 'The replicas recover that gradient.'
          : 'The replicas agree with each other but miss the batch mean.'}
      </Result>
    </Lab>
  );
}

function Partition() {
  const [size, set] = useState('2'),
    [stage, pick] = useState<(typeof stages)[number]>('DDP');
  const data = shards(stage, +size);
  return (
    <Lab>
      <Choice
        label="GPUs"
        options={['2', '4', '8']}
        value={size}
        onChange={set}
      />
      <Choice
        label="Partitioning strategy"
        options={stages}
        value={stage}
        onChange={pick}
      />
      <div className="tm-shards">
        <b>State held by one GPU · GB</b>
        {data.state.map((v, i) => {
          const all = i === 2 ? 12 : 2;
          return (
            <div key={i}>
              <div
                className="tm-track"
                style={{ gridTemplateColumns: 'repeat(' + size + ',1fr)' }}
                aria-hidden="true"
              >
                {Array.from({ length: +size }, (_, j) => (
                  <span key={j} data-owned={j === 0 || v === all} />
                ))}
              </div>
              <p>
                {['Weights', 'Gradients', 'Adam state and master weights'][i]} ·{' '}
                {v} of {all}
              </p>
            </div>
          );
        })}
      </div>
      <Result>
        Held per GPU · <strong>{data.total} GB</strong>
        <br />
        Sent per GPU per step · <strong>{data.traffic} GB</strong>
      </Result>
      <div>
        {data.sends.map((label, i) => (
          <p className="tm-send" key={label}>
            <span>
              {i + 1}. {label}
            </span>
            <b>{data.partial} GB</b>
          </p>
        ))}
      </div>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'ddp',
      label: 'Data parallelism',
      title: (
        <>
          Do two GPUs make <em>one batch?</em>
        </>
      ),
      intro:
        'Return to the two sums. Set w = 0 and b = 0 so 4 and 5 are equally likely. Give two GPUs identical models but different examples. Train only the bias b. Distributed Data Parallel (DDP) averages the gradients so both copies can take the same step.',
      tryThis:
        'Give GPU B six examples. Why is the bias still zero? Weight the gradients by count. Which answer becomes more likely?',
      Lab: Replicas,
      caption:
        'Each example has one target token. All-reduce averages the two sent gradients and gives both GPUs the result. Each subtracts 0.5 times that result from the bias.',
      takeaway:
        'Averaging local means works when each GPU has the same number of examples. Even with the right weighting, each replica stores a full set of parameters. Can we split those too?',
      explain: 'Derive the gradient for the whole batch',
      deeper: (
        <>
          <p>
            For a correct answer of 4 the cross-entropy gradient is p(4) − 1 =
            −0.5. For 5 it is p(4) = 0.5. At two examples on A and six on B, the
            global mean is (−1 + 3) / 8 = 0.25. The new bias is −0.125,
            favouring 5. A single shared bias cannot solve arithmetic.
          </p>
          <p>
            For R replicas, multiply each local mean by R × local count / global
            count before the collective averages them. For a mean over tokens,
            count the tokens that enter the loss. All replicas here participate
            in every step.
          </p>
        </>
      ),
    },
    {
      id: 'zero',
      label: 'Sharded state',
      title: (
        <>
          What does each GPU <em>need to keep?</em>
        </>
      ),
      intro:
        'Imagine a billion trainable parameters. Each DDP copy also needs gradients and Adam’s running statistics. ZeRO splits that state into pieces called shards. First divide the optimizer state, then the gradients, then the weights themselves.',
      tryThis:
        'Choose four GPUs. Step through ZeRO 1, 2 and 3. Which transition adds a transfer? Look for the same weights crossing the network twice.',
      Lab: Partition,
      caption:
        'Green shows the fraction held in each row. Rows have different sizes. Decimal GB, ideal ring communication and model state only. Actual peak memory includes temporary buffers and activations.',
      takeaway:
        'Full sharding saves persistent memory but has to assemble weights when layers run. For a new task we can also change what the model learns from and how many weights we train.',
      explain: 'How are memory and communication counted?',
      deeper: (
        <>
          <p>
            In this mixed-precision example a weight and its gradient take two
            bytes each. A full-precision master weight and two Adam statistics
            take twelve more. Each sharded row divides by the GPU count R. With
            four GPUs, the totals are 16, 7, 5.5 and 4 GB.
          </p>
          <p>
            A reduce-scatter combines gradients and leaves one slice per GPU. An
            all-gather shares slices to recreate a full tensor. Each ring phase
            sends 2 × (R − 1) / R GB per GPU across all layers. DDP uses both
            phases for gradients. Stages 1 and 2 can instead gather updated
            weights. This is one possible communication schedule.
          </p>
          <p>
            Stage 3 gathers each layer’s weights for forward, releases them,
            gathers them again for backward, then reduces and scatters
            gradients. Keeping weights longer can save a gather. The counts
            exclude receives, protocol overhead and any overlap with compute.
          </p>
        </>
      ),
    },
  ],
  <p>
    PyTorch DDP can communicate groups of gradients while earlier layers run
    backward. Fully Sharded Data Parallel (FSDP) with resharding after forward
    follows the full-sharding idea. Actual state sizes depend on precision and
    the optimizer. Compare{' '}
    <a href="/systems/distributed#placement">distributed inference</a>, where
    serving replicas can answer requests without agreeing on a training update.
  </p>,
  [
    [
      'PyTorch · Distributed Data Parallel',
      'https://docs.pytorch.org/docs/2.9/notes/ddp.html',
    ],
    ['Rajbhandari et al. · ZeRO', '1910.02054'],
    [
      'PyTorch · FSDP fully_shard',
      'https://docs.pytorch.org/docs/2.9/distributed.fsdp.fully_shard.html',
    ],
  ],
);
