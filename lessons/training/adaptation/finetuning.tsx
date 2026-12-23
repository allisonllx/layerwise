/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import {
  Lab,
  Range,
  Choice,
  Playback,
  Result,
  lesson,
  fmt,
  vec,
  Bars,
} from '../../modern/ui';
import { W, pack, supervision, train } from './model';

function Mask() {
  const [mask, setMask] = useState('All targets');
  const [z, set] = useState(0);
  const { probabilities, terms, count, loss, gradient } = supervision(
    z,
    mask === 'Answer only',
  );
  return (
    <Lab>
      <Choice
        label="Include in loss"
        options={['All targets', 'Answer only']}
        value={mask}
        onChange={setMask}
      />
      <div className="ad-sequence">
        <b>Read</b>
        {['Start', '2', '+', '2', '='].map((v, i) => (
          <span key={i}>{v}</span>
        ))}
        <b>Predict</b>
        {['2', '+', '2', '=', '4'].map((v, i) => (
          <span key={i} data-ignore={!terms[i]}>
            {v}
          </span>
        ))}
        <b>Chance</b>
        {probabilities.map((p, i) => (
          <small key={i}>{Math.round(100 * p)}%</small>
        ))}
      </div>
      <Range
        label="Answer score gap z · 4 over 5"
        min={-3}
        max={3}
        step={0.25}
        value={z}
        onChange={set}
      />
      <Bars
        names={['First 2', 'Plus', 'Next 2', 'Equals', 'Answer 4']}
        values={terms}
        limit={Math.max(0.7, ...terms)}
      />
      <Result>
        <strong>
          {count} {count === 1 ? 'target' : 'targets'}
        </strong>{' '}
        · mean loss {fmt(loss)}
        <br />
        Gradient on z = ({fmt(probabilities[4])} − 1) ÷ {count} ={' '}
        <strong>{fmt(gradient)}</strong>
      </Result>
    </Lab>
  );
}

function Factors() {
  const [step, seek] = useState(0);
  const [init, choose] = useState('B zero');
  const state = train(W, step, init === 'Both zero');
  const { a, b, da, db, h, logits, p, loss } = state;
  return (
    <Lab>
      <Choice
        label="Initial factors"
        options={['B zero', 'Both zero']}
        value={init}
        onChange={choose}
      />
      <div className="ad-path">
        <b>Prompt features x = [1, 0, 1, 0]</b>
        <div>
          <b>Frozen W</b>
          <br />
          Wx = {vec(train(W, 0).logits)}
        </div>
        <div>
          <b>Adapter</b>
          <br />
          Ax = {fmt(h)}
          <br />
          B(Ax) = {vec(b.map((v) => v * h))}
        </div>
        <b>Added scores for 4 and 5 = {vec(logits)}</b>
      </div>
      <div className="ad-update">
        <b>At step {step}</b>
        <b>Weights</b>
        <b>Gradient</b>
        <b>A</b>
        <span>{vec(a)}</span>
        <span>{vec(da)}</span>
        <b>B</b>
        <span>{vec(b)}</span>
        <span>{vec(db)}</span>
      </div>
      <Result>
        P(4) = <strong>{(p * 100).toFixed(1)}%</strong> · loss {fmt(loss)}
        <br />
        Next B = {vec(b)} − 0.5 × {vec(db)} = {vec(state.nextB)}
      </Result>
      <Playback frame={step} max={6} onChange={seek} />
    </Lab>
  );
}

