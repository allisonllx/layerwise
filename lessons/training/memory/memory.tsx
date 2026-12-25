/* eslint-disable nextjs/no-html-link-for-pages */
import { Equation } from '../../../components/equation';
import { useState } from 'react';
import {
  Lab,
  Choice,
  Playback,
  Range,
  Result,
  fmt,
  lesson,
} from '../../modern/ui';
import { checkpoints, contrastive } from './model';

function Trace({ span }: { span: number }) {
  const [index, seek] = useState(7);
  const trace = checkpoints(span);
  const f = trace.frames[index];
  return (
    <>
      <div>
        <p className="sys-caption">
          Layer inputs · {f.live.length} held during this operation
        </p>
        <div className="tm-inputs">
          {Array.from({ length: 8 }, (_, i) => (
            <span
              key={i}
              data-active={i >= f.start && i <= f.end}
              data-state={
                !f.live.includes(i) ? 'empty' : i % span ? 'rebuilt' : 'kept'
              }
            >
              <b>{i + 1}</b>
              {f.live.includes(i) ? (i % span ? '↻' : '✓') : '·'}
            </span>
          ))}
        </div>
        <p className="sys-caption">✓ saved　↻ rebuilt　· absent</p>
      </div>
      <Playback
        frame={index}
        max={trace.frames.length - 1}
        onChange={seek}
        delay={800}
      />
      <Result>
        {f.phase === 'Forward' ? (
          <>
            Forward through layer {f.start + 1}.{' '}
            {f.start % span ? 'Discard its input.' : 'Keep its input.'}
          </>
        ) : f.phase === 'Restore' ? (
          <>
            Replay {f.end - f.start + 1}{' '}
            {f.end === f.start ? 'layer' : 'layers'} from input {f.start} to
            restore{' '}
            {f.start === f.end
              ? 'input ' + (f.start + 1)
              : 'inputs ' + (f.start + 1) + '–' + (f.end + 1)}
            .
          </>
        ) : (
          <>
            Backward through layer {f.start + 1}. Use its input, then release
            it.
          </>
        )}
        <br />
        Extra forward calls so far · {f.extra}
        {f.phase === 'Backward' && (
          <>
            <br />
            Running weight gradient · {fmt(f.gradient)}. Each backward step adds
            one layer’s contribution.
          </>
        )}
      </Result>
      <div className="tm-summary">
        <b>Whole step</b>
        <span>Peak · {trace.peak} inputs</span>
        <span>Extra calls · {trace.extra}</span>
        <span>Final gradient · {fmt(trace.gradient)}</span>
      </div>
    </>
  );
}

function CheckpointLab() {
  const [span, set] = useState('1');
  return (
    <Lab>
      <Choice
        label="Save every Nth input, starting at 1"
        options={['1', '2', '4', '8']}
        value={span}
        onChange={set}
      />
      <Trace key={span} span={+span} />
    </Lab>
  );
}

