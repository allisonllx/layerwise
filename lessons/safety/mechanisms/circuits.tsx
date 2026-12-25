import { Equation } from '../../../components/equation';
/* eslint-disable nextjs/no-html-link-for-pages -- Reader chapter links use native fragment navigation. */
import { useState } from 'react';
import { Bars, Choice, fmt, Lab, lesson, Result, vec } from '../../modern/ui';
import { pct, Prompt, Runs } from './figures';
import {
  changes,
  decompose,
  dictionary,
  lookup,
  names,
  recipient,
  restore,
  routes,
  signals,
  sites,
  sources,
  titles,
  trace,
  type Source,
  type Title,
} from './model';

function Induction() {
  const [title, choose] = useState<Title>('Oak');
  const [route, change] = useState<(typeof routes)[number]>('Intact');
  const r = lookup(title, { route });
  return (
    <Lab>
      <Choice
        label="Repeated title"
        options={titles}
        value={title}
        onChange={choose}
      />
      <Choice
        label="Previous-token signal at each name"
        options={routes}
        value={route}
        onChange={change}
      />
      <svg
        className="mi-diagram"
        viewBox="0 0 336 188"
        aria-label={
          'Copy attends ' +
          pct(r.copy[0]) +
          ' to Ari and ' +
          pct(r.copy[1]) +
          ' to Bo. Keys ' +
          vec([...r.keys])
        }
      >
        {[0, 1].map((i) => (
          <g key={i} transform={'translate(0 ' + i * 100 + ')'}>
            <rect
              x="1"
              y="10"
              width="57"
              height="42"
              rx="7"
              fill="var(--wash)"
            />
            <text x="30" y="36">
              {titles[i]}
            </text>
            <path
              d="M62 31H94m-8 -6 8 6 -8 6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            />
            <rect
              x="98"
              y="10"
              width="67"
              height="42"
              rx="7"
              fill="var(--mint)"
            />
            <text x="131" y="36">
              {names[i]}
            </text>
            <text x="131" y="73">
              key {fmt(r.keys[i])}
            </text>
            <path
              d={
                'M168 31C215 31 219 ' +
                (i ? -12 : 74) +
                ' 267 ' +
                (i ? -12 : 74)
              }
              fill="none"
              stroke="var(--teal)"
              strokeWidth={2 + r.copy[i] * 10}
            />
            <text x="223" y={i ? 52 : 18}>
              {pct(r.copy[i])}
            </text>
          </g>
        ))}
        <rect x="267" y="60" width="68" height="42" rx="7" fill="var(--pale)" />
        <text x="301" y="86">
          {title}
        </text>
        <text x="301" y="122">
          q {r.initial.q}
        </text>
      </svg>
      <p>
        Copy x = {fmt(r.copy[0])} × 1 + {fmt(r.copy[1])} × (−1) ={' '}
        <strong>{fmt(r.x)}</strong>
      </p>
      <Result>
        Gap = {fmt(r.final.gap)} ·{' '}
        <strong>{r.final.gap > 0 ? 'Ari' : 'Bo'}</strong> leads.{' '}
        {route === 'Erase keys'
          ? 'Both names get equal weight. Only the bias remains.'
          : route === 'Flip keys'
            ? 'The title now matches the wrong name’s key.'
            : 'The title matches the key at ' +
              (title === 'Oak' ? 'Ari' : 'Bo') +
              '.'}
      </Result>
    </Lab>
  );
}

