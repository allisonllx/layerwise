import { useState } from 'react';
import { Lab, Range, Choice, Bars, Result, lesson, fmt } from './ui';
import { bands, seq, retained } from './model';
function Stretch() {
  const [s, set] = useState(1),
    [gap, move] = useState(1);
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
      <Range label="Token gap" min={1} max={16} value={gap} onChange={move} />
      <svg
        className="ml-orbit"
        viewBox="0 0 350 140"
        aria-label="The second ruler compresses the gap between the same two tokens"
      >
        {[1, s].map((scale, i) => (
          <g key={i} transform={'translate(14 ' + (i * 72 + 20) + ')'}>
            <text>
              {i ? 'Interpolated' : 'Original'} · {fmt(gap / scale)}{' '}
              {gap === scale ? 'radian' : 'radians'}
            </text>
            {seq(17).map((j) => (
              <path key={j} d={'M' + j * 20 + ' 22v14'} stroke="var(--edge)" />
            ))}
            <path d="M0 29H320" stroke="var(--edge)" />
            <path
              d={'M0 29h' + (gap * 20) / scale}
              stroke="var(--teal)"
              strokeWidth="5"
            />
            <circle cy="29" r="6" fill="var(--teal)" />
            <circle
              cx={(gap * 20) / scale}
              cy="29"
              r="5"
              fill="var(--accent)"
            />
          </g>
        ))}
      </svg>
      <Result>
        Position {4096 * s - 1} maps to {fmt((4096 * s - 1) / s)}. Neighbours
        are{' '}
        <strong>
          {fmt(1 / s)} {s === 1 ? 'radian' : 'radians'}
        </strong>{' '}
        apart in this pair.
      </Result>
    </Lab>
  );
}
function Spectrum({ adaptive = false }: { adaptive?: boolean }) {
  const [s, set] = useState(4),
    [kind, choose] = useState(adaptive ? 'YaRN' : 'NTK-aware'),
    [i, pick] = useState(2),
    [factor, adjust] = useState(3),
    [keep, retain] = useState(4);
  const long = kind === 'LongRoPE',
    series = seq(4).map((j) => bands(j, s)),
    f = series.map(({ omega, pi, ntk, yarn }, j) =>
      long
        ? 1 / (i === j ? factor : s)
        : (kind === 'YaRN' ? yarn : kind === 'PI' ? pi : ntk) / omega,
    );
  const b = series[i];
  return (
    <Lab>
      <Choice
        label="Frequency rule"
        options={adaptive ? ['YaRN', 'LongRoPE'] : ['PI', 'NTK-aware']}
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
      <p className="sys-caption">
        Fraction of original rotation per step{' '}
        {long ? 'after the retained prefix' : ''}
      </p>
      <Bars
        names={['0 · fast', '1', '2', '3 · slow']}
        values={f}
        active={[i]}
        limit={1}
        percent
      />
      {long && (
        <div className="ml-pair">
          <Range
            label="Pair divisor"
            min={1}
            max={8}
            value={factor}
            onChange={adjust}
          />
          <Range
            label="Keep first"
            min={0}
            max={12}
            value={keep}
            onChange={retain}
          />
        </div>
      )}
      <Result>
        Pair {i} made {fmt(b.cycles)} turns in 4,096 steps. Across {4096 * s}{' '}
        steps its {long ? 'scaled frequency would make' : 'new turn count is'}{' '}
        <strong>{fmt(b.cycles * f[i] * s)}</strong> turns.
        {long && (
          <>
            {' '}
            For tokens {Math.max(0, keep - 1)} and {Math.max(1, keep)}, the
            mapped positions are{' '}
            {fmt(retained(Math.max(0, keep - 1), factor, keep))} and{' '}
            {fmt(retained(Math.max(1, keep), factor, keep))}.{' '}
            {keep > 0 && 'The change of scale can cause a jump.'}
          </>
        )}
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
          A longer book, <em>the same ruler</em>
        </>
      ),
      intro:
        'Suppose training used 4,096 positions. A longer prompt can take a slow rotary pair into angles it never saw. Position Interpolation (PI) squeezes the new positions into the old range.',
      tryThis:
        'Extend the range fourfold. What happened to two words that used to be a single step apart?',
      Lab: Stretch,
      caption:
        'To see the cost to nearby words, follow a fast RoPE pair. It turns one radian per step (about 57°), replacing the 30° example in the position lesson.',
      takeaway:
        'Dividing every position by s squeezes every gap by s too. Close neighbours lose angular separation.',
      explain: 'Does a longer window cost more?',
      deeper: (
        <p>
          PI uses p′ = p/s. The original work also fine-tunes the model.
          Doubling the token count roughly quadruples the causal pairs in dense
          prefill and doubles a full KV cache, regardless of the position
          formula.
        </p>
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
        'Do we need to squeeze every gap? The fastest pair already saw many full turns. It can still separate nearby words if we leave it alone. A slow pair that barely turned once needs more help.',
      tryThis:
        'Switch between PI and NTK-aware. Compare the turn counts for the fastest and slowest pairs.',
      Lab: Spectrum,
      caption:
        'Eight rotary coordinates form four pairs. Faded rows are the other pairs, ordered by frequency.',
      takeaway:
        'Changing the RoPE base keeps the fastest pair intact and stretches the slowest by the full factor. Intermediate pairs can still enter unfamiliar ranges.',
      explain: 'Which NTK rule is this?',
      deeper: (
        <p>
          With rotary width d and fixed target factor s, replace base b by b ×
          s^(d/(d−2)). Frequency i is multiplied by s^(−2i/(d−2)). Dynamic
          variants adjust scaling with sequence length. Changing the rule
          mid-generation can invalidate previously rotated keys.
        </p>
      ),
    },
    {
      id: 'bands',
      label: 'YaRN and LongRoPE',
      title: (
        <>
          What if we choose <em>each scale?</em>
        </>
      ),
      intro:
        'YaRN uses how often each pair turned during training to decide how much to slow it. LongRoPE searches for individual divisors and can leave the first few token positions unchanged.',
      tryThis:
        'Inspect pair 2. Switch to LongRoPE and vary its divisor. Look at the two positions on either side of the boundary.',
      Lab: () => <Spectrum adaptive />,
      caption:
        'A frequency experiment. The LongRoPE divisors here are hand-set examples. No model is trained or evaluated.',
      takeaway:
        'Keeping a prefix unscaled can break pure shift invariance across the boundary. Only evaluation can tell you which schedule helps a task.',
      explain: 'What else do the papers do?',
      deeper: (
        <p>
          For r training turns, our continuous YaRN blend uses γ =
          clamp((r−1)/31, 0, 1), mixing γ of the original frequency with 1−γ of
          PI. YaRN also scales attention logits. LongRoPE searches using
          validation performance and studies progressive extension and
          short-context recovery. Here other pairs start at the PI divisor.
        </p>
      ),
    },
  ],
  <p>
    PI and LongRoPE began as extension recipes. The YaRN paper documents the
    earlier community NTK-aware rule. Microsoft’s Phi-3 Mini 128K configuration
    publishes separate short and long factors. A context limit alone cannot
    establish reliable retrieval.
  </p>,
  [
    ['Position Interpolation', '2306.15595'],
    ['YaRN · §§3–4 and NTK derivation', '2309.00071'],
    ['LongRoPE', '2402.13753'],
    [
      'Phi-3 Mini 128K configuration',
      'https://huggingface.co/microsoft/Phi-3-mini-128k-instruct/blob/main/config.json',
    ],
  ],
);
