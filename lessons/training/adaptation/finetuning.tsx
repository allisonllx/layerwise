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
import { Budget, Retriever } from './adapter-labs';
import { Equation } from '../../../components/equation';
import { W, x, pack, supervision, train } from './model';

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
      <p className="sys-caption">
        Each bar is one share of the mean loss. For 4, take −ln(
        {fmt(probabilities[4])}) and divide by {count}.
      </p>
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
        Slope on the answer score ≈ ({fmt(probabilities[4])} − 1) ÷ {count} ≈{' '}
        <strong>{fmt(gradient)}</strong>
      </Result>
    </Lab>
  );
}

function Factors() {
  const [step, seek] = useState(0);
  const [init, choose] = useState('B zero');
  const [gain, scale] = useState(1);
  const state = train(W, step, init === 'Both zero', gain);
  const { a, b, da, db, h, logits, p, loss } = state;
  return (
    <Lab>
      <Choice
        label="Initial factors"
        options={['B zero', 'Both zero']}
        value={init}
        onChange={choose}
      />
      <Range
        label="Multiply the correction by"
        min={0}
        max={2}
        step={0.5}
        value={gain}
        onChange={scale}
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
          {gain} × B(Ax) ≈ {vec(b.map((v) => gain * v * h))}
        </div>
        <b>Scores after addition · 4 and 5 ≈ {vec(logits)}</b>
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
        {init === 'Both zero' || !gain ? (
          'No change. Both gradients are zero.'
        ) : (
          <>
            Next B ≈ {vec(b)} − 0.5 × {vec(db)} ≈ {vec(state.nextB)}
          </>
        )}
      </Result>
      <Playback frame={step} max={6} onChange={seek} />
      <details className="ad-trace">
        <summary>Trace both paths from the input</summary>
        <div>
          <p>
            We invented x to stand in for the hidden features of “2 + 2 =”. Only
            the first and third entries are 1. The other two weights in each row
            multiply zero.
          </p>
          <p>
            Frozen rows for 4 and 5<br />
            {vec(W.slice(0, 4))}
            <br />
            {vec(W.slice(4))}
          </p>
          <p>
            For 4, add {W[0]} + {W[2]} = 0.5. For 5, add {W[4]} + ({W[6]}) =
            0.5. Both scores start equal.
          </p>
          <p>
            The same two entries of A give {fmt(a[0])} + {fmt(a[2])} ≈ {fmt(h)}.
            Multiply by the first entry of B and the gain to get the correction
            for 4. Repeat with the second entry for 5. Then apply softmax.
          </p>
          <Equation>
            {String.raw`p(4)=\frac{e^{` +
              fmt(logits[0]) +
              '}}{e^{' +
              fmt(logits[0]) +
              '}+e^{' +
              fmt(logits[1]) +
              '}}'}
          </Equation>
        </div>
      </details>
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
              aria-label={`Score for ${i < 4 ? 4 : 5}, column ${1 + (i % 4)}, weight ${v}, code ${samples[i].id.toString(2).padStart(4, '0')}`}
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
        Chance of 4 after {steps} {steps === 1 ? 'update' : 'updates'} above.
        {weights.every((v, i) => x[i % x.length] === 0 || v === W[i]) && (
          <p>
            Why a tie? The input [{x.join(', ')}] uses only columns 1 and 3.
            With two weights per scale, all four weights in those columns decode
            exactly. Both adapters get the same gradients even though other
            weights changed.
          </p>
        )}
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
            Each included target contributes its negative log probability
            divided by the count N. For the answer, let z be the score of 4
            minus that of 5. The answer’s contribution to the mean loss L gives
            this derivative.
          </p>
          <Equation>{String.raw`\frac{\partial L}{\partial z}=\frac{p(4)-1}{N}`}</Equation>
          <p>
            The display rounds values. A real batch can include end tokens and
            must skip or handle examples with no valid labels.
          </p>
        </>
      ),
    },
    {
      id: 'lora',
      label: 'LoRA',
      title: (
        <>
          Can we train a <em>correction?</em>
        </>
      ),
      intro:
        'Full fine-tuning can require gradients and optimizer memory for every weight. Freeze the existing matrix W instead. Low-rank adaptation (LoRA) adds a trainable path beside it. A reduces four inputs to one number. B turns that number into two corrections, one for each answer.',
      tryThis:
        'Step forward once. Why does B move first? Start both factors at zero and try again. What happens if you keep the multiplier at zero?',
      Lab: Factors,
      caption:
        'Train on the answer 4. Each step subtracts half the displayed gradient from both factors, using unrounded values. Changing the controls reruns training from the start.',
      takeaway:
        'With B zero, the model initially behaves just like the frozen base. A nonzero output from A lets B learn. Once B moves, the gradient can reach A too. How much training memory does a path this narrow save?',
      explain: 'Where do the two gradients come from?',
      deeper: (
        <>
          <p>
            Let s be the multiplier and h the single number produced by A. The
            model adds a correction to its two frozen scores.
          </p>
          <Equation>{String.raw`h=Ax,\qquad z=Wx+sBh`}</Equation>
          <p>
            Here z denotes the pair of scores. The gradient g of the loss with
            respect to those scores is the pair of probabilities minus the
            target [1, 0]. Backpropagate through the product. A superscript T
            turns a column into a row.
          </p>
          <Equation>{String.raw`\nabla_B L=shg`}</Equation>
          <Equation>{String.raw`\nabla_A L=s(B^\top g)x^\top`}</Equation>
          <p>
            At the default tie, g = [−0.5, 0.5] and h = 1. With s = 1, the first
            B update gives [0.25, −0.25]. Zero B blocks the initial gradient on
            A. Starting both at zero would also make h zero. A common
            alternative to our fixed A is random initialisation with B still
            zero.
          </p>
          <p>
            Changing s changes both the forward scores and the gradients. A
            learning rate only enters at the update. Both can affect the outcome
            in different ways.
          </p>
        </>
      ),
    },
    {
      id: 'budget',
      label: 'Adapter size',
      title: (
        <>
          How narrow is <em>narrow enough?</em>
        </>
      ),
      intro:
        'Our toy adapter learns six numbers for eight frozen weights. Savings grow with wider layers. Try the same idea in twelve attention layers. Each selected matrix reads 768 numbers and writes 768. Its adapter passes through r intermediate numbers. This limits the rank of its correction to at most r.',
      tryThis:
        'Double r from 8 to 16. Compare the parameter count and the gain. Set α to twice the rank and repeat. Then adapt fewer projections.',
      Lab: Budget,
      caption:
        'Each mark is one intermediate coordinate. The projections are query (Q), key (K), value (V) and output (O). These illustrative square matrices omit biases and other parts of the model.',
      takeaway:
        'A wider adapter can learn more independent directions. More target modules give it more places to intervene. The multiplier sets the strength of each correction. None of these choices tells us which answer to reward.',
      explain: 'How do rank, gain and dropout interact?',
      deeper: (
        <>
          <p>
            For k inputs and d outputs, the frozen matrix W has d × k entries.
            The adapter learns two matrices and uses a gain s.
          </p>
          <Equation>{String.raw`A\in\mathbb R^{r\times k},\quad B\in\mathbb R^{d\times r}`}</Equation>
          <Equation>{String.raw`W_{\rm eff}=W+sBA,\qquad s=\frac{\alpha}{r}`}</Equation>
          <p>
            There are r(k + d) trainable entries. At rank 8 with three
            projections per layer this gives 442,368. Only those entries need
            their own gradients and optimizer states here. Activations and base
            weights still take space.
          </p>
          <p>
            Setting α to twice the rank fixes s at 2. The number of terms in BA,
            their values and the optimizer can still change the actual update
            size. Rank-stabilized LoRA uses{' '}
            <Equation inline>{String.raw`\alpha/\sqrt r`}</Equation> to address
            weak learning at higher ranks.
          </p>
          <p>
            Optional adapter dropout randomly zeros entries of x on the adapter
            path during training. For 10% dropout the survivors are divided by
            0.9. The base sees all inputs. With dropout disabled for inference
            the correction can be merged into W if the storage format permits
            it. Choose rank, dropout and target modules using held-out examples.
          </p>
        </>
      ),
    },
    {
      id: 'retriever',
      label: 'Training a retriever',
      title: (
        <>
          What if the target is <em>a document?</em>
        </>
      ),
      intro:
        'A rider asks about bringing a bike aboard. Our search model prefers a page about parking. Label the boarding policy as the match, freeze both document vectors and train a rank-one adapter on the query. The two pages now compete for probability just as 4 and 5 did.',
      tryThis:
        'Step once at temperature 0.5. Did the right page move ahead? Raise the temperature to 2 and find the step when the ranking changes.',
      Lab: Retriever,
      caption:
        'Two invented unit document vectors. The query’s rightward and upward coordinates give its cosine similarities. The diagonal is a tie. Replaying at a new temperature changes the training gradients. No real encoder or search index is running.',
      takeaway:
        'LoRA chooses which weights to train. The task supplies the loss. A generator scores tokens, a classifier might score labels and this retriever scores documents. Correcting one query says little about unfamiliar searches. Even after adapting it, we still store the frozen model.',
      explain: 'What makes this a contrastive loss?',
      deeper: (
        <>
          <p>
            Start with an invented pooled query vector x. A frozen identity
            matrix copies x. Use gain 1, A = [0.5, 0.5] and a two-entry column B
            starting at zero. Normalise the corrected query to length one. This
            tiny rank-one path demonstrates the gradient without saving
            parameters.
          </p>
          <p>
            The dot product of unit vectors is cosine similarity. Divide the
            scores by temperature τ to obtain the logits. At the start they are
            1.2 and 1.6 for τ = 0.5. The loss compares the positive match
            against all candidates, here just two.
          </p>
          <Equation>{String.raw`L=-\ln\frac{e^{1.2}}{e^{1.2}+e^{1.6}}\approx0.913`}</Equation>
          <p>
            This is a two-candidate InfoNCE objective. Lowering temperature
            sharpens the distribution. It can amplify the gradient for a mistake
            or make it tiny for an easy win. Test both by changing temperature
            before and after learning.
          </p>
          <p>
            In a{' '}
            <a href="/retrieval/contrastive#pairs">
              batch of queries and documents
            </a>
            , align each query with its positive. Other documents supply
            negatives unless they also answer the query. Hard negatives can be
            informative, but labelling a valid answer negative can send training
            in the wrong direction.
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
        'Return to the tutor’s 4 and 5 scores. Keep A and B trainable. QLoRA stores the frozen weights in fewer bits and reconstructs them for arithmetic. Here every four-bit NormalFloat (NF4) code selects one of 16 unevenly spaced numbers. A group of weights shares a scale.',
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
    TRL can compute completion-only loss. In PEFT, target module names depend on
    the model. A feature extraction wrapper still leaves you to choose pooling,
    normalisation and a loss. Our examples adapt a final projection. Real
    encoders can also place adapters throughout the network. QLoRA
    backpropagates through frozen quantized layers into those adapters.
  </p>,
  [
    [
      'Hugging Face TRL · SFT Trainer',
      'https://huggingface.co/docs/trl/en/sft_trainer',
    ],
    ['Hu et al. · LoRA', '2106.09685'],
    [
      'Hugging Face PEFT · LoRA parameters and initialisation',
      'https://huggingface.co/docs/peft/en/developer_guides/lora',
    ],
    [
      'Hugging Face PEFT · Adapter input dropout and scaling',
      'https://github.com/huggingface/peft/blob/main/src/peft/tuners/lora/layer.py',
    ],
    ['Kalajdzievski · Rank-stabilized scaling', '2312.03732'],
    ['van den Oord et al. · InfoNCE, equation 4', '1807.03748'],
    [
      'Karpukhin et al. · Dense passage retrieval and in-batch negatives',
      '2004.04906',
    ],
    ['Dettmers et al. · QLoRA', '2305.14314'],
    [
      'bitsandbytes · NF4 codebook in get_4bit_type',
      'https://github.com/bitsandbytes-foundation/bitsandbytes/blob/main/bitsandbytes/functional.py',
    ],
  ],
);