function Patching() {
  const [site, setSite] = useState<(typeof sites)[number]>('None');
  const [title, choose] = useState<Title>('Oak');
  const { clean, corrupt, donor, patched, recovery } = restore(site, title);
  return (
    <Lab>
      <p className="sys-caption">Recipient run · swapped borrowers</p>
      <Prompt title="Oak" swap />
      <Choice
        label="Donor query on original records"
        options={titles}
        value={title}
        onChange={choose}
      />
      <Choice
        label="Replace one activation in the recipient run"
        options={sites}
        value={site}
        onChange={setSite}
      />
      <Runs
        rows={[
          ['Original', clean],
          ['Swapped', corrupt],
          ...(title === 'Elm'
            ? [['Donor', donor] as [string, typeof donor]]
            : []),
          ['Patched', patched],
        ]}
      />
      <Result>
        <strong>{pct(recovery)} recovery</strong> · ({fmt(patched.final.gap)} +
        1.25) / 2
        <br />
        {site === 'None'
          ? 'No replacement yet. The target is the original Oak gap of 0.75.'
          : site === 'Keys'
            ? 'The titles did not move, so the two key pairs already agree.'
            : title === 'Elm'
              ? 'The control donor already points to Bo. This write matches the swapped run.'
              : site === 'Echo'
                ? 'Echo carries Ari’s sign, but its output goes unused.'
                : site === 'MLP'
                  ? 'Half the gap returns. Copy still writes a negative value.'
                  : 'Replacing Copy also changes the MLP. Echo still carries the other name.'}
      </Result>
    </Lab>
  );
}

function IOI() {
  const [actor, choose] = useState<(typeof names)[number]>('Bo');
  const [signal, change] = useState<(typeof signals)[number]>('Intact');
  const { scores, winner, target } = recipient(actor, signal);
  return (
    <Lab>
      <p className="mi-sentence">
        Ari and Bo met at the desk. <strong>{actor}</strong> passed the book to
        …
      </p>
      <Choice
        label="Who passed the book?"
        options={names}
        value={actor}
        onChange={choose}
      />
      <Choice
        label="Signal identifying the giver"
        options={signals}
        value={signal}
        onChange={change}
      />
      <p className="sys-caption">
        Start at Ari +1, Bo 0. Subtract 2 from the name the signal identifies.
      </p>
      <Bars names={['Ari', 'Bo']} values={scores} limit={2} symmetric />
      <Result>
        Intended recipient <strong>{target}</strong> · First-name rule{' '}
        <strong>Ari</strong> · Circuit <strong>{winner}</strong>
        <br />
        {signal === 'Reversed'
          ? 'Reversing the signal suppresses the intended recipient.'
          : signal === 'Removed'
            ? 'Without suppression, the circuit falls back to the first name.'
            : actor === 'Bo'
              ? 'Both hypotheses fit this example. Change the giver.'
              : 'Only the circuit follows the change of giver.'}
      </Result>
    </Lab>
  );
}

