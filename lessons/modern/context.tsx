/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import type { Story } from '../systems/types';
import type { Question } from '../../components/prediction';
import { Equation } from '../../components/equation';
import { Lab, Choice, Result, lesson, fmt } from './ui';
import { bands, seq, retained, freq } from './model';
import { angularGap, clueBudget, span as training } from './position-model';
import { Pairs, Steps } from './position-controls';
import './order.css';

export const story: Story = {
  title: (
    <>
      Where did the <em>clue</em> go?
    </>
  ),
  setup:
    'You’re reading a mystery with a model trained on up to 4,096 tokens at once. Tokens are pieces of text. The whole book takes 16,384. The detective asks a question on the last page. What happens if we keep just one end of the book?',
  options: ['Read the first 4,096 tokens', 'Read the last 4,096 tokens'],
  responses: [
    'You have the brass key, but you never see the detective’s question. Try the other end.',
    'You see the question. The only mention of brass is gone. To connect them directly, we need to handle a gap almost four times as long as the model practised.',
  ],
  Visual: ({ choice }) => (
    <div className="lw-freq-book">
      <div data-cut={choice === 1}>
        <small>First page</small>
        <b>“The brass key opens the observatory.”</b>
      </div>
      <div className="lw-freq-pages">
        {seq(4).map((i) => (
          <span data-kept={choice === null || i === (choice ? 3 : 0)} key={i}>
            {choice === null
              ? '4,096'
              : i === (choice ? 3 : 0)
                ? 'Keep'
                : 'Cut'}
          </span>
        ))}
      </div>
      <div data-cut={choice === 0}>
        <small>Last page</small>
        <b>“Which key opens the observatory?”</b>
      </div>
    </div>
  ),
};
export const transfer: Question = [
  'Another pair turns only half a revolution across the training window. Under this YaRN rule, what will it do across an 8× window?',
  ['Half a turn', 'Four turns', 'Eight turns'],
  0,
  'Half a turn falls below the lower threshold. Dividing the speed by eight cancels the eightfold increase in distance. This keeps the angular range familiar, but retrieving a clue still needs testing.',
];

const speed = (x: number) => String(Number(x.toPrecision(5)));
const percent = (x: number) => (x * 100).toFixed(1) + '%';
function Stretch() {
  const [s, set] = useState(4),
    [gap, move] = useState(1);
  const last = training * s - 1;
  const before = angularGap(gap),
    after = angularGap(gap / s);
  return (
    <Lab>
      <Steps
        label="Extension"
        min={1}
        max={8}
        unit="×"
        value={s}
        onChange={set}
      />
      <div>
        <b>How far apart are the first and last tokens?</b>
        <div className="ord-ruler">
          <p>Training · slots 0 to 4,095</p>
          <div>
            <i style={{ width: percent(1 / s) }} />
          </div>
          <p>Book · 0 to {last}</p>
          <div>
            <i style={{ width: percent(1 / s) }} />
            <i className="ord-extra" style={{ width: percent(1 - 1 / s) }} />
          </div>
          <p>
            PI · 0 to {last} ÷ {s} ≈ {fmt(last / s)}
          </p>
          <div>
            <i style={{ width: percent(1 / s) }} />
          </div>
        </div>
        <p className="sys-caption">
          {s > 1 ? (
            <>
              Stripes mark the extra length. PI keeps all {last + 1} tokens.
              Slot {last} maps to about {fmt(last / s)}, past the final training
              slot 4,095 but below the window boundary 4,096.
            </>
          ) : (
            'All 4,096 tokens fit in the original window.'
          )}
        </p>
      </div>
      <div>
        On our slowest pair, each slot turns the arrow by 0.001 radians. The gap
        across this book gives {fmt(last * 0.001)} radians before PI and{' '}
        {fmt((last * 0.001) / s)} after. Training reached 4.095.
      </div>
      <Steps label="Token gap" min={1} max={9} value={gap} onChange={move} />
      <div>
        <b>Nearby words · fastest pair, 1 radian per step</b>
        {[1, s].map((scale, i) => (
          <div key={i} className="ord-gap">
            <div>{i ? 'PI' : 'Raw'}</div>
            <div>
              <i style={{ width: percent(gap / (9 * scale)) }} />
            </div>
            <div>{fmt(gap / scale)} rad</div>
          </div>
        ))}
      </div>
      <Result>
        At a gap of {gap}, the turn is {gap} ÷ {s} ≈{' '}
        <strong>{fmt(gap / s)} rad</strong>.{' '}
        {s === 1 ? (
          'Nothing needs to shrink.'
        ) : gap === 1 ? (
          'The hands for “brass” and “key” now point closer together. Try a gap of 5 at 3×.'
        ) : (
          <>
            Imagine two hands starting together. Turn just one. The smaller
            angle between them goes from {fmt(before)} to {fmt(after)} radians.{' '}
            {after > before
              ? 'They end up farther apart! The original turn had already brought the hand back toward its start.'
              : 'They finish closer together here. A smaller turn can also leave them farther apart if the original turn nearly completed a circle.'}
          </>
        )}
      </Result>
    </Lab>
  );
}

