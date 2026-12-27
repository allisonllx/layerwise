/* eslint-disable nextjs/no-html-link-for-pages */
import { Equation } from '../../../components/equation';
import type { Story } from '../../systems/types';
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
            <br />
            {fmt(f.input)}² ÷ 2 + 0.4 ≈ {fmt(f.output)}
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
            Add the incoming slope {fmt(f.incoming)} to the shared weight’s
            gradient. Running total ≈ {fmt(f.gradient)}.
            <br />
            Pass back {fmt(f.incoming)} × input {fmt(f.input)} ≈{' '}
            {fmt(f.outgoing)}.
          </>
        )}
      </Result>
      <div className="tm-summary">
        <b>Whole step</b>
        <span>Peak · {trace.peak} inputs</span>
        <span>Extra calls · {trace.extra}</span>
        <span>Final gradient · {fmt(trace.gradient)}</span>
      </div>
      <p className="sys-caption">
        {8 / span} saved + {span - 1} rebuilt at the busiest moment.{' '}
        {trace.peak <= 5
          ? 'This fits in five spaces.'
          : 'Five spaces won’t be enough.'}
      </p>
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
        {small !== 'Four' && 'C only changes the four-photo comparison below. '}
        The loss slope on the correct score is its chance minus 1. Each rival’s
        slope equals its chance.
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
        <b>{fmt(pair.full)}</b>.{' '}
        {full.full > 0
          ? 'A beats B, but C is strong enough that raising w would hurt A overall. Dropping C and D reverses the update.'
          : 'Both comparisons favour raising w here. Keeping all four changes the size of the update.'}
      </p>
    </Lab>
  );
}

export const story: Story = {
  title: (
    <>
      Eight layers, <em>five spaces.</em>
    </>
  ),
  setup:
    'A network has eight layers. Each reads a number, changes it and passes it on. To learn from a mistake, we’ll need each original input again, in reverse order. Each time we hit a gap we rebuild and hold all its missing inputs together. Which plan fits in five spaces?',
  options: ['Save just the first input', 'Save inputs 1, 3, 5 and 7'],
  responses: [
    'One fits on the way forward. But if we rebuild the whole missing stretch together, we need all eight spaces on the way back. Can a shorter stretch help?',
    'Four fit. Rebuild input 8 from 7 in the fifth space. Once we’ve used 8 and 7, we have room to rebuild 6 from 5. We traded four extra calculations for a smaller peak.',
  ],
  Visual: ({ choice }) => {
    const span = choice === 1 ? 2 : 8;
    const run = checkpoints(span);
    const stored = run.frames[7].live;
    const peak = run.frames[8].live;
    return (
      <div>
        <b>Layer inputs · five spaces available</b>
        <div className="tm-inputs">
          {Array.from({ length: 8 }, (_, i) => (
            <span
              key={i}
              data-state={
                choice === null
                  ? 'empty'
                  : stored.includes(i)
                    ? 'kept'
                    : peak.includes(i)
                      ? 'rebuilt'
                      : 'empty'
              }
            >
              <b>{i + 1}</b>
              {choice === null
                ? '?'
                : stored.includes(i)
                  ? '✓'
                  : peak.includes(i)
                    ? '↻'
                    : '·'}
            </span>
          ))}
        </div>
        <p className="sys-caption">
          {choice === null ? (
            'We’ll need input 8 first on the way back.'
          ) : (
            <>
              First replay · {stored.length} saved ✓ +{' '}
              {peak.length - stored.length} rebuilt ↻ = {peak.length} spaces
            </>
          )}
        </p>
      </div>
    );
  },
};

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
        'Start at 1. Each of eight layers squares its input, halves the result and adds a shared weight of 0.4. The first output, or activation, is 0.9. It becomes the next input. Use the last output as the loss. The slope of x²/2 is x, so working backwards needs each input again. What fits in five saved spaces?',
      tryThis:
        'Start at the end of the forward pass. Save every fourth input and press Play. Then save only the first. Why does the peak rise again?',
      Lab: CheckpointLab,
      caption:
        'A saved input is a checkpoint. Replay from it to rebuild the missing stretch. The outline marks the current operation. Peak counts saved and rebuilt inputs together, excluding outputs in use and gradients.',
      takeaway:
        'Saving every second or fourth input fits the same five spaces, but every second needs two fewer extra calculations. Both recover the same gradient. Can we also replay one example at a time when the loss compares several examples?',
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
          Four photos compete for the caption “a bicycle by the river”. Only A
          matches. But we can only keep one photo’s intermediate results at a
          time. Could we drop two rivals and still learn the same lesson?
          <br />
          <br />
          In this <a href="/clip#contrastive-learning">contrastive loss</a>,
          softmax compares all the scores. Save each score’s loss slope, then
          replay one image at a time. Here each photo has one invented feature.
          Each score is that feature times the same weight w = 1.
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