function Quantized() {
  const [size, pick] = useState('8'),
    [index, inspect] = useState(0),
    [steps, set] = useState(0);
  const { weights, samples, bytes } = pack(+size);
  const q = samples[index];
  const exact = train(W, steps),
    packed = train(weights, steps);
  return (
    <Lab>
      <Choice
        label="Weights per scale"
        options={['8', '4', '2']}
        value={size}
        onChange={pick}
      />
      <div>
        <p className="sys-caption">
          Pick a frozen weight · first row scores 4, second scores 5
        </p>
        <div className="ad-codes">
          {W.map((v, i) => (
            <button
              key={i}
              aria-pressed={index === i}
              onClick={() => inspect(i)}
            >
              {v}
              <small>{samples[i].id.toString(2).padStart(4, '0')}</small>
            </button>
          ))}
        </div>
      </div>
      <p>
        Weight {W[index]} → code {q.id} → {fmt(q.code)} × scale {q.scale} ={' '}
        <b>{fmt(q.decoded)}</b>
      </p>
      <Range
        label="Adapter updates"
        min={0}
        max={6}
        value={steps}
        onChange={set}
      />
      <Bars
        names={['FP16 base', 'NF4 base']}
        values={[exact.p, packed.p]}
        limit={1}
        percent
      />
      <Result>
        Chance of 4 after {steps} updates above.
        <br />
        Frozen storage · <strong>{bytes} bytes</strong> ({W.length / 2} for
        codes + {bytes - W.length / 2} for scales) vs {W.length * 2} bytes in
        FP16.
      </Result>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'masking',
      label: 'Response masking',
      title: (
        <>
          Which words should we <em>learn to write?</em>
        </>
      ),
      intro:
        'Suppose a tutor gives us “2 + 2 = 4”. At inference we’ll supply the question ourselves. Supervised fine-tuning (SFT) can train a model on the whole exchange or just on predicting the tutor’s answer. Either way it reads the prompt.',
      tryThis:
        'Switch to Answer only. Which bars vanish? Move z to raise the chance of 4. What happens to its gradient?',
      Lab: Mask,
      caption:
        'Read each column down. Bars show contributions to mean cross-entropy. Prompt probabilities are fixed examples. Only 4 and 5 compete at the answer position.',
      takeaway:
        'Masking removes the loss for predicting prompt tokens. They still shape the answer, so gradients can flow back through their representations. Which parameters should those gradients change?',
      explain: 'Why does the equals sign predict 4?',
      deeper: (
        <>
          <p>
            The logit at each position predicts the next token. Training feeds
            the known prefix, a method called teacher forcing. The final prompt
            position predicts the first reply. A response mask applies to
            shifted targets. It leaves the causal attention pattern intact.
          </p>
          <p>
            Each included target contributes −ln(probability) divided by the
            number included. With score gap z, p(4) = sigmoid(z) and the answer
            term contributes (p(4) − 1) / count to the gradient. The display
            rounds values. A real batch can include end tokens and must skip or
            handle examples with no valid labels.
          </p>
        </>
      ),
    },
    {
      id: 'lora',
      label: 'LoRA',
      title: (
        <>
          Can we learn with <em>frozen weights?</em>
        </>
      ),
      intro:
        'Keep the same question and train only on 4. Our frozen matrix W turns four prompt features into two scores. Low-rank adaptation (LoRA) adds a second path. A squeezes the features to one number. B turns that number into a correction for each score.',
      tryThis:
        'Step forward once. Why did only B move? Switch to Both zero and replay. Can either factor start learning?',
      Lab: Factors,
      caption:
        'Each step subtracts half the displayed gradient from each factor, using unrounded values. Changing the start recomputes the same number of updates.',
      takeaway:
        'A starts nonzero so B can learn immediately. Once B moves, A can learn too. This saves training state, but the original weights still need space.',
      explain: 'How does the gradient cross both factors?',
      deeper: (
        <>
          <p>
            The rows of W are {vec(W.slice(0, 4))} and {vec(W.slice(4))}. At the
            default start, A = [0.5, 0.5, 0.5, 0.5], Ax = 1 and B = [0, 0]ᵀ. The
            scores tie. Their gradient g = [−0.5, 0.5]ᵀ gives ∇B = g(Ax) and ∇A
            = (Bᵀg)xᵀ. A zero B blocks the first gradient into A. Updating both
            at once gives B = [0.25, −0.25]ᵀ.
          </p>
          <p>
            The effective weight is W + BA. This rank-one correction has six
            trainable numbers for an eight-entry matrix. More generally, rank r
            costs r(input width + output width). The usual α/r multiplier is one
            here. A real adapter often starts with random A.
          </p>
        </>
      ),
    },
    {
      id: 'qlora',
      label: 'QLoRA',
      title: (
        <>
          How small can the <em>frozen path</em> get?
        </>
      ),
      intro:
        'Keep A and B trainable. QLoRA stores the frozen weights in fewer bits and reconstructs them for arithmetic. Here every four-bit NormalFloat (NF4) code selects one of 16 unevenly spaced numbers. A group of weights shares a scale.',
      tryThis:
        'Change from eight weights per scale to two. Does storage still shrink? Train both adapters for three updates and compare their predictions.',
      Lab: Quantized,
      caption:
        'Both runs start from identical factors and train independently. Byte counts cover the frozen matrix and four-byte scales. All arithmetic after decoding uses browser numbers.',
      takeaway:
        'Scales can eat up the savings in tiny groups. More importantly, both training runs still need a target answer. What if our tutor can only say which reply is better?',
      explain: 'What does this leave out of QLoRA?',
      deeper: (
        <p>
          Divide by the largest absolute weight in each group, round to the
          nearest NF4 entry, then multiply back by the scale. The codebook
          follows bitsandbytes with rounded constants. Production kernels use
          larger blocks and may reconstruct into BF16. The paper also quantizes
          scales and uses paged optimizers. Our byte count omits activations,
          adapters, optimizer state and packing alignment. Compare{' '}
          <a href="/compute/quantization#scales">uniform integer scales</a>.
        </p>
      ),
    },
  ],
  <p>
    Hugging Face TRL supports completion-only loss for prompt and completion
    pairs. LoRA can adapt selected projections throughout a network. QLoRA
    backpropagates through the frozen quantized model into adapters. We isolate
    one output layer and omit the rest of the network.
  </p>,
  [
    [
      'Hugging Face TRL · SFT Trainer',
      'https://huggingface.co/docs/trl/en/sft_trainer',
    ],
    ['Hu et al. · LoRA', '2106.09685'],
    ['Dettmers et al. · QLoRA', '2305.14314'],
    [
      'bitsandbytes · NF4 codebook in get_4bit_type',
      'https://github.com/bitsandbytes-foundation/bitsandbytes/blob/main/bitsandbytes/functional.py',
    ],
  ],
);