function Features() {
  const [source, choose] = useState<Source>('A');
  const [k, setK] = useState('1');
  const d = decompose(source, Number(k));
  const x = (v: number) => 26 + 130 * v;
  const y = (v: number) => 123 - 130 * v;
  const [a, b] = d.activation;
  const [p, q] = d.reconstruction;
  return (
    <Lab>
      <Choice
        label="Source features"
        options={sources}
        value={source}
        onChange={choose}
      />
      <Choice
        label="Keep at most k positive projections"
        options={['1', '2', '3']}
        value={k}
        onChange={setK}
      />
      <svg
        className="mi-diagram mi-vectors"
        viewBox="0 0 322 246"
        aria-hidden="true"
      >
        <path
          d="M26 4V242M6 123H316"
          stroke="var(--muted)"
          strokeDasharray="3 4"
        />
        {dictionary.map(([u, v], i) => (
          <g key={i}>
            <path
              d={'M26 123L' + x(u) + ' ' + y(v)}
              stroke="var(--muted)"
              strokeWidth="2"
            />
            <text x={x(u) + (i === 2 ? 0 : 21)} y={y(v) + (i === 2 ? -18 : 5)}>
              {'ABC'[i]}
            </text>
          </g>
        ))}
        <line
          x1="26"
          y1="123"
          x2={x(a)}
          y2={y(b)}
          stroke="var(--teal)"
          strokeWidth="5"
        />
        <circle cx={x(a)} cy={y(b)} r="5" fill="var(--teal)" />
        <line
          x1="26"
          y1="123"
          x2={x(p)}
          y2={y(q)}
          stroke="var(--accent)"
          strokeWidth="2.5"
          strokeDasharray="6 4"
        />
        <circle
          cx={x(p)}
          cy={y(q)}
          r="9"
          stroke="var(--accent)"
          strokeWidth="3"
          fill="none"
        />
      </svg>
      <div className="mi-legend">
        <span>● Input {vec([...d.activation])}</span>
        <span>○ Rebuilt {vec([...d.reconstruction])}</span>
      </div>
      <table className="mi-table" aria-label="Sparse codes by feature">
        <thead>
          <tr>
            <th>Feature</th>
            <th>A</th>
            <th>B</th>
            <th>C</th>
          </tr>
        </thead>
        <tbody>
          {[d.truth, d.projection, d.code].map((values, i) => (
            <tr key={i}>
              <th scope="row">{['Source', 'After ReLU', 'Kept'][i]}</th>
              {values.map((v, j) => (
                <td key={j}>{fmt(v)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <details className="sys-investigate">
        <summary>How did feature A get that score?</summary>
        <p>
          Project the input onto A = {vec([...dictionary[0]])}. Multiply
          matching coordinates and add. ReLU sets a negative score to zero.
        </p>
        <Equation>{String.raw`\max(0,0.6(${fmt(a)})+0.8(${fmt(b)}))=${fmt(d.projection[0])}`}</Equation>
        <p>
          Keep up to {k} positive scores, breaking ties alphabetically. Multiply
          each retained score by its direction and add. The reconstructed point
          differs from the input by {vec([p - a, q - b])}. Square each
          difference, then add.
        </p>
      </details>
      <Result>
        Squared error <strong>{fmt(d.error)}</strong> ·{' '}
        {d.code.filter(Boolean).length} active
        <br />
        {d.error > 0
          ? 'An extra projection double-counts part of the input.'
          : source === 'A + B'
            ? 'Exact reconstruction, different features. 1.2 C produces the same vector.'
            : source === '1.2 C'
              ? 'The same vector could also come from A + B.'
              : 'Here the recovered code matches the source.'}
      </Result>
    </Lab>
  );
}

function Graph() {
  const [change, choose] = useState<(typeof changes)[number]>('None');
  const { graph, full } = trace(change);
  return (
    <Lab>
      <Choice
        label="Change the Oak lookup"
        options={changes}
        value={change}
        onChange={choose}
      />
      <p className="sys-caption">
        Local graph · keep Copy’s original attention weights
      </p>
      <svg
        className="mi-diagram"
        viewBox="0 0 338 166"
        aria-label={
          'Copy adds ' +
          fmt(graph.x) +
          ' to the gap directly and ' +
          fmt(graph.mlp) +
          ' through the MLP. Bias is −0.25.'
        }
      >
        <path
          d="M83 39H252M66 65Q66 108 117 108M202 108Q234 108 252 55M296 108V68"
          fill="none"
          stroke="var(--teal)"
          strokeWidth="3"
        />
        <path
          d="M243 33L252 39L243 45M107 102L117 108L107 114M242 63L252 55L254 67M290 78L296 68L302 78"
          fill="none"
          stroke="var(--teal)"
          strokeWidth="2"
        />
        <text x="165" y="25">
          Direct
        </text>
        {[
          { x: 1, y: 12, name: 'Copy', value: graph.x },
          { x: 120, y: 81, name: 'MLP', value: graph.mlp },
          { x: 254, y: 108, name: 'Bias', value: graph.initial.z },
          { x: 255, y: 12, name: 'Gap', value: graph.final.gap },
        ].map((item) => (
          <g
            key={item.name}
            transform={'translate(' + item.x + ' ' + item.y + ')'}
          >
            <rect
              width="82"
              height="53"
              rx="8"
              fill={item.name === 'Gap' ? 'var(--pale)' : 'var(--mint)'}
            />
            <text x="41" y="20">
              {item.name}
            </text>
            <text x="41" y="41">
              {fmt(item.value)}
            </text>
          </g>
        ))}
      </svg>
      <table
        className="mi-table"
        aria-label="Attention weights by name slot and resulting gap"
      >
        <thead>
          <tr>
            <th>Run</th>
            <th>Slot 1</th>
            <th>Slot 2</th>
            <th>Gap</th>
          </tr>
        </thead>
        <tbody>
          {[graph, full].map((run, i) => (
            <tr key={i}>
              <th scope="row">{i ? 'Full' : 'Graph'}</th>
              <td>{pct(run.copy[0])}</td>
              <td>{pct(run.copy[1])}</td>
              <td>{fmt(run.final.gap)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Result>
        Gap error |graph − full| ={' '}
        <strong>{fmt(Math.abs(graph.final.gap - full.final.gap))}</strong>
        <br />
        {change === 'None'
          ? 'Both runs start with the same attention pattern.'
          : change === 'Swap names'
            ? 'Only the values moved. Both runs can follow them.'
            : 'The full model changed where it looked. The graph kept the old route.'}
      </Result>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'induction',
      label: 'Induction heads',
      title: (
        <>
          How did Copy <em>find Ari?</em>
        </>
      ),
      intro: (
        <>
          Ari borrowed Oak and Bo borrowed Elm. Repeat Oak and our{' '}
          <a href="/safety/readouts#ablation">tiny model</a> favours Ari. Copy
          attends to a name even though the query is a title. A circuit is a set
          of components working together. Our hypothesis is that an earlier head
          records the previous title at each name, giving Copy a key to match.
        </>
      ),
      tryThis:
        'Erase both keys without moving the names. Then flip the key signs. Which change removes the preference from Copy, and which reverses it?',
      Lab: Induction,
      caption:
        'Hand-built induction mechanism. Each row is one title–name pair. Line thickness gives Copy’s attention to each name. The final gap is the Ari logit minus the Bo logit.',
      takeaway:
        'This is the pattern A B … A → B. An induction head can match the earlier A via a key at B, then copy B. We can break that route. Could we also restore a prediction by replacing one internal value?',
      explain: 'Calculate the two attention weights',
      deeper: (
        <>
          <p>
            The earlier head always copies the previous title sign, +1 for Oak
            and −1 for Elm, to the next name. Copy only attends to name
            positions. At each position its score is q × key × ln(3)/2. For an
            intact matching pair the score difference is ln(3), so the matching
            slot gets 3/(3 + 1). Echo uses ln(19) instead of ln(3) and writes to
            an unused coordinate.
          </p>
          <p>
            Erasing sets both keys to zero and flipping negates both. The
            unchanged name values are +1 and −1. For Copy’s weighted sum x, the
            final gap is x − 0.25 + m(x), where m is the{' '}
            <a href="/safety/readouts#attribution">MLP update</a>.
          </p>
          <p>
            Olsson and colleagues found heads with prefix matching and copying
            behaviour in trained Transformers. Their causal evidence for the
            role of induction heads in learning from context was strongest for
            small attention-only models. This example hard-wires the
            previous-token link and the allowed positions.
          </p>
        </>
      ),
    },
    {
      id: 'patching',
      label: 'Activation patching',
      title: (
        <>
          Which replacement <em>restores the gap?</em>
        </>
      ),
      intro:
        'Swap the names but keep the Oak query. Bo is now the correct completion. In activation patching we transplant a signal from a donor run and recompute the rest. Predict which single write will recover the original Ari − Bo logit gap. Then test whether the donor matters.',
      tryThis:
        'With Oak as donor, try Echo, MLP and Copy. Which restores half the gap? Keep Copy selected and change the donor to Elm.',
      Lab: Patching,
      caption:
        'The target is the original Oak run. Recovery measures movement back towards its gap. A full recovery gives the wrong borrower for the swapped records.',
      takeaway:
        'With Oak as donor, replacing Copy restores the original gap. Replacing the MLP restores only its own contribution. To test a wider circuit we need examples on which plausible explanations disagree.',
      explain: 'What can a successful patch establish?',
      deeper: (
        <>
          <p>
            Original D = 0.5 − 0.25 + 0.5 = 0.75. Swapped D = −0.5 − 0.25 − 0.5
            = −1.25. Recovery is (patched D − swapped D)/(original D − swapped
            D). The denominator here is 2. In general a near-zero denominator is
            unstable and recovery can lie outside 0–100%.
          </p>
          <p>
            Each site refers to an output before addition. The Keys patch
            replaces both previous-token signs at the names. A Copy patch
            changes x and the downstream MLP. An MLP patch changes only its
            output. The control donor asks about Elm on the original records,
            which also points to Bo.
          </p>
          <p>
            A patch tests a particular substitution. It may create an unusual
            combination of activations. Makelov and colleagues showed how a
            subspace patch can recruit a normally dormant pathway. Check other
            donors and prompts, and intervene on the proposed downstream path
            too.
          </p>
        </>
      ),
    },
    {
      id: 'ioi',
      label: 'IOI circuits',
      title: (
        <>
          Who received <em>the book?</em>
        </>
      ),
      intro:
        'In this two-person story the giver passes a book to the other person. Two rules fit the opening example. One always picks the first name. The other uses a signal about the giver to suppress the giver’s own name. This is a miniature indirect object identification (IOI) task.',
      tryThis:
        'Make Ari the giver to separate the predictions. Remove the signal, then reverse it. Why would testing only Bo as giver miss a broken circuit?',
      Lab: IOI,
      caption:
        'Two hand-written rules. Points illustrate suppression in a small decision circuit. No GPT-2 scores are shown.',
      takeaway:
        'One prompt can hide a broken mechanism. In trained models a further problem arises. Even when we find a relevant component, its activity can reflect several things at once.',
      explain: 'How does this compare with GPT-2 small?',
      deeper: (
        <>
          <p>
            Wang and colleagues traced 26 attention heads in seven main groups
            on their IOI task. Some heads, called Name Movers, helped copy
            names. Subject-inhibition heads influenced their queries, reducing
            attention to the earlier subject. The researchers used path patching
            to isolate effects transmitted along particular connections.
          </p>
          <p>
            Our direct point subtraction skips those attention computations and
            the backup heads described in the paper. An informative follow-up
            would vary name order and sentence structure independently. Nainani
            and colleagues found that the circuit reused its components across
            prompt variants, with additional input connections.
          </p>
        </>
      ),
    },
    {
      id: 'features',
      label: 'Sparse autoencoders',
      title: (
        <>
          Can a perfect reconstruction <em>mislead us?</em>
        </>
      ),
      intro:
        'Suppose three signals share two coordinates. Each signal has a direction, and their vectors add. This is superposition. A coordinate that responds to several meanings can look polysemantic. A sparse autoencoder tries to explain an activation with just a few directions from a larger dictionary. Here we know which signals went in.',
      tryThis:
        'Keep one projection. Compare A with A + B, then 1.2 C. Can two different sources have zero error and the same recovered code? On A + B, keep two.',
      Lab: Features,
      caption:
        'A separate, fixed TopK autoencoder with hand-chosen weights. Solid dot shows the input and open ring the reconstruction. The error is the squared distance between them.',
      takeaway:
        'A + B and 1.2 C give exactly the same activation. No decoder can identify their origin from that vector alone. To test a feature interpretation, follow what it changes downstream.',
      explain: 'Work through the encoder and decoder',
      deeper: (
        <>
          <p>
            The unit vectors are A = (0.6, 0.8), B = (0.6, −0.8), C = (1, 0).
            Project the input onto each using a dot product, set negative scores
            to zero with ReLU and keep the k largest, breaking ties
            alphabetically. Rebuild by summing the dictionary vectors weighted
            by the kept scores.
          </p>
          <p>
            For A + B = (1.2, 0), the projections are (0.72, 0.72, 1.2). With k
            = 1 we keep C alone and reconstruct exactly. With k = 2 the extra
            0.72 A adds 0.72² = 0.5184 squared error. Keeping more projections
            in this fixed encoder need not improve the answer.
          </p>
          <p>
            In research the dictionary and encoder are learned across many
            examples. Some methods trade reconstruction loss against a penalty
            on activity. TopK limits how many features can fire. Work on a small
            Transformer and on Claude 3 Sonnet found interpretable features, but
            a feature label remains a hypothesis.
          </p>
        </>
      ),
    },
    {
      id: 'graphs',
      label: 'Attribution graphs',
      title: (
        <>
          What does the graph <em>leave out?</em>
        </>
      ),
      intro:
        'Return to Oak. Draw a graph of Copy’s direct and indirect contributions to the gap. Keep the original attention weights fixed, as in a local attribution analysis. The graph can now explain what the chosen values do. Can it predict what happens when we change how the values are selected?',
      tryThis:
        'Swap the names. Then erase the keys instead. Compare the attention columns before looking at the final gap. When does the graph fail?',
      Lab: Graph,
      caption:
        'Illustration of frozen attention. Both runs recompute the exact toy MLP. Only the full run can redirect attention. No learned transcoder is running here.',
      takeaway:
        'The graph matches the original run yet misses a change of route. A credible mechanism makes predictions we can test in the original model. How many cases, and which ones, would justify a broader safety claim?',
      explain: 'How do researchers trace features across layers?',
      deeper: (
        <>
          <p>
            A sparse autoencoder reconstructs its input. In Anthropic’s circuit
            tracing work, a cross-layer transcoder instead reads a residual
            stream and activates sparse features whose decoder vectors help
            reconstruct MLP outputs at that layer and later layers. This gives
            researchers a replacement model with feature-level connections.
          </p>
          <p>
            For a given prompt they fix attention patterns and normalisation
            denominators and include error terms to account for missing MLP
            output. Edges trace direct contributions to feature inputs or
            logits. The graph depends on that prompt, the learned dictionary and
            which edges are retained. It can omit the reason an attention
            pattern formed.
          </p>
          <p>
            Use a graph to predict an intervention, then test it in the original
            model on new prompts. A failure could reflect the frozen routing,
            reconstruction error or an incorrect feature label. In this example
            only routing differs, so we can isolate the cause.
          </p>
        </>
      ),
    },
  ],
  <p>
    To investigate a safety-relevant behaviour, first construct matched prompts
    where the intended answer changes and a shortcut stays fixed. Compare a
    direct readout with an intervention, check unrelated outputs for side
    effects and repeat on fresh phrasings. A convincing result can still be
    local to the prompts, model and metric tested.
  </p>,
  [
    [
      'Olsson et al. · In-context learning and induction heads',
      'https://transformer-circuits.pub/2022/in-context-learning-and-induction-heads/index.html',
    ],
    ['Zhang and Nanda · Activation patching metrics and methods', '2309.16042'],
    [
      'Makelov et al. · An interpretability illusion for subspace patching',
      '2311.17030',
    ],
    ['Wang et al. · An IOI circuit in GPT-2 small', '2211.00593'],
    [
      'Nainani et al. · Adaptive circuit behaviour under prompt changes',
      '2411.16105',
    ],
    ['Miller et al. · Circuit faithfulness metrics', '2407.08734'],
    [
      'Elhage et al. · Toy models of superposition',
      'https://transformer-circuits.pub/2022/toy_model/index.html',
    ],
    [
      'Bricken et al. · Towards monosemanticity',
      'https://transformer-circuits.pub/2023/monosemantic-features/',
    ],
    [
      'Templeton et al. · Scaling monosemanticity',
      'https://transformer-circuits.pub/2024/scaling-monosemanticity/index.html',
    ],
    ['Gao et al. · Scaling and evaluating sparse autoencoders', '2406.04093'],
    [
      'Ameisen et al. · Circuit tracing methodology',
      'https://transformer-circuits.pub/2025/attribution-graphs/methods.html',
    ],
  ],
);
