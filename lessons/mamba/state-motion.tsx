import { stateMotion } from './motion';
type Props = {
  reduceMotion: boolean;
  playing: boolean;
  onPlay: () => void;
  before: number;
  kept: number;
  written: number;
  retain: number;
  channel: number;
  coordinate: number;
  phase: number;
  scale: number;
  onPhase: (phase: number) => void;
};
const f = (v: number) => v.toFixed(3);
export default function StateMotion({
  reduceMotion,
  playing,
  onPlay,
  before,
  kept,
  written,
  retain,
  channel,
  coordinate,
  phase,
  scale,
  onPhase,
}: Props) {
  const {
    retained: retainedNow,
    adding,
    current,
  } = stateMotion(
    before,
    kept,
    written,
    reduceMotion ? (phase < 0.42 ? 0 : phase < 0.86 ? 0.46 : 1) : phase,
  );
  const x = (v: number) => 320 + (v / scale) * 250;
  const stage = phase < 0.42 ? 0 : phase < 0.86 ? 1 : 2;
  const titles = [
    'Scale the previous value',
    'Add the new contribution',
    'Carry this value forward',
  ];
  return (
    <section
      className="m-motion"
      aria-label="Animated close-up of the selected state cell"
    >
      <header>
        <span className="section-label">
          UP CLOSE · CHANNEL {channel}, STATE {coordinate}
        </span>
        <div className="m-motion-title">
          <h3>{titles[stage]}</h3>
          <button className="secondary" onClick={onPlay}>
            {playing ? 'Pause' : 'Play sequence'}
          </button>
        </div>
      </header>
      <div className="m-motion-stages" aria-label="Inspect an update stage">
        {['Retain', 'Add', 'Carry forward'].map((label, i) => (
          <button
            key={label}
            aria-pressed={stage === i}
            onClick={() => onPhase([0, 0.46, 1][i])}
          >
            <span>0{i + 1}</span>
            {label}
          </button>
        ))}
      </div>
      <svg
        viewBox="0 0 640 260"
        className="m-motion-scene"
        aria-label={`Teaching interpolation: ${f(before)} scaled by ${f(retain)} gives ${f(kept)}, plus ${f(written)} gives ${f(kept + written)}.`}
      >
        <defs>
          <pattern
            id="m-motion-grid"
            width="25"
            height="25"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M25 0H0V25"
              fill="none"
              stroke="var(--line)"
              strokeWidth=".5"
            />
          </pattern>
        </defs>
        <rect
          x="40"
          y="35"
          width="560"
          height="185"
          rx="12"
          fill="url(#m-motion-grid)"
        />
        <line x1="70" y1="150" x2="570" y2="150" stroke="var(--muted)" />
        <line
          x1="320"
          y1="65"
          x2="320"
          y2="188"
          stroke="var(--muted)"
          strokeDasharray="3 5"
        />
        <text x="70" y="207" textAnchor="middle" className="m-motion-axis">
          −{f(scale)}
        </text>
        <text x="320" y="207" textAnchor="middle" className="m-motion-axis">
          0
        </text>
        <text x="570" y="207" textAnchor="middle" className="m-motion-axis">
          +{f(scale)}
        </text>
        <line
          x1="320"
          y1="150"
          x2={x(before)}
          y2="150"
          stroke="var(--muted)"
          strokeWidth="14"
          strokeLinecap="round"
          opacity=".35"
        />
        <circle
          cx={x(before)}
          cy="150"
          r="11"
          fill="none"
          stroke="var(--muted)"
          strokeDasharray="3 3"
        />
        <line
          x1="320"
          y1="150"
          x2={x(retainedNow)}
          y2="150"
          stroke="var(--accent)"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <g opacity={adding}>
          <line
            x1={x(kept)}
            y1="122"
            x2={x(current)}
            y2="122"
            stroke="var(--purple)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <line
            x1={x(current)}
            y1="122"
            x2={x(current)}
            y2="150"
            stroke="var(--purple)"
            strokeDasharray="3 3"
          />
        </g>
        <circle
          cx={x(current)}
          cy="150"
          r="19"
          fill="var(--gold)"
          opacity=".1"
        />
        <circle
          cx={x(current)}
          cy="150"
          r="8"
          fill="var(--gold)"
          stroke="var(--gold)"
          strokeWidth="2"
        />
        <g
          transform={`translate(${Math.max(91, Math.min(549, x(current)))},68)`}
        >
          <rect
            x="-51"
            y="-19"
            width="102"
            height="36"
            rx="18"
            fill="var(--wash)"
            stroke="var(--gold)"
          />
          <text
            textAnchor="middle"
            y="4"
            fill="var(--gold)"
            fontSize="17"
            fontFamily="monospace"
          >
            {f(current)}
          </text>
        </g>
        <text x="320" y="245" textAnchor="middle" className="m-motion-axis">
          negative ← signed state value → positive
        </text>
      </svg>
      <div className="m-motion-key">
        <span>
          <i />
          Retained history
        </span>
        <span>
          <i />
          New contribution {written < 0 ? '(left)' : '(right)'}
        </span>
        <span>
          <i />
          Current value
        </span>
      </div>
      <p className="m-motion-explanation">
        {stage === 0
          ? `Keep ${(retain * 100).toFixed(1)}% of the previous value. Its sign stays the same as its magnitude shrinks.`
          : stage === 1
            ? `The new contribution is ${f(written)}. Move ${written < 0 ? 'left' : 'right'} from the retained value to add it.`
            : `The updated value is ${f(kept + written)}. It becomes this cell’s previous value at the next position.`}
      </p>
      <label className="m-motion-scrub">
        Inside this update
        <input
          type="range"
          min="0"
          max="1"
          step=".001"
          value={phase}
          onChange={(e) => onPhase(Number(e.target.value))}
        />
      </label>
      <p className="m-motion-note">
        Use the slider to slow down one update. The faint outline marks where
        the cell started. Press Play sequence to follow the same cell across all
        the cards.
      </p>
    </section>
  );
}
