import { fmt } from '../../modern/ui';

export type Point = [number, number];

interface Props {
  label: string;
  ticks: number[];
  points: Point[];
  cursor: Point;
  top: number;
  bottom: number;
  slope?: number;
  previous?: Point;
  history?: boolean;
}

// Both training plots share vertical limits. Background paths show the full
// objective or its observed values, never a projected future training loss.
export function LossPlot({
  label,
  ticks,
  points,
  cursor,
  top,
  bottom,
  slope,
  previous,
  history = false,
}: Props) {
  const left = ticks[0],
    right = ticks[ticks.length - 1];
  const x = (v: number) => 42 + (276 * (v - left)) / (right - left);
  const y = (v: number) => 104 - (94 * (v - bottom)) / (top - bottom);
  const [offset, loss] = cursor;
  const line = (path: Point[]) =>
    path.map(([a, b]) => [x(a), y(b)].join(',')).join(' ');
  // Keep both ends of the tangent inside the visible domain.
  const length =
    slope === undefined
      ? 0
      : Math.min(
          1,
          offset - left,
          right - offset,
          (loss - bottom) / Math.abs(slope),
          (top - loss) / Math.abs(slope),
        );
  return (
    <figure className="tg-plot">
      <figcaption>
        <b>{label}</b>
        <span>Loss {fmt(loss)}</span>
      </figcaption>
      <svg
        aria-label={
          label +
          '. Current point ' +
          fmt(offset) +
          ', loss ' +
          fmt(loss) +
          (slope !== undefined ? ', slope ' + fmt(slope) : '')
        }
        viewBox="0 0 336 132"
      >
        {[bottom, (top + bottom) / 2, top].map((v) => (
          <g key={v}>
            <line x1="42" y1={y(v)} x2="318" y2={y(v)} stroke="var(--line)" />
            <text x="35" y={y(v) + 4} textAnchor="end">
              {fmt(v)}
            </text>
          </g>
        ))}
        {ticks.map((v) => (
          <g key={v}>
            <line x1={x(v)} y1="104" x2={x(v)} y2="109" stroke="var(--muted)" />
            <text x={x(v)} y="126" textAnchor="middle">
              {fmt(v)}
            </text>
          </g>
        ))}
        <path d="M42 10V104H318" fill="none" stroke="var(--muted)" />
        <polyline
          points={line(points)}
          stroke="var(--teal)"
          strokeWidth="2.5"
          fill="none"
        />
        {history &&
          points.map(([a, b], i) => (
            <circle key={i} cx={x(a)} cy={y(b)} r="2.8" fill="var(--teal)" />
          ))}
        {previous && (
          <circle
            cx={x(previous[0])}
            cy={y(previous[1])}
            r="4.5"
            fill="var(--paper)"
            stroke="var(--teal)"
            strokeWidth="2"
          />
        )}
        <path
          d={'M' + x(offset) + ' ' + y(loss) + ' V104'}
          stroke="var(--accent)"
          strokeDasharray="3 3"
        />
        {slope !== undefined && (
          <polyline
            points={line([
              [offset - length, loss - slope * length],
              [offset + length, loss + slope * length],
            ])}
            stroke="var(--accent)"
            strokeWidth="2.5"
            strokeDasharray="5 3"
            fill="none"
          />
        )}
        <circle
          cx={x(offset)}
          cy={y(loss)}
          r="4.6"
          fill="var(--accent)"
          strokeWidth="1.3"
          stroke="var(--paper)"
        />
      </svg>
    </figure>
  );
}