function Spectrum({ adaptive = false }: { adaptive?: boolean }) {
  const [s, set] = useState(adaptive ? 4 : 8),
    [i, pick] = useState(adaptive ? 2 : 1);
  const rows = seq(4).map((j) => bands(j, s)),
    b = rows[i],
    rate = adaptive ? b.yarn : b.ntk,
    method = adaptive ? 'YaRN' : 'NTK-aware',
    last = training * s - 1;
  return (
    <Lab>
      <Steps
        label="Extension"
        min={2}
        max={8}
        value={s}
        unit="×"
        onChange={set}
      />
      <Pairs value={i} onChange={pick} />
      <div>
        <p className="sys-caption">
          Speed in radians per token. PI divides each speed by {s}.
        </p>
        <table className="ord-data">
          <thead>
            <tr>
              <th>Pair</th>
              <th>Original</th>
              {adaptive && <th>Turns¹</th>}
              <th>PI</th>
              <th>{method}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, j) => (
              <tr key={j} data-pair={i === j}>
                <th>{j}</th>
                <td>{r.omega}</td>
                {adaptive && <td>{fmt(r.cycles)}</td>}
                <td>{speed(r.pi)}</td>
                <td>{speed(adaptive ? r.yarn : r.ntk)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {adaptive && (
          <p className="sys-caption">
            ¹ Across 4,096 training steps. A full turn is 2π radians.
          </p>
        )}
      </div>
      {adaptive ? (
        <div className="lw-freq-blend">
          <b>
            Pair {i} · {b.omega} × 4,096 ÷ (2π) ≈ {fmt(b.cycles)} turns
          </b>
          <div className="lw-freq-ramp">
            <i style={{ left: percent(b.fast) }} />
          </div>
          <div className="lw-freq-ends">
            <span>≤ 1 · use PI</span>
            <span>≥ 32 · keep original</span>
          </div>
          <p>
            {b.cycles >= 32 ? (
              'This pair has gone round many times. Keep the full step so neighbours still look distinct.'
            ) : b.cycles <= 1 ? (
              'This pair never completed a turn. Use PI so the extended book covers the same arc.'
            ) : (
              <>
                Between 1 and 32 turns, keep a fraction of the original speed in
                the mix. Pair {i} is {fmt(b.cycles - 1)} turns into a span of
                31.
              </>
            )}
          </p>
          <p>
            <b>Original share γ</b>{' '}
            {b.cycles >= 32 ? (
              '= 1'
            ) : b.cycles <= 1 ? (
              '= 0'
            ) : (
              <>
                ≈ ({fmt(b.cycles)} − 1) ÷ 31 ≈ {speed(b.fast)}
              </>
            )}
            . PI supplies the rest, {speed(1 - b.fast)}.
          </p>
          <p>
            {speed(b.fast)} × {b.omega} + {speed(1 - b.fast)} × {speed(b.pi)} ≈{' '}
            <strong>{speed(rate)} rad per step</strong>.
          </p>
        </div>
      ) : (
        <div>
          <b>
            Pair {i} · moving {i} of three steps from fast to slow
          </b>
          <p>
            The exponent moves from 0 to −1 in thirds. At pair {i}, use{' '}
            {i === 0 ? '0' : i === 3 ? '−3/3 = −1' : '−' + i + '/3'}.
          </p>
          <Equation>{String.raw`${b.omega}\times ${s}^{${i === 0 ? '0' : '-' + i + '/3'}}\approx ${speed(rate)}`}</Equation>
          {i === 0
            ? 'Raising a positive number to zero gives 1, so the speed stays unchanged.'
            : i === 3
              ? 'The power −1 divides the speed by the extension factor, exactly like PI.'
              : 'A fractional power slows this pair less than PI would.'}
        </div>
      )}
      <div>
        <b>Pair {i} · how far does it turn?</b>
        <p className="sys-caption">
          Multiply speed by gap. The far gap spans {last} steps. To compare
          whole windows we count turns across {last + 1} steps, up to the
          boundary just beyond the last slot.
        </p>
        <table className="ord-data">
          <thead>
            <tr>
              <th>Gap</th>
              <th>Original</th>
              <th>PI</th>
              <th>{method}</th>
            </tr>
          </thead>
          <tbody>
            {[1, last].map((g) => (
              <tr key={g}>
                <th>{g === 1 ? '1 · near' : g + ' · far'}</th>
                <td>{speed(g * b.omega)}</td>
                <td>{speed(g * b.pi)}</td>
                <td>{speed(g * rate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Result>
        {rate === b.omega
          ? 'The one-step turn stays familiar. Across the book the pair turns farther than it did in training.'
          : Math.abs(rate - b.pi) < 1e-12
            ? 'PI and ' +
              method +
              ' agree on this pair. The book covers about the same angular range as training.'
            : 'This pair keeps ' +
              percent(rate / b.omega) +
              ' of its one-step turn. The longer book now covers more turns than training, fewer than the unscaled book.'}{' '}
        Across {training * s} steps, that’s{' '}
        <strong>{fmt((training * s * rate) / (2 * Math.PI))} turns</strong>.
      </Result>
    </Lab>
  );
}

function Long() {
  const [i, pick] = useState(2),
    [factors, adjust] = useState([1, 2, 3, 4]),
    [keep, retain] = useState(4);
  const f = factors[i],
    w = freq(i),
    start = Math.max(0, keep - 1);
  const mapped = (p: number) => retained(p, f, keep);
  const jump = mapped(start + 1) - mapped(start);
  return (
    <Lab>
      <p>One candidate for a 4× book. Each pair has its own divisor.</p>
      <Pairs value={i} onChange={pick}>
        {(j) => '÷ ' + factors[j]}
      </Pairs>
      <Steps
        label="Pair divisor"
        min={1}
        max={5}
        value={f}
        onChange={(v) => adjust(factors.map((x, j) => (j === i ? v : x)))}
      />
      <Steps
        label="Keep first"
        min={0}
        max={12}
        value={keep}
        onChange={retain}
        unit=" tokens"
      />
      <div>
        <b>
          Pair {i} · {w} rad per original slot
        </b>
        <p className="sys-caption">
          Leave the first {keep} slots alone. Divide each later slot number by{' '}
          {f}. Multiply the mapped slot by {w} to get its angle.
        </p>
        <table className="ord-data">
          <thead>
            <tr>
              <th>Slot</th>
              <th>Rule</th>
              <th>Mapped</th>
              <th>Radians</th>
              <th>Change</th>
            </tr>
          </thead>
          <tbody>
            {seq(4)
              .map((j) => start + j)
              .map((p) => (
                <tr key={p} data-pair={p === start + 1}>
                  <th>{p}</th>
                  <td>{p < keep ? 'keep' : '÷ ' + f}</td>
                  <td>{fmt(mapped(p))}</td>
                  <td>{speed(w * mapped(p))}</td>
                  <td>
                    {p === start ? '—' : speed(w * (mapped(p) - mapped(p - 1)))}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <Result>
        Both gaps span one token. From {start} to {start + 1} the angle changes
        by <strong>{speed(w * jump)} rad</strong>. From {start + 1} to{' '}
        {start + 2} it changes by <strong>{speed(w / f)} rad</strong>.{' '}
        {jump < 0
          ? 'The first step actually goes backwards because the divisor starts there.'
          : jump === 0
            ? 'The first two neighbours now share an angle.'
            : Math.abs(jump - 1 / f) < 1e-10
              ? 'This setting gives both gaps the same turn.'
              : 'The first step crosses the boundary between rules.'}
      </Result>
    </Lab>
  );
}

function Clues() {
  const [s, set] = useState(4),
    [where, place] = useState<'Opening' | 'Middle' | 'End'>('Opening'),
    [budget, change] = useState(256);
  const { length, clue, first, kept, needed } = clueBudget(s, budget, where);
  return (
    <Lab>
      <p>
        One prompt. Save 32 KiB per token for the model to read again. Every
        4,096 tokens cost 128 MiB.
      </p>
      <Steps
        label="Book length"
        min={1}
        max={8}
        unit="×"
        value={s}
        onChange={set}
      />
      <Choice
        label="Position of “brass”"
        options={['Opening', 'Middle', 'End'] as const}
        value={where}
        onChange={place}
      />
      <Choice
        label="Memory for saved keys and values"
        value={String(budget) + ' MiB'}
        options={['128 MiB', '256 MiB', '512 MiB', '1024 MiB']}
        onChange={(v) => change(parseInt(v, 10))}
      />
      <div>
        <b>
          {length} tokens × 32 KiB ÷ 1,024 = {needed} MiB
        </b>
        <div className="lw-freq-window">
          <span style={{ width: percent((length - first) / length) }} />
          <i style={{ left: percent(clue / (length - 1)) }} />
        </div>
        <div className="lw-freq-ends">
          <span>Slot 0</span>
          <span>Question · {length - 1}</span>
        </div>
        <p className="sys-caption">
          The line marks “brass” at slot {clue}. Green covers slots {first} to{' '}
          {length - 1}, the most recent tokens that fit.
        </p>
      </div>
      <Result>
        {kept ? (
          <>
            <strong>Directly available.</strong> The question can still attend
            to the clue. Test whether the model actually answers “brass” rather
            than inferring success from the green bar.
          </>
        ) : (
          <>
            <strong>Outside the cache.</strong> The question cannot read that
            token directly. Keeping every slot would need another{' '}
            {needed - budget} MiB. Changing the rotation rule alone saves no
            bytes.
          </>
        )}
      </Result>
      <details>
        <summary>Where did 32 KiB come from?</summary>A hypothetical model has
        16 layers. Each stores a key and a value for each of 8 heads. Each
        vector holds 64 numbers at 2 bytes each. That’s 16 × 2 × 8 × 64 × 2 =
        32,768 bytes per token. One KiB is 1,024 bytes and one MiB is 1,024 KiB.
      </details>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'stretch',
      label: 'Position Interpolation',
      title: (
        <>
          Can we keep <em>both pages?</em>
        </>
      ),
      intro: (
        <>
          <p className="lead">
            A 16,384-token book starts at slot 0. That leaves 16,383 steps from
            “brass” to the last token of the question. Rotary position
            embeddings (RoPE) turn pairs of numbers in the query and key. Each
            pair turns a fixed amount per token, so a longer gap means a larger
            turn.
          </p>
          <p className="lead">
            Our slowest pair hasn’t even completed a circle in training. Now it
            would go around more than twice. The calculation still works, but
            will the model recognise the new pattern?
          </p>
        </>
      ),
      tryThis:
        'Position Interpolation (PI) divides every position by the extension factor. Compare 1× and 4×. What happens to the gap between “brass” and “key”?',
      Lab: Stretch,
      caption:
        'We count “brass” and “key” as adjacent tokens. Our four pairs turn 1, 0.1, 0.01 and 0.001 radians per step. One revolution is 2π radians, about 6.28.',
      takeaway:
        'Dividing all positions by four makes the book fit the original scale, but it also shrinks the turn between neighbouring words. Could some pairs keep their full one-step turn?',
      explain: 'Why does dividing a position slow the turn?',
      deeper: (
        <>
          <p>
            A pair with speed ω rotates by position p times ω. Dividing every
            position by the extension factor s is equivalent to slowing every
            pair by s.
          </p>
          <Equation>{String.raw`\theta'=\frac p s\,\omega=p\,\frac{\omega}{s}`}</Equation>
          <p>
            The PI paper also fine-tunes the model on longer sequences. No
            weights change in this experiment.
          </p>
        </>
      ),
    },
    {
      id: 'base',
      label: 'NTK-aware scaling',
      title: (
        <>
          Which turns should <em>we keep?</em>
        </>
      ),
      intro: (
        <>
          <p className="lead">
            Suppose we want an 8× window. Keep pair 0 at full speed to help
            separate “brass” from “key”. Slow pair 3 by eight so it still traces
            the same arc. Four pairs leave three intervals between those
            choices.
          </p>
          <p className="lead">
            Because 8 = 2 × 2 × 2, we can halve the fraction of speed kept at
            each interval. Pair 1 keeps half, pair 2 a quarter, pair 3 an
            eighth. That’s the idea behind fixed NTK-aware scaling.
          </p>
          <p className="lead">
            In powers of 8, taking one of those three factors means taking the
            cube root. Dividing by it gives 8<sup>−1/3</sup> = 1/2. From keeping
            everything (power 0) to dividing by eight (power −1), the exponents
            go 0, −⅓, −⅔, −1.
          </p>
        </>
      ),
      tryThis:
        'Select pair 1 at 8×. How much of the original one-step turn does it keep compared with PI?',
      Lab: Spectrum,
      caption:
        'The near gap separates “brass” and “key”. The far gap runs from the clue to the final token. All three columns use exactly the same gaps.',
      takeaway:
        'The aim is to balance local distinctions against unfamiliar long gaps. A pair’s index alone doesn’t say how often it turned during training.',
      explain: 'How does changing the RoPE base produce these exponents?',
      deeper: (
        <>
          <p>
            The name comes from the neural tangent kernel motivation for
            preserving high frequencies. In a head with d rotating coordinates,
            the speed for pair i uses a base b, here 10,000. The fixed rule
            replaces b with a larger base.
          </p>
          <Equation>{String.raw`\omega_i=b^{-2i/d},\quad b'=b\,s^{d/(d-2)}`}</Equation>
          <p>
            Divide the new speed by the original. The b terms cancel and the two
            powers multiply.
          </p>
          <Equation>{String.raw`\omega'_i/\omega_i=s^{-2i/(d-2)}=s^{-i/3}`}</Equation>
          <p>
            The last equality uses d = 8. Other variants change the base with
            sequence length.
          </p>
        </>
      ),
    },
    {
      id: 'bands',
      label: 'YaRN',
      title: (
        <>
          How much of the circle <em>was familiar?</em>
        </>
      ),
      intro: (
        <>
          <p className="lead">
            A hand that only traced part of a circle in training would sweep
            into unfamiliar territory in a longer book. A hand that went around
            dozens of times has already crossed every direction. Slowing it
            would sacrifice some of the distinction between neighbouring words.
          </p>
          <p className="lead">
            YaRN uses the number of training turns as a guide. At one turn or
            less, use PI. At 32 or more, keep the original speed. Between them,
            blend the two speeds.
          </p>
        </>
      ),
      tryThis:
        'Follow pair 2 through the blend at 4×. Switch to pairs 1 and 3. Why does one keep its speed while the other gets divided by four?',
      Lab: () => <Spectrum adaptive />,
      caption:
        'We count turns over a span of 4,096 steps. The first and last training tokens are 4,095 steps apart. We round after calculating. These thresholds are settings from the paper.',
      takeaway:
        'The blend changes how sharply a pair responds to a one-word change in the clue without forcing every pair through equally unfamiliar angles. Turns alone can’t tell us which mix works best on this book. Can we test candidates on text?',
      explain: 'What else does YaRN change?',
      deeper: (
        <>
          <p>
            For training turns r between 1 and 32, γ is the original speed’s
            share of the blend. The remaining share multiplies the PI speed.
          </p>
          <Equation>{String.raw`\gamma=\frac{r-1}{32-1},\quad\omega'=\gamma\omega+(1-\gamma)\frac{\omega}{s}`}</Equation>
          <p>
            We use the paper’s continuous frequency ramp. Some implementations
            ramp across pair indices instead. YaRN also rescales attention
            scores before softmax, changing how concentrated the weights are.
            Seeing many turns does not mean a model saw every combination of
            angles across pairs.
          </p>
        </>
      ),
    },

    {
      id: 'longrope',
      label: 'LongRoPE',
      title: (
        <>
          What if the first words <em>stay put?</em>
        </>
      ),
      intro: (
        <>
          <p className="lead">
            So far every one-step gap gets the same turn within a pair. But our
            model might lean on a familiar opening or use one pair more than
            another. How could we tell?
          </p>
          <p className="lead">
            LongRoPE tries different divisors for each pair and different
            numbers of opening slots to leave untouched. For each candidate the
            model reads the same test passages. How much probability did it give
            to each next token that actually appeared?
          </p>
          <p className="lead">
            A measure called perplexity sums up how surprising those tokens
            were. A very unlikely correct token hurts more than a small miss.
            The search keeps candidates with lower perplexity and tries
            variations and combinations of their settings.
          </p>
        </>
      ),
      tryThis:
        'Keep four slots. Compare the steps from 3 to 4 and 4 to 5. Set Keep first to zero. Why does the difference disappear?',
      Lab: Long,
      caption:
        'You’re editing one illustrative candidate. We compute angles only. We can’t rank candidates without the model and evaluation text.',
      takeaway:
        'A boundary can turn equal gaps into unequal rotations. Even a candidate that predicts the book well on average might miss one crucial word. How do we check the brass key itself?',
      explain: 'Why can a one-token step go backwards?',
      deeper: (
        <>
          <p>
            The paper divides the absolute position p by the pair’s divisor λ
            once the opening k tokens have passed. It doesn’t restart counting
            at k.
          </p>
          <Equation>{String.raw`p'=\begin{cases}p&p<k\\ p/\lambda&p\ge k\end{cases}`}</Equation>
          <p>
            With k = 4 and λ = 3, slot 3 stays at 3 while slot 4 maps to 4/3. To
            compare candidates, give each actual next token a surprise of −log
            p, where p is the probability the model assigned it. A tenfold drop
            in probability adds the same surprise whether we go from 0.5 to 0.05
            or from 0.05 to 0.005. Perplexity is e raised to the mean surprise
            when we use natural logarithms. The paper also explores progressive
            extension with training and a separate stage to recover
            short-context performance.
          </p>
        </>
      ),
    },
    {
      id: 'clues',
      label: 'Checking the clues',
      title: (
        <>
          Can the detective still <em>find the key?</em>
        </>
      ),
      intro: (
        <>
          <p className="lead">
            First ask the question in a short passage. Then bury the same clue
            near the beginning, middle and end of a long book. That separates
            basic comprehension from the challenge of reaching distant evidence.
          </p>
          <p className="lead">
            Before testing a model, check one physical limit. To read old words
            directly during generation, the model keeps their keys and values in
            memory, the KV cache. What if we can keep only the most recent ones?
          </p>
        </>
      ),
      tryThis:
        'With a 4× book and 256 MiB, move “brass” from the opening to the middle. How much memory would keep it available anywhere?',
      Lab: Clues,
      caption:
        'The cutoff here is a policy choice. We discard the oldest entries when space runs out. The bar tests availability, and makes no prediction about the answer.',
      takeaway:
        'A longer position scale lets us describe the distance to “brass”. Keeping its key and value lets the question read it directly. Only testing the answer tells us whether the model used the clue correctly. Can we store the same history more compactly?',
      explain: 'Could a model answer after losing an entry?',
      deeper: (
        <p>
          Later tokens might already carry information from the clue. The model
          could also guess. Change the key material across trials and vary the
          clue position while keeping the rest of the text fixed. Compare
          answers against the new facts, including short prompts. The memory
          estimate excludes model weights, other requests and temporary buffers.
        </p>
      ),
    },
  ],
  <p>
    <a href="/modern/position#frequencies">RoPE</a> gives us one set of
    rotations. PI, NTK-aware scaling, YaRN and LongRoPE offer different ways to
    change them. Microsoft’s Phi-3 Mini 128K configuration, for example,
    publishes separate short and long factors.
  </p>,
  [
    ['Position Interpolation', '2306.15595'],
    ['YaRN · §§3–4 and NTK derivation', '2309.00071'],
    ['LongRoPE · equation 3 and search', '2402.13753'],
    ['Lost in the Middle', '2307.03172'],
    ['KV cache memory · PagedAttention', '2309.06180'],
    [
      'Phi-3 Mini 128K configuration',
      'https://huggingface.co/microsoft/Phi-3-mini-128k-instruct/blob/main/config.json',
    ],
  ],
);
