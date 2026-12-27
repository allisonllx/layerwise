import { Equation } from '../../../components/equation';
/* eslint-disable nextjs/no-html-link-for-pages -- Reader chapter links use native fragment navigation. */
import { useState } from 'react';
import { Bars, Choice, fmt, Lab, lesson, Range, Result } from '../../modern/ui';
import { pct, Prompt, Runs } from './figures';
import {
  ablations,
  fitProbe,
  lookup,
  probes,
  titles,
  type Title,
} from './model';
import type { Story } from '../../systems/types';
import type { Question } from '../../../components/prediction';

export const story: Story = {
  title: (
    <>
      Which note <em>decided the answer?</em>
    </>
  ),
  setup:
    'Ari borrowed Oak and Bo borrowed Elm. Two assistants leave notes about who borrowed Oak. Both say Ari. You suspect the clerk relies entirely on the first note. How could you test that?',
  options: ['Read both notes again', 'Cover the first note and ask again'],
  responses: [
    'Reading tells you both notes carry the correct name. The clerk could still have used either one.',
    'Covering the first note leaves the clerk guessing despite a correct second note. We can try the same experiment with two signals inside a model.',
  ],
  Visual: ({ choice }) => (
    <div className="sys-stack">
      <Prompt title="Oak" />
      <div className="mi-prompt">
        <span>
          Note 1 <b>{choice === 1 ? 'Hidden' : 'Ari'}</b>
        </span>
        <span>
          Note 2 <b>Ari</b>
        </span>
      </div>
      <p className="mi-sentence">
        Clerk’s reply ·{' '}
        <strong>{choice === 1 ? 'I’ll have to guess.' : 'Ari'}</strong>
      </p>
    </div>
  ),
};

export const transfer: Question = [
  'An image model’s internal numbers predict whether a photo was taken outdoors. A separate probe reads them perfectly. What would test whether they affect the model’s own answer?',
  [
    'Fit a bigger probe',
    'Change the signal, rerun the model and compare its scores',
    'Collect more examples for the probe',
  ],
  1,
  'A probe shows what you can read. Changing the signal tests its effect on the model. Try several replacements and check that unrelated signals stay intact.',
];

const stages = ['Input', 'Attention', 'MLP'] as const;

