import { useState } from 'react';
import { Playback } from '../../systems/controls';
import { Robot } from '../ui';
import { simulate, tolerance } from './model';
import type { Point, Room, Settings } from './model';

export const fixed = (v: number) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
export const pct = (v: number) => (100 * v).toFixed(1) + '%';

const X = (x: number) => 30 + 44 * x;
const Y = (y: number) => 105 - 44 * y;
const trace = (points: Point[]) =>
  points.map((p) => X(p.x) + ',' + Y(p.y)).join(' ');

export function Aisle({
  room,
  actual,
  paths = [],
  chosen = [],
  observed,
  label,
  guard = false,
}: {
  room: Room;
  actual: Point[];
  paths?: Point[][];
  chosen?: Point[];
  observed?: Point;
  label: string;
  guard?: boolean;
}) {
  const p = actual[actual.length - 1];
  return (
    <svg
      viewBox="0 0 416 228"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- inline SVG carries its own accessible label
      role="img"
      aria-label={label}
      className="aisle-map"
    >
      <rect x="30" y="17" width="352" height="176" fill="var(--paper)" />
      <g stroke="var(--line)" strokeDasharray="2 4">
        {[-1, 0, 1].map((n) => (
          <path key={n} d={`M30 ${Y(n)}h352`} />
        ))}
        {Array.from({ length: 9 }, (_, n) => (
          <path key={n} d={`M${X(n)} 17v176`} />
        ))}
      </g>
      <g fill="var(--ink)" fontSize="14" textAnchor="middle">
        {[-1, 0, 1].map((n) => (
          <text key={n} x={13} y={Y(n) + 5}>
            {n > 0 ? '+1' : n === 0 ? '0' : '−1'}
          </text>
        ))}
        {[0, 2, 4, 6, 8].map((n) => (
          <text key={n} x={X(n)} y={216}>
            {n === 8 ? '8 m' : n}
          </text>
        ))}
      </g>
      {[12, 193].map((y) => (
        <g key={y}>
          <rect x="28" y={y} width="356" height="5" rx="2" fill="var(--ink)" />
          {Array.from({ length: 8 }, (_, i) => (
            <path
              key={i}
              d={`M${34 + i * 44} ${y + 2.5}h36`}
              stroke="var(--sand)"
              strokeWidth="2"
            />
          ))}
        </g>
      ))}
      {room.trolley !== null && (
        <g transform={`translate(${X(3)} ${Y(room.trolley)})`}>
          {guard && (
            <rect
              x={0}
              y={-44 * (room.radius + 0.12)}
              width={44}
              height={88 * (room.radius + 0.12)}
              fill="none"
              stroke="var(--accent)"
              strokeDasharray="3 3"
            />
          )}
          <rect
            x={0}
            y={-44 * room.radius}
            width={44}
            height={88 * room.radius}
            rx="1"
            fill="var(--sand)"
            stroke="var(--golden)"
            strokeWidth={1.5}
          />
          <path
            d="M6 -18H38M6 18H38M11 -12v24m7 -24v24m7 -24v24m7 -24v24"
            stroke="var(--golden)"
            strokeWidth={3}
            opacity=".72"
          />
        </g>
      )}
      <path
        d={`M${X(8)} ${Y(room.goal + tolerance)}v${88 * tolerance}`}
        stroke="var(--teal)"
        strokeWidth="7"
      />
      <path d={`M388 ${Y(room.goal)}l10 -6v12Z`} fill="var(--teal)" />
      <g fill="none" strokeLinejoin="round" strokeLinecap="round">
        {paths.map((path, i) => (
          <polyline
            key={i}
            points={trace(path)}
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeDasharray="2 5"
            opacity=".64"
          />
        ))}
        {chosen.length > 0 && (
          <polyline
            points={trace(chosen)}
            stroke="var(--accent)"
            strokeWidth="3.2"
            strokeDasharray="7 5"
          />
        )}
        <polyline points={trace(actual)} stroke="var(--teal)" strokeWidth="4" />
      </g>
      {actual.slice(0, -1).map((q, i) => (
        <circle
          key={i}
          cx={X(q.x)}
          cy={Y(q.y)}
          r="3"
          fill="var(--paper)"
          stroke="var(--teal)"
          strokeWidth="2"
        />
      ))}
      <Robot x={X(p.x)} y={Y(p.y)} size={23} />
      {observed && (
        <circle
          cx={X(observed.x)}
          cy={Y(observed.y)}
          r="5"
          stroke="var(--accent)"
          strokeWidth="2"
          fill="var(--paper)"
        />
      )}
    </svg>
  );
}

