/* eslint-disable nextjs/no-html-link-for-pages */
import type { Story } from '../../systems/types';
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
      <p className="sys-caption">
        Each column adds one symbol to the question so far. At “=” the tutor has
        read all of “2 + 2 =” and predicts 4.
      </p>
      <Range
        label="Answer score gap z · 4 over 5"
        min={-3}
        max={3}
        step={0.25}
        value={z}
        onChange={set}
      />
      <p className="sys-caption">
        The higher the chance of the recorded token, the smaller its penalty.
        Each bar shows that penalty divided by the number of graded tokens. For
        4, take −ln(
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

function Correction() {
  const [step, seek] = useState(0);
  const [mode, choose] = useState('Connected');
  const base = train(W, 0);
  const trained = train(W, step);
  const active = mode === 'Connected';
  const current = active ? trained : base;
  return (
    <Lab>
      <div className="tg-record">
        <span>2 + 2 =</span>
        <strong>4</strong>
        <small>Answer to learn</small>
      </div>
      <Choice
        label="Adapter"
        options={['Connected', 'Bypassed']}
        value={mode}
        onChange={choose}
      />
      <table className="tg-table">
        <thead>
          <tr>
            <th>Answer</th>
            <th>Frozen score</th>
            <th>Added</th>
            <th>Final score</th>
          </tr>
        </thead>
        <tbody>
          {base.logits.map((score, i) => (
            <tr key={i}>
              <th scope="row">{4 + i}</th>
              <td>{score}</td>
              <td>{fmt(current.logits[i] - score)}</td>
              <td>{fmt(current.logits[i])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Bars
        names={['Chance of 4', 'Chance of 5']}
        values={[current.p, 1 - current.p]}
        limit={1}
        percent
      />
      <Playback frame={step} max={6} onChange={seek} delay={2400} />
      <Result>
        {step} adapter {step === 1 ? 'update' : 'updates'} ·{' '}
        <strong>loss {fmt(current.loss)}</strong>
        <br />
        {!active ? (
          <>
            We still have the adapter’s corrections{' '}
            {vec(trained.b.map((v) => v * trained.h))}. Bypassing it adds zero
            to both scores.
          </>
        ) : !step ? (
          'The scores tie. Both answers get half the probability. Step forward to train only the adapter.'
        ) : (
          <>
            The gap in favour of 4 is now {fmt(current.logits[0])} − (
            {fmt(current.logits[1])}) ≈ {fmt(current.z)}. The original scores
            still tie.
          </>
        )}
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
      <p className="sys-caption">
        A and B are the two factors. The multiplier scales their output during
        both training and prediction. Changing either setting replays from step
        zero.
      </p>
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
          Ax ≈ {fmt(a[0])} + {fmt(a[2])} ≈ {fmt(h)}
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
        {!gain ? (
          'A zero multiplier blocks the correction and both gradients.'
        ) : init === 'Both zero' ? (
          'Changing A alone still multiplies by zero B. Changing B alone still multiplies by zero Ax. Both gradients vanish, so neither factor gets started.'
        ) : (
          <>
            {step === 0
              ? 'B receives 1 from A. Its gradients are the multiplier times the two score slopes, −0.5 and +0.5. Changing A alone still multiplies by zero B.'
              : 'With B now nonzero, changing A can affect the scores too.'}
            <br />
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
  const base = train(weights, 0);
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
              data-used={!!x[i % x.length]}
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
        Weight {W[index]} → code {q.id} → {fmt(q.code)} × scale {q.scale} ≈{' '}
        <b>{fmt(q.decoded)}</b>
      </p>
      <div className="sys-caption">
        For x = {vec(x)}, only the underlined columns 1 and 3 count.{' '}
        {x[index % x.length]
          ? 'The chosen weight enters the sum for ' +
            (index < 4 ? '4' : '5') +
            '.'
          : 'The chosen weight multiplies zero.'}
        {base.logits.map((v, i) => (
          <p key={i}>
            Score for {4 + i} ≈ {weights[4 * i].toFixed(5)}{' '}
            {weights[4 * i + 2] < 0 ? '−' : '+'}{' '}
            {Math.abs(weights[4 * i + 2]).toFixed(5)} ≈ <b>{v.toFixed(5)}</b>
          </p>
        ))}
        Before training, the gap of {base.z.toFixed(5)} gives 4 a{' '}
        {(100 * base.p).toFixed(1)}% chance.
      </div>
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
            Why a tie? With two weights per scale, all four active weights
            decode exactly. Both adapters get the same gradients even though
            other weights changed.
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

export const story: Story = {
  title: (
    <>
      Who writes the <em>question?</em>
    </>
  ),
  setup:
    'You have a notebook full of solved sums. In the app, a child types everything up to “=”. The tutor writes one number. Which parts of each line would you grade to practise just that job?',
  options: ['Grade the whole line', 'Grade the answer'],
  responses: [
    'That also rewards guessing how the child will phrase the question. The tutor could lower its average error just by getting better at predicting “+”.',
    'Exactly. The tutor needs to read every symbol to work out the answer. But we can save all the feedback for the number it writes.',
  ],
  Visual: ({ choice }) => (
    <div className="ad-notebook">
      <div>Child types</div>
      <div>Tutor writes</div>
      <div>
        {['2', '+', '2', '='].map((v, i) => (
          <b key={i} data-grade={choice === 0}>
            {v}
          </b>
        ))}
      </div>
      <div>
        <b data-grade={choice !== null}>4</b>
      </div>
      <small>
        {choice === null
          ? 'One line from the notebook'
          : choice === 0
            ? 'Five predictions graded'
            : 'One prediction graded · the question stays visible'}
      </small>
    </div>
  ),
};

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
        'When a child uses the tutor, they supply “2 + 2 =”. This is inference. The tutor only has to write “4”. Supervised fine-tuning (SFT) can train a model on the whole exchange or just on predicting the tutor’s answer. Either way it reads the prompt.',
      tryThis:
        'Switch to Answer only. What disappears from the grade but stays in the input? Then raise z, the score of 4 minus the score of 5.',
      Lab: Mask,
      caption:
        'Read each column down. Bars show contributions to mean cross-entropy. Prompt probabilities are fixed examples. Only 4 and 5 compete at the answer position.',
      takeaway:
        'Masking removes the loss for predicting prompt tokens. They still shape the answer, so gradients can flow back through their representations. At the starting tie, grading one target gives the answer five times the weight it had among five targets. Which parameters should those gradients change?',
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
      id: 'correction',
      label: 'A frozen model',
      title: (
        <>
          Can a frozen tutor <em>change its answer?</em>
        </>
      ),
      intro: (
        <>
          Grade just the answer. Our tiny tutor gives 4 and 5 the same score,
          0.5 each. Those are raw scores. Softmax turns the tie into equal
          chances.
          <br />
          <br />
          Changing every weight would mean keeping gradients for all of them.
          Instead, freeze the tutor’s weights and train a small extra path
          called an adapter. It reads the same question and suggests how much to
          add to each score.
        </>
      ),
      tryThis:
        'Take one step. Bypass the adapter, then reconnect it. Which two numbers never moved?',
      Lab: Correction,
      caption:
        'Each step trains on the same answer, 4. The switch lets you test each saved step with or without the adapter. Scores are rounded for display.',
      takeaway:
        'One step adds 0.25 to the score for 4 and subtracts 0.25 from the score for 5. The chance of 4 rises from 50% to 62.2%. We improved one prediction. We still need to see how those two corrections were learned.',
      explain: 'Where did the tied scores come from?',
      deeper: (
        <>
          <p>
            Use four invented numbers x = [1, 0, 1, 0] to stand in for how
            earlier layers represent this prompt. Our frozen matrix W has two
            rows of four weights. Multiply the weights in each row by the
            matching entries of x and add. Only columns one and three survive.
          </p>
          <p>
            For 4, {vec(W.slice(0, 4))} gives 0.375 + 0.125 = 0.5. For 5,{' '}
            {vec(W.slice(4))} gives 0.75 − 0.25 = 0.5.
          </p>
          <p>
            After the first correction the scores are 0.75 and 0.25. Divide each
            exponential by their sum to see the new chance of 4.
          </p>
          <Equation>{String.raw`\frac{e^{0.75}}{e^{0.75}+e^{0.25}}\approx0.622`}</Equation>
        </>
      ),
    },
    {
      id: 'lora',
      label: 'LoRA',
      title: (
        <>
          Which half learns <em>first?</em>
        </>
      ),
      intro: (
        <>
          Open the adapter. The question arrives as four invented features x.
          The frozen matrix W still gives each answer 0.5. Low-rank adaptation
          (LoRA) computes the correction in two stages.
          <br />
          <br />
          A is a row of four weights. Multiply each by its feature and add. With
          the default weights, only the first and third features contribute.
          That gives 0.5 + 0.5 = 1. B is a column of two weights. Multiply both
          by that one number to get the corrections for 4 and 5. Starting B at
          zero keeps the tutor’s first prediction intact.
        </>
      ),
      tryThis:
        'Take one step. Look for the two corrections you saw earlier. Switch to Both zero at that same step. Can more steps break the tie?',
      Lab: Factors,
      caption:
        'Each gradient tells how loss would change if one weight rose a little. To train on 4, subtract half of each slope from its weight. All updates use unrounded values.',
      takeaway:
        'A turns each prompt into one number. It can only stretch, shrink or reverse the pair of corrections in B. This single direction is what rank one means here. What if the task needs more directions?',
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
        'Our adapter learns six numbers for eight frozen weights. Try a wider layer with 768 inputs and 768 outputs. Give A a row for each of r intermediate numbers. Each gets its own column in B, so we can mix up to r independent directions. A setting called α controls the multiplier, or gain, through α divided by r.',
      tryThis:
        'Double r from 8 to 16. Compare the parameter count and the gain. Set α to twice the rank and repeat. Then adapt fewer projections.',
      Lab: Budget,
      caption:
        'Each mark is one intermediate coordinate. Each selected matrix gets its own adapter in each of 12 layers. The projections are query (Q), key (K), value (V) and output (O). These illustrative square matrices omit biases and other parts of the model.',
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
        'A rider asks about bringing a bike aboard. The search model prefers the parking page. Picture the boarding page as an arrow pointing right and parking as one pointing up. Keep both fixed. Train a fresh adapter of the same two-stage design to turn the question arrow towards boarding.',
      tryThis:
        'Step once at temperature 0.5. Did the right page move ahead? Raise the temperature to 2 and find the step when the ranking changes.',
      Lab: Retriever,
      caption:
        'The diagonal is a tie. Dividing both scores by a smaller temperature exaggerates the gap before softmax, changing how the adapter learns. We use invented vectors.',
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
        'Return to the tutor. Both runs reset A to four 0.5s, B to zeros and the multiplier to 1. QLoRA stores the frozen weights in fewer bits and reconstructs them for arithmetic. Here every four-bit NormalFloat (NF4) code selects one of 16 unevenly spaced numbers. Multiply that number by a scale, the largest absolute weight in its group. Smaller groups need more scales.',
      tryThis:
        'Change from eight weights per scale to two. Does storage still shrink? Train both adapters for three updates and compare their predictions.',
      Lab: Quantized,
      caption:
        'Both runs start from identical factors and train independently. Byte counts cover the frozen matrix and four-byte scales. We add unrounded weights and round the display.',
      takeaway:
        'The original tutor needed 16 bytes for its frozen weights. At two weights per scale, four bytes of codes and four separate scales cost 20 bytes. An adapter can save training memory even when this tiny compression scheme costs extra. So far we had an answer key. What if the tutor can only compare replies?',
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