function Lens() {
  const [title, choose] = useState<Title>('Oak');
  const [stage, focus] = useState<(typeof stages)[number]>('Input');
  const { initial, attended, final, copy, echo, mlp } = lookup(title);
  const rows = [initial, attended, final];
  const current = rows[stages.indexOf(stage)];
  const boWeight = Math.exp(-current.gap);
  return (
    <Lab>
      <Choice
        label="Book to look up"
        options={titles}
        value={title}
        onChange={choose}
      />
      <Prompt title={title} />
      <Choice
        label="Read after"
        options={stages}
        value={stage}
        onChange={focus}
      />
      <table
        className="mi-table"
        aria-label="Residual stream at the final token"
      >
        <thead>
          <tr>
            <th>Stage</th>
            <th>q</th>
            <th>x</th>
            <th>y</th>
            <th>z</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ q, x, y, z }, i) => (
            <tr key={stages[i]} data-selected={stage === stages[i]}>
              <th scope="row">{stages[i]}</th>
              {[q, x, y, z].map((n, j) => (
                <td key={j}>{fmt(n)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sys-caption">
        {stage === 'Input' ? (
          'The title goes in q (+1 for Oak, −1 for Elm). We start z at −0.25 to give Bo a small head start. The two notes x and y are still blank.'
        ) : stage === 'Attention' ? (
          <>
            Each head takes a weighted average of Ari (+1) and Bo (−1). We give
            the matching name 75% of Copy’s attention and 95% of Echo’s.
            <br />
            Copy · x = {fmt(copy[0])} × 1 + {fmt(copy[1])} × (−1) ={' '}
            {fmt(current.x)}
            <br />
            Echo · y = {fmt(echo[0])} × 1 + {fmt(echo[1])} × (−1) ={' '}
            {fmt(current.y)}
          </>
        ) : (
          <>
            The next calculation, a small network called an MLP, doubles the
            part of x beyond 0.25 in either direction. Here 2 × (0.5 − 0.25) =
            0.5. Keep the sign of x and add that change to z.
            <br />z = −0.25 + ({fmt(mlp)}) = {fmt(current.z)}
          </>
        )}
      </p>
      <Result>
        {stage} · gap = x + z = {fmt(current.x)} + ({fmt(current.z)}) ={' '}
        <strong>{fmt(current.gap)}</strong>
        <br />
        {stage === 'MLP' ? 'Final prediction' : 'Early readout'} favours{' '}
        <strong>{current.gap > 0 ? 'Ari' : 'Bo'}</strong>.
      </Result>
      <p className="sys-caption">
        A zero gap gives each name half the chance. To convert this gap into
        shares, give Ari 1 unit and Bo exp({fmt(-current.gap)}) ≈{' '}
        {boWeight.toFixed(4)} units. The exp function raises 2.718… to the power
        shown.
        <br />
        Ari’s share · 1 ÷ (1 + {boWeight.toFixed(4)}) ≈{' '}
        {(100 * current.ari).toFixed(1)}%
      </p>
      <Bars
        names={['Ari', 'Bo']}
        values={[current.ari, 1 - current.ari]}
        limit={1}
        percent
      />
      <details className="sys-investigate">
        <summary>Why reverse the sign of the gap?</summary>
        <p>
          The gap is Ari’s score minus Bo’s. If we count Ari as one unit, Bo’s
          relative weight depends on Bo’s score minus Ari’s. That’s the negative
          of the gap. The resulting conversion is called a sigmoid.
        </p>
        <Equation>{String.raw`\frac{1}{1+e^{-(${fmt(current.gap)})}}\approx ${fmt(current.ari)}`}</Equation>
        <p>
          We chose 3 to 1 odds for Copy and 19 to 1 for Echo on a matching
          title. The next lesson builds these heads. A real model learns the
          projections and may normalise before reading the result.
        </p>
      </details>
    </Lab>
  );
}

function Attribution() {
  const [title, choose] = useState<Title>('Oak');
  const [gain, setGain] = useState(1);
  const r = lookup(title, { gain });
  const noCopy = lookup(title, { gain: 0 });
  return (
    <Lab>
      <Choice
        label="Book to look up"
        options={titles}
        value={title}
        onChange={choose}
      />
      <Prompt title={title} />
      <Range
        label="Copy scale"
        min={0}
        max={2}
        step={0.25}
        value={gain}
        onChange={setGain}
      />
      <p className="sys-caption">Points towards Ari (right) or Bo (left)</p>
      <Bars
        names={['Input', 'Copy', 'Echo', 'MLP', 'Total gap']}
        values={[r.initial.z, r.x, 0, r.mlp, r.final.gap]}
        limit={2.75}
        symmetric
      />
      <p className="sys-caption">
        Copy · {gain} × ({fmt(r.copy[0])} − {fmt(r.copy[1])}) = {fmt(r.x)}. Echo
        writes {fmt(r.y)} to y, which the gap ignores.
        <br />
        MLP ·{' '}
        {Math.abs(r.x) <= 0.25 ? (
          'x is between −0.25 and 0.25, so it adds 0.'
        ) : (
          <>
            Double the excess over 0.25 and keep the sign of x. This adds{' '}
            {fmt(r.mlp)}.
          </>
        )}
      </p>
      <Result>
        Copy adds <strong>{fmt(r.x)}</strong> directly.
        <br />
        Gap change from scale 0 = {fmt(r.final.gap)} − ({fmt(noCopy.final.gap)})
        = <strong>{fmt(r.final.gap - noCopy.final.gap)}</strong>. The MLP adds{' '}
        {fmt(r.mlp)}.
      </Result>
    </Lab>
  );
}

function Probe() {
  const [probe, choose] = useState<(typeof probes)[number]>('Title q');
  const { axis, w, train, held } = fitProbe(probe);
  return (
    <Lab>
      <Choice
        label="Read one coordinate after attention"
        options={probes}
        value={probe}
        onChange={choose}
      />
      <p>
        To turn the first training value into Ari’s +1, multiply by 1 ÷{' '}
        {fmt(train[0].input)} ≈ {fmt(w)}. This also maps the second to Bo’s −1.
        Use that same multiplier below. Positive means Ari, negative means Bo.
      </p>
      {[train, held].map((rows, i) => (
        <div key={i}>
          <p className="sys-caption">
            {i === 0
              ? 'Fit · Oak → Ari, Elm → Bo'
              : 'Held out · Oak → Bo, Elm → Ari'}
          </p>
          <table
            className="mi-table"
            aria-label={i === 0 ? 'Training examples' : 'Held-out examples'}
          >
            <thead>
              <tr>
                <th>Title</th>
                <th>{axis}</th>
                <th>Probe</th>
                <th>Truth</th>
                <th>Hit?</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.title}>
                  <th scope="row">{row.title}</th>
                  <td>{fmt(row.input)}</td>
                  <td>{row.guess}</td>
                  <td>{row.target}</td>
                  <td className={row.hit ? 'mi-good' : 'mi-miss'}>
                    {row.hit ? 'Yes' : 'No'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      <Result>
        Fit {train.filter((row) => row.hit).length}/2 · Held out{' '}
        <strong>{held.filter((row) => row.hit).length}/2</strong>
        <br />
        {probe === 'Title q'
          ? 'The title stays fixed when the names swap.'
          : probe === 'Echo y'
            ? 'Echo follows the swap even though the readout gives y zero weight.'
            : 'Copy follows the swap and contributes directly to the gap.'}
      </Result>
    </Lab>
  );
}

function Ablation() {
  const [title, choose] = useState<Title>('Oak');
  const [ablate, set] = useState<(typeof ablations)[number]>('Neither');
  const base = lookup(title);
  const test = lookup(title, { ablate });
  return (
    <Lab>
      <Choice
        label="Book to look up"
        options={titles}
        value={title}
        onChange={choose}
      />
      <Prompt title={title} />
      <div className="mi-attention">
        {[base.copy, base.echo].map(([a, b], i) => (
          <div key={i}>
            <strong>{i ? 'Echo' : 'Copy'}</strong>
            <div>
              <div className="mi-split" aria-hidden="true">
                <i style={{ width: pct(a) }} />
              </div>
              <div className="mi-labels">
                <span>Ari {pct(a)}</span>
                <span>Bo {pct(b)}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
      <Choice
        label="Zero the output of"
        options={ablations}
        value={ablate}
        onChange={set}
      />
      <Runs
        rows={[
          ['Original', base],
          ['Test', test],
        ]}
      />
      <Result>
        Gap change <strong>{fmt(test.final.gap - base.final.gap)}</strong> ·
        P(Ari) {(100 * base.final.ari).toFixed(1)}% →{' '}
        {(100 * test.final.ari).toFixed(1)}%.
        <br />
        {base.final.gap > 0 ? 'Ari' : 'Bo'} →{' '}
        {test.final.gap > 0 ? 'Ari' : 'Bo'}.{' '}
        {ablate === 'Neither'
          ? 'Both heads are active.'
          : ablate === 'Echo'
            ? 'The y signal disappears. Copy and the MLP still work.'
            : 'Removing Copy also removes the input that drove the MLP.'}
      </Result>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'lens',
      label: 'Logit lens',
      title: (
        <>
          When does a name <em>pull ahead?</em>
        </>
      ),
      intro: (
        <>
          Ari borrowed <em>Oak</em> and Bo borrowed <em>Elm</em>. A tiny model
          predicts the borrower of a repeated title. It keeps four numbers in a{' '}
          <a href="/transformer#residual">residual stream</a>. During attention,
          two readers called Copy and Echo leave notes in x and y. A small
          network called the MLP reads only Copy’s note to update z. Add x and z
          to find the gap between the raw scores, or <b>logits</b>. A positive
          gap favours Ari, a negative one Bo.
        </>
      ),
      tryThis:
        'Keep Oak selected. Step from Input to Attention to MLP. At what point does the score for Ari overtake Bo? Try Elm.',
      Lab: Lens,
      caption:
        'Hand-built lookup model with two possible outputs. A positive logit gap favours Ari. Only the last row determines the final prediction.',
      takeaway:
        'After attention on Oak, x + z = 0.5 − 0.25 = 0.25. Ari already leads. Applying the final scoring rule at an earlier step is the logit lens. How much did each step contribute?',
      explain: 'How does a vector become a probability?',
      deeper: (
        <>
          <p>
            Each row is the activation at one stage for this prompt. The title
            sign q is +1 for Oak and −1 for Elm. Two attention heads write to
            separate coordinates. Each reads a weighted average of the two
            names, with Ari encoded as +1 and Bo as −1.
          </p>
          <p>
            Let D = x + z. The output weights give Ari and Bo logits D/2 and
            −D/2. Their difference is D. A{' '}
            <a href="/transformer#prediction">two-way softmax</a> gives P(Ari) =
            1/(1 + exp(−D)). On Oak after attention, D = 0.5 − 0.25 = 0.25, so
            P(Ari) ≈ 56.2%.
          </p>
          <p>
            We chose the weights and omitted normalisation. In a trained
            language model, earlier layers can use representations poorly
            matched to the final readout. A tuned lens learns a separate
            translation at each depth. Even a good reconstruction cannot tell us
            which computations were necessary.
          </p>
        </>
      ),
    },
    {
      id: 'attribution',
      label: 'Direct logit attribution',
      title: (
        <>
          Who added <em>which points?</em>
        </>
      ),
      intro:
        'Copy writes x and Echo writes y. Then the MLP reads x and changes z. Since the gap is x + z, Copy can help twice. We can count the points each step adds directly, called direct logit attribution, then change Copy’s strength to see its effect through the MLP.',
      tryThis:
        'Start at scale 0, then raise it to 0.5 and 1. When does the gap change by more than Copy adds directly?',
      Lab: Attribution,
      caption:
        'Ari − Bo in logit units. The scale multiplies the Copy output before the MLP runs. Bar lengths share a fixed scale.',
      takeaway:
        'For Oak at scale 1, Copy adds 0.5 directly. It also enables another 0.5 from the MLP. Echo adds nothing directly. Can we still read the right name from Echo?',
      explain: 'Trace the indirect effect through the MLP',
      deeper: (
        <>
          <p>
            On Oak, Copy gives Ari and Bo weights 0.75 and 0.25. Its output is
            scale × (0.75 − 0.25). Echo uses 0.95 and 0.05, so y = 0.9. Elm
            reverses both pairs.
          </p>
          <p>
            Write R(a) = max(0, a). Our small{' '}
            <a href="/modern/block#gate">feed-forward branch</a> uses two ReLU
            units. It adds m(x) = 2[R(x − 0.25) − R(−x − 0.25)] to z. Thus D =
            −0.25 + x + m(x). With x = 0.25 the MLP is silent. At x = 0.5 it
            adds 0.5.
          </p>
          <p>
            The decomposition is additive in logits. Probabilities do not add
            this way. With a final RMSNorm, for example, decomposing one pass
            requires using that pass’s common normalisation scale. A fresh
            intervention can change the scale too.
          </p>
        </>
      ),
    },
    {
      id: 'probes',
      label: 'Linear probes',
      title: (
        <>
          Can a second reader <em>find the name?</em>
        </>
      ),
      intro:
        'Can you guess the borrower from just one number? A linear probe is a separate predictor that learns to multiply that number by a weight. Keep the model fixed and fit the weight using the original borrowers. Now swap the names. A probe relying on title alone should fail.',
      tryThis:
        'Compare Title q with Echo y on the swapped records. Which probe gets both right even though its coordinate has no direct logit contribution?',
      Lab: Probe,
      caption:
        'Two training cases and two counterexamples. The held-out pairings never enter the fit. The probe is separate from the model that predicts the next token.',
      takeaway:
        'Echo and Copy both track the borrower after the swap. We can read the answer from either one. Does taking away either signal change the model’s own answer?',
      explain: 'Fit the probe with a pencil',
      deeper: (
        <>
          <p>
            For input coordinate s and target t = +1 for Ari or −1 for Bo,
            choose w to minimise Σ(ws − t)² on the original records. With no
            intercept, w = Σ(st)/Σ(s²). For Echo the inputs are 0.9 and −0.9, so
            w = 1.8/1.62 ≈ 1.111. Use the sign of ws on the held-out examples.
          </p>
          <p>
            In a larger study, split by template, entity or topic, fit on
            training examples, tune on validation examples and evaluate once on
            a separate test set. Compare with a simple input baseline. A
            powerful probe can solve part of the task itself.
          </p>
        </>
      ),
    },
    {
      id: 'ablation',
      label: 'Head ablation',
      title: (
        <>
          Does sharper attention <em>matter more?</em>
        </>
      ),
      intro: (
        <>
          Echo gives the matching name 95% of its{' '}
          <a href="/transformer#attention">attention</a>. Copy gives it 75%.
          Suppose the sharper head drives the answer. Then silencing Echo should
          hurt more. An ablation replaces a component’s output with a baseline
          and reruns everything downstream. Here the baseline is zero.
        </>
      ),
      tryThis:
        'Predict which removal flips the answer for Oak. Zero Echo, then Copy. Repeat for Elm and compare the gap even if the winning name stays put.',
      Lab: Ablation,
      caption:
        'The strips show attention weights before zeroing. The table shows the writes that reach the stream. Both runs start with z = −0.25.',
      takeaway:
        'Echo points more strongly at the right name, but removing it changes nothing. Removing Copy flips Oak’s answer and weakens Bo’s lead on Elm. How did Copy find the right name?',
      explain: 'What does a null effect rule out?',
      deeper: (
        <>
          <p>
            Here we can inspect every weight. The MLP reads only x, and the
            output reads x + z. Neither reads y. On Elm, removing Copy moves the
            gap from −1.25 to −0.25. The default bias still favours Bo, so
            counting only winning names hides a change.
          </p>
          <p>
            In a learned model, a backup path might take over after ablation.
            Zero can also be unlike any natural activation. Compare several
            baselines, replace activations with ones from matched prompts and
            check more than one output metric before generalising.
          </p>
        </>
      ),
    },
  ],
  <p>
    When researchers find a direction associated with behaviour such as
    agreement, they can first ask whether it predicts agreement on new topics. A
    separate intervention can test whether changing that direction changes the
    answer while preserving other abilities. Both checks need controls for
    wording and answer format.
  </p>,
  [
    [
      'nostalgebraist · The logit lens',
      'https://www.lesswrong.com/posts/AcKRB8wDpdaN6v6ru/interpreting-gpt-the-logit-lens',
    ],
    ['Belrose et al. · The tuned lens', '2303.08112'],
    [
      'Elhage et al. · A mathematical framework for Transformer circuits',
      'https://transformer-circuits.pub/2021/framework/index.html',
    ],
    [
      'TransformerLens · Direct logit attribution and causal tests',
      'https://transformerlensorg.github.io/TransformerLens/generated/demos/Exploratory_Analysis_Demo.html',
    ],
    [
      'Elazar et al. · Amnesic probing',
      'https://aclanthology.org/2021.tacl-1.10/',
    ],
    [
      'ARENA · Linear probe exercises and code',
      'https://github.com/ARENA-education/ARENA_materials/blob/main/infrastructure/chapters/chapter1_transformer_interp/section_3_probing_and_representations/master_1_3_1.py',
    ],
    [
      'Zhang and Nanda · Metrics and methods for activation patching',
      '2309.16042',
    ],
  ],
);