// Parent keys the replay by settings to cancel playback when the experiment changes.
export function Replay({
  cfg,
  initial = 0,
}: {
  cfg: Settings;
  initial?: number;
}) {
  const { frames } = simulate(cfg);
  const [time, seek] = useState(Math.min(initial, frames.length - 1));
  const f = frames[time];
  const best = f.plan.best;
  const done = f.outcome;
  const gap = Math.abs(f.p.y - cfg.goal);
  const gapText =
    done === 'Missed' && fixed(gap) === fixed(tolerance)
      ? 'just over ' + fixed(tolerance)
      : fixed(gap);
  const prediction = best?.points[f.index];
  return (
    <div className="aisle-replay">
      <Aisle
        room={cfg}
        guard={cfg.guard}
        actual={frames.slice(0, time + 1).map((k) => k.p)}
        paths={
          done
            ? []
            : f.plan.candidates.filter((c) => c !== best).map((c) => c.points)
        }
        chosen={best?.points}
        observed={cfg.noise && !done ? f.observed : undefined}
        label={`Step ${time}. Base at ${fixed(f.p.x)}, ${fixed(f.p.y)} m. ${done ?? best?.route}.`}
      />
      <div className="aisle-key">
        <span>Travelled</span>
        <span>Forecast</span>
        {cfg.noise > 0 && <span>○ Sensor</span>}
        <span>▮ Shelf</span>
      </div>
      <Playback
        frame={time}
        max={frames.length - 1}
        onChange={seek}
        delay={600}
      />
      <div className="sys-result" aria-live="polite">
        <strong>{done ?? best?.route}</strong> · ({fixed(f.p.x)}, {fixed(f.p.y)}
        ) m
        {done ? (
          <p>
            {done === 'Delivered' || done === 'Missed'
              ? `Shelf error ${gapText} m. Limit ${tolerance} m.`
              : done === 'Guard stop'
                ? 'The monitor vetoed the next move.'
                : done === 'Contact'
                  ? 'The executed path reached a boundary.'
                  : 'All five proposals failed the forecast check.'}
          </p>
        ) : (
          best && (
            <p>
              Tick {time + 1} · move {f.index + 1} of {best.actions.length} in
              this plan. Command {fixed(best.actions[f.index])} m.
              <br /> Forecast y from {fixed(best.points[f.index].y)} m to{' '}
              {fixed(best.points[f.index + 1].y)} m. The same command would
              shift the base by{' '}
              {fixed(
                cfg.actual.gain * best.actions[f.index] + cfg.actual.drift,
              )}{' '}
              m on this floor if the way is clear.
            </p>
          )
        )}
        {cfg.noise > 0 && !done && (
          <p>
            Sensor y {fixed(f.observed.y)} m
            {!cfg.feedback && f.index > 0 ? ' · unused until next plan' : ''}
          </p>
        )}
        {prediction && f.index > 0 && done !== 'Contact' && (
          <p>Predicted y here {fixed(prediction.y)} m</p>
        )}
      </div>
    </div>
  );
}

export function ResultLine({ cfg, label }: { cfg: Settings; label: string }) {
  const result = simulate(cfg);
  const delivered = result.outcome === 'Delivered';
  return (
    <div className="aisle-row">
      <span>{label}</span>
      <strong style={{ color: delivered ? 'var(--teal)' : 'var(--golden)' }}>
        {result.outcome}
      </strong>
      <span>{fixed(result.final.x)} m along</span>
    </div>
  );
}
