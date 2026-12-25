import { useState } from 'react';
import { Equation } from '../../components/equation';
import { Lab, Range, Choice, Result, lesson, fmt } from './ui';
import { bands, seq, retained, freq } from './model';
import './order.css';

const training = 4096;
const speed = (x: number) => String(Number(x.toPrecision(5)));
const percent = (x: number) => (x * 100).toFixed(1) + '%';
const pairs = ['0 · fast', '1', '2', '3 · slow'];
function Stretch() {
  const [s, set] = useState(4),
    [gap, move] = useState(4);
  const last = training * s - 1;
  return (
    <Lab>
      <Range
        label="Extension"
        min={1}
        max={8}
        unit="×"
        value={s}
        onChange={set}
      />
      <div>
        <b>Where does the last token land?</b>
        <div className="ord-ruler">
          <p>Training · slots 0 to 4095</p>
          <div>
            <i style={{ width: percent(1 / s) }} />
          </div>
          <p>Unscaled · slot {last}</p>
          <div>
            <i style={{ width: percent(1 / s) }} />
            <i className="ord-extra" style={{ width: percent(1 - 1 / s) }} />
          </div>
          <p>
            PI · {last} ÷ {s} ≈ {fmt(last / s)}
          </p>
          <div>
            <i style={{ width: percent(1 / s) }} />
          </div>
        </div>
        <p className="sys-caption">
          {s > 1
            ? 'Stripes mark the span beyond 4,096 slots. '
            : 'The original window already fits. '}
          PI maps all {last + 1} tokens into the original green span, with
          positions below 4,096.
        </p>
      </div>
      <Range label="Token gap" min={1} max={16} value={gap} onChange={move} />
      <div>
        <b>Zoom in · fastest pair at 1 radian per step</b>
        {[1, s].map((scale, i) => (
          <div key={i} className="ord-gap">
            <div>{i ? 'PI' : 'Raw'}</div>
            <div>
              <i style={{ width: percent(gap / (16 * scale)) }} />
            </div>
            <div>{fmt(gap / scale)} rad</div>
          </div>
        ))}
      </div>
      <Result>
        {gap} ÷ {s} ≈ {fmt(gap / s)} rad apart.{' '}
        {s === 1 ? (
          'Neighbours keep their original separation.'
        ) : (
          <>
            Even immediate neighbours get only <strong>{percent(1 / s)}</strong>{' '}
            of their original separation.
          </>
        )}
      </Result>
    </Lab>
  );
}
function Spectrum({ adaptive = false }: { adaptive?: boolean }) {
  const [s, set] = useState(4),
    [kind, choose] = useState(adaptive ? 'YaRN' : 'NTK-aware'),
    [i, pick] = useState(2);
  const rows = seq(4).map((j) => {
    const b = bands(j, s);
    const rate = kind === 'PI' ? b.pi : kind === 'YaRN' ? b.yarn : b.ntk;
    return { ...b, rate, ratio: rate / b.omega };
  });
  const b = rows[i],
    turns = (training * s * b.rate) / (2 * Math.PI);
  return (
    <Lab>
      <Choice
        label="Frequency rule"
        options={adaptive ? ['PI', 'NTK-aware', 'YaRN'] : ['PI', 'NTK-aware']}
        value={kind}
        onChange={choose}
      />
      <div className="ml-pair">
        <Range
          label="Extension"
          min={2}
          max={8}
          unit="×"
          value={s}
          onChange={set}
        />
        <Range label="Inspect pair" min={0} max={3} value={i} onChange={pick} />
      </div>
      <div>
        <p className="sys-caption">
          Rotation per step · radians. The bar compares each pair with its own
          original speed.
        </p>
        <table className="ord-data ord-rates">
          <thead>
            <tr>
              <th>Pair</th>
              <th>Original</th>
              <th>{kind}</th>
              <th>Speed kept</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ omega, rate, ratio }, j) => (
              <tr key={j} data-pair={i === j}>
                <th>{pairs[j]}</th>
                <td>{omega}</td>
                <td>{speed(rate)}</td>
                <td>
                  <div
                    className="ord-score"
                    style={{ backgroundSize: percent(ratio) + ' 100%' }}
                  >
                    {percent(ratio)}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <strong>Pair {i}</strong> ·{' '}
        <Equation
          inline
        >{String.raw`\frac{${b.omega}\times4096}{2\pi}\approx ${fmt(b.cycles)}`}</Equation>{' '}
        training turns.
        {kind === 'PI' ? (
          <p>Divide this speed by {s}, just like every other pair.</p>
        ) : kind === 'NTK-aware' ? (
          <>
            <p>
              The exponent runs from 0 for pair 0 to −1 for pair 3. Multiply the
              original speed by
            </p>
            <Equation>{String.raw`${s}^{${i === 0 ? '0' : '-' + i + '/3'}}\approx ${speed(b.ratio)}`}</Equation>
          </>
        ) : (
          <p>
            {b.cycles >= 32
              ? 'At least 32 turns. Keep the original speed.'
              : b.cycles <= 1
                ? 'At most one turn. Use PI.'
                : `Between 1 and 32 turns. Mix ${percent(b.fast)} of the original speed with ${percent(1 - b.fast)} of the PI speed (${speed(b.pi)}).`}
          </p>
        )}
      </div>
      <Result>
        Across {training * s} steps, pair {i} now makes roughly{' '}
        <strong>{fmt(turns)} turns</strong>.
        <Equation>{String.raw`\frac{${speed(b.rate)}\times${training * s}}{2\pi}\approx${fmt(turns)}`}</Equation>
        {b.ratio * s > 1.00001
          ? ' It covers more turns than during training.'
          : ' The longer span covers the same number of turns as training.'}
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
    start = Math.max(0, keep - 1),
    mapped = (p: number) => retained(p, f, keep);
  const jump = mapped(start + 1) - mapped(start);
  return (
    <Lab>
      <p>Candidate for a 4× extension · set a divisor for each pair</p>
      <div className="ord-pairs">
        {factors.map((factor, j) => (
          <div key={j} data-current-pair={i === j}>
            <small>Pair {j}</small>
            <b>÷ {factor}</b>
          </div>
        ))}
      </div>
      <div className="ml-pair">
        <Range label="Inspect pair" min={0} max={3} value={i} onChange={pick} />
        <Range
          label="Pair divisor"
          min={1}
          max={5}
          value={f}
          onChange={(v) => adjust(factors.map((x, j) => (j === i ? v : x)))}
        />
      </div>
      <Range
        label="Keep first"
        min={0}
        max={12}
        value={keep}
        onChange={retain}
        unit=" tokens"
      />
      <div>
        <p className="sys-caption">
          Pair {i} · {w} {w === 1 ? 'radian' : 'radians'} per step before
          scaling. Multiply the mapped slot by this speed to get its angle.
        </p>
        <table className="ord-data">
          <thead>
            <tr>
              <th>Token</th>
              <th>Rule</th>
              <th>Mapped slot</th>
              <th>Radians</th>
            </tr>
          </thead>
          <tbody>
            {seq(4)
              .map((j) => start + j)
              .map((p) => (
                <tr key={p}>
                  <th>{p}</th>
                  <td>{p < keep ? 'keep' : `÷ ${f}`}</td>
                  <td>{fmt(mapped(p))}</td>
                  <td>{speed(w * mapped(p))}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <Result>
        From token {start} to token {start + 1} the mapped position changes by{' '}
        <strong>{fmt(jump)}</strong>.{' '}
        {jump < 0
          ? 'The angle actually moves backwards here.'
          : jump === 0
            ? 'The two neighbours get the same angle here.'
            : 'The angle moves forward here.'}{' '}
        Later steps advance by {speed(w / f)} rad each.
      </Result>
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
          Can RoPE handle a <em>longer book?</em>
        </>
      ),
      intro:
        'A model trained on sequences of up to 4,096 tokens can still calculate rotations for a longer book. But a slow pair turning just 0.001 radians per step has never even made a full turn in one training window. What if the model sees a key and query much farther apart?',
      tryThis:
        'Position Interpolation (PI) divides every position by the extension factor. Compare 1× and 4×. What happens to close neighbours?',
      Lab: Stretch,
      caption:
        'We use four rotary pairs at 1, 0.1, 0.01 and 0.001 radians per step. These replace the single illustrative 30° turn. A full turn is 2π radians, about 6.28.',
      takeaway:
        'The positions fit, but an important distinction between nearby words may get harder to see. Do all four pairs really need to slow down?',
      explain: 'How does a smaller position affect the angle?',
      deeper: (
        <>
          <p>
            A pair with speed ω rotates by the position <i>p</i> times ω.
            Dividing every position by <i>s</i> is equivalent to slowing every
            pair by that factor.
          </p>
          <Equation>{String.raw`\theta'=\frac p s\,\omega=p\,\frac{\omega}{s}`}</Equation>
          <p>
            PI maps slots into the half-open span [0, 4096). At 4× the last slot
            lands at 4095.75, beyond the last integer 4095. The original recipe
            also fine-tunes the model on longer sequences.
          </p>
        </>
      ),
    },
    {
      id: 'base',
      label: 'NTK-aware scaling',
      title: (
        <>
          Which clocks should <em>slow down?</em>
        </>
      ),
      intro:
        'The fastest pair already turns hundreds of times in 4,096 steps. Its speed helps distinguish nearby positions. The slowest pair turns less than once. NTK-aware scaling changes the base number in the frequency formula so the slower pairs stretch more.',
      tryThis:
        'Choose 8×. Compare PI and NTK-aware at pairs 0 and 3. Which one keeps the original angle between neighbours?',
      Lab: Spectrum,
      caption:
        'Eight coordinates make four pairs numbered from 0. To compare windows we count turns over a span of 4,096 steps, while the last training slot is 4,095. Values are rounded after calculation.',
      takeaway:
        'At 8× the four NTK-aware divisors are 1, 2, 4 and 8. Intermediate pairs still cover more turns than before. Perhaps we should check how many they originally made.',
      explain: 'Why divide the index by three?',
      deeper: (
        <>
          <p>
            For rotary width <i>d</i> and pair index <i>i</i> the original speed
            is set by a base <i>b</i>, here 10,000. The fixed NTK-aware rule
            changes that base using extension <i>s</i>.
          </p>
          <Equation>{String.raw`\omega_i=b^{-2i/d},\quad b'=b\,s^{d/(d-2)}`}</Equation>
          <p>With width eight the speed ratio simplifies to</p>
          <Equation>{String.raw`\frac{\omega_i'}{\omega_i}=s^{-2i/(d-2)}=s^{-i/3}`}</Equation>
          <p>
            NTK refers to the neural tangent kernel motivation for protecting
            high frequencies. The rule can be tried without training. A suitable
            base still needs evaluation. Dynamic variants adjust it with length,
            complicating reuse of previously rotated keys.
          </p>
        </>
      ),
    },
    {
      id: 'bands',
      label: 'YaRN',
      title: (
        <>
          How many turns <em>were familiar?</em>
        </>
      ),
      intro:
        'Suppose a different model has a different training window. The same pair might barely turn in one model and repeat many times in the other. YaRN uses the number of training turns to decide which frequencies to protect.',
      tryThis:
        'Inspect pair 2. Compare its new speed under PI and YaRN. Then try pair 1. Why doesn’t that one slow down at all?',
      Lab: () => <Spectrum adaptive />,
      caption:
        'Here we isolate the continuous frequency rule. YaRN also changes the scale of attention scores. Implementations can round the transition boundaries to whole pairs.',
      takeaway:
        'Pairs that hardly turned get full interpolation. Fast pairs keep their local detail. A fixed blend is one choice. Could we test other choices against real text?',
      explain: 'How is the blend calculated?',
      deeper: (
        <>
          <p>
            Let <i>r</i> count rotations across the training span. Below one
            turn use PI, above 32 use the original speed. In between, the
            fraction γ of original speed rises linearly from zero to one.
          </p>
          <Equation>{String.raw`\gamma=\frac{r-1}{32-1}\quad(1\le r\le32)`}</Equation>
          <Equation>{String.raw`\omega'=\gamma\omega+(1-\gamma)\frac{\omega}{s}`}</Equation>
          <p>
            The paper studies both extending an existing model without updates
            and fine-tuning on longer examples. Preserving a few high
            frequencies cannot guarantee the same short-prompt behaviour.
          </p>
        </>
      ),
    },
    {
      id: 'longrope',
      label: 'LongRoPE',
      title: (
        <>
          Should the opening words <em>move at all?</em>
        </>
      ),
      intro:
        'LongRoPE searches over a divisor for each pair. It also tests keeping the first few positions unchanged. Imagine moving a bookmark one word at a time across the point where scaling starts.',
      tryThis:
        'Keep four tokens. With pair 2 at divisor 3, compare slots 3 and 4. Now set Keep first to zero. What happened to the abrupt jump?',
      Lab: Long,
      caption:
        'A hand-set candidate. Only the selected pair changes when you edit a divisor. The original search scores many candidates on validation text.',
      takeaway:
        'Changing the scale partway through can make identical gaps behave differently. Test short prompts and retrieval at the start, middle and end of long ones. Even if they work, keeping all those keys and values costs memory.',
      explain: 'What does a longer window actually promise?',
      deeper: (
        <>
          <p>
            For divisor λ and retained prefix of length <i>k</i>, the paper
            applies the new divisor directly to the absolute position.
          </p>
          <Equation>{String.raw`p'=\begin{cases}p&p<k\\ p/\lambda&p\ge k\end{cases}`}</Equation>
          <p>
            LongRoPE explores search without fine-tuning, progressive extension
            with training and a separate short-context recovery stage. A model
            accepting a long prompt may still miss a fact buried halfway through
            it.
          </p>
        </>
      ),
    },
  ],
  <p>
    PI, NTK-aware scaling, YaRN and LongRoPE are alternative ways to change how
    RoPE treats distance. Microsoft’s Phi-3 Mini 128K configuration publishes
    separate short and long factors. The experiments here compute angles only.
    They cannot predict a model’s accuracy.
  </p>,
  [
    ['Position Interpolation', '2306.15595'],
    ['YaRN · §§3–4 and NTK derivation', '2309.00071'],
    ['LongRoPE · equation 3', '2402.13753'],
    ['Lost in the Middle', '2307.03172'],
    [
      'Phi-3 Mini 128K configuration',
      'https://huggingface.co/microsoft/Phi-3-mini-128k-instruct/blob/main/config.json',
    ],
  ],
);