function CacheLab() {
  const [rival, set] = useState(2),
    [small, pick] = useState('Four'),
    [step, seek] = useState(0);
  const full = contrastive(1, rival);
  const pair = contrastive(1, rival, 2);
  const data = small === 'Four' ? full : pair;
  const last = data.steps[step - 1];
  return (
    <Lab>
      <Range
        label="Rival image C · feature"
        min={0}
        max={2}
        step={0.25}
        value={rival}
        onChange={set}
      />
      <Choice
        label="Images competing for one caption"
        value={small}
        options={['Four', 'A and B only']}
        onChange={(v) => {
          pick(v);
          seek(0);
        }}
      />
      <p className="sys-caption">
        Each image score is its feature times the shared weight, currently 1.
        Turn the scores into probabilities. The loss slope on the correct score
        is its chance minus 1. Each rival’s slope equals its chance.
      </p>
      <div className="tm-cache">
        {['Image', 'Feature', 'Chance', 'Slope'].map((label) => (
          <b key={label}>{label}</b>
        ))}
        {data.features.map((x, i) => (
          <div key={i} data-done={i < step} data-current={i === step - 1}>
            <span>
              {'ABCD'[i]}
              {i === 0 ? ' ✓' : ''}
            </span>
            <span>{x}</span>
            <span>{(100 * data.probabilities[i]).toFixed(1)}%</span>
            <span>{fmt(data.cache[i])}</span>
          </div>
        ))}
      </div>
      <details className="sys-investigate">
        <summary>Reconstruct the chance of A</summary>
        <p>Exponentiate each score. A gets its share of that total.</p>
        <Equation>{String.raw`\frac{e^{${data.scores[0]}}}{${data.scores.map((v) => 'e^{' + v + '}').join('+')}} \approx ${fmt(data.probabilities[0])}`}</Equation>
        {small !== 'Four' && (
          <p>
            C is outside this comparison. Its slider still affects the
            four-image gradient below.
          </p>
        )}
      </details>
      <Playback
        key={small}
        frame={step}
        max={data.steps.length}
        onChange={seek}
      />
      <Result>
        {last ? (
          <>
            Replay {'ABCD'[step - 1]} · ({fmt(data.cache[step - 1])}) × (
            {data.features[step - 1]}) = {fmt(last.contribution)}
          </>
        ) : (
          <>Scores computed. Cache one derivative per image.</>
        )}
        <br />
        Gradient so far · <strong>{fmt(last?.gradient ?? 0)}</strong>
      </Result>
      <p>
        Final gradient · four images <b>{fmt(full.full)}</b> · A and B only{' '}
        <b>{fmt(pair.full)}</b>
      </p>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'checkpoints',
      label: 'Activation checkpoints',
      title: (
        <>
          Which inputs can we <em>forget?</em>
        </>
      ),
      intro:
        'Each layer turns its input into an activation, the next layer’s input. To work out the gradient later, our eight layers each need their own input again. Saving all eight costs memory. Try keeping just the first input of each segment and rebuilding the rest on demand.',
      tryThis:
        'Start at the end of the forward pass. Save every fourth input and press Play. Then save only the first. Why does the peak rise again?',
      Lab: CheckpointLab,
      caption:
        'One box per layer. The outline marks the current operation. Peak counts saved and rebuilt inputs together, excluding the current output and gradients.',
      takeaway:
        'Longer segments leave fewer checkpoints but require more temporary inputs during replay. Can we also replay one example at a time when the loss compares several examples?',
      explain: 'Why is the gradient unchanged?',
      deeper: (
        <>
          <p>
            Start at x = 1. Each layer returns x²/2 + w with the same w = 0.4.
            Take the last output as a scalar loss. Its incoming derivative
            starts at 1. At each layer add that derivative to the gradient of w,
            then multiply it by the layer input x to pass it back.
          </p>
          <p>
            Replay reconstructs those inputs from unchanged weights. With
            segments of four, two saved inputs plus three rebuilt ones give a
            peak of five. Each segment needs three extra forward calls. Other
            checkpoint policies can have different peaks.
          </p>
        </>
      ),
    },
    {
      id: 'gradcache',
      label: 'Gradient caching',
      title: (
        <>
          Who else is <em>in the batch?</em>
        </>
      ),
      intro: (
        <>
          Consider one row of a{' '}
          <a href="/clip#contrastive-learning">contrastive loss</a>. A caption
          belongs to image A. Each image gets a score s = w × feature, with w =
          1. Softmax compares all scores. Keep the loss derivative for each
          score, then replay images one at a time to find the gradient of w.
        </>
      ),
      tryThis:
        'Step through A, B and C. Which contribution flips the gradient’s sign? Compare A and B only. Restore all four, then lower C’s feature.',
      Lab: CacheLab,
      caption:
        'A is the target. The replay multiplies each cached slope by its feature and adds the contributions. The last line compares both completed objectives.',
      takeaway:
        'Splitting the comparison changes the loss. Splitting only the replay preserves every competitor. If even one model copy strains memory, the next question is what several GPUs can share.',
      explain: 'Why doesn’t ordinary accumulation solve this?',
      deeper: (
        <>
          <p>
            The loss is −log p(A). Its derivative with respect to a score is the
            softmax probability minus 1 for A, and the probability itself for
            the others. With only A and B, even their derivatives change because
            the denominator shrinks.
          </p>
          <p>
            Gradient caching first runs all examples without saving the
            encoder’s internal activations. Differentiate the joint loss with
            respect to their outputs. Replay each example and backpropagate its
            cached derivative before changing any weights. Real encoders use
            vectors. This one-way toy freezes the caption and omits
            normalisation. The cache and joint loss still use memory.
          </p>
        </>
      ),
    },
  ],
  <p>
    PyTorch checkpointing can replay part of a forward pass during backward.
    With dropout, the random mask must match too. GradCache applies the chain
    rule at an encoder boundary, keeping a large comparison set even when its
    activation graphs would not fit together.
  </p>,
  [
    [
      'Chen et al. · Training Deep Nets with Sublinear Memory Cost',
      '1604.06174',
    ],
    [
      'PyTorch · Checkpointing and random state',
      'https://docs.pytorch.org/docs/2.9/checkpoint.html',
    ],
    [
      'Gao et al. · Scaling Deep Contrastive Learning Batch Size under Memory Limited Setup',
      'https://aclanthology.org/2021.repl4nlp-1.31/',
    ],
  ],
);
