import type { ReactNode } from 'react';
import type { SystemLesson, Chapter } from '../systems/types';
export { Choice, Range, Playback } from '../systems/controls';
export const fmt = (x: number) => Number(x.toFixed(3)).toString();
export const vec = (x: number[]) => '[' + x.map(fmt).join(', ') + ']';
export function Bars({
  names,
  values,
  limit,
  percent = false,
  symmetric = false,
  active,
}: {
  names: string[];
  values: number[];
  limit?: number;
  percent?: boolean;
  symmetric?: boolean;
  active?: number[];
}) {
  const max = limit ?? Math.max(0.001, ...values.map(Math.abs)),
    signed = symmetric || values.some((v) => v < 0);
  return (
    <div className="ml-bars">
      {values.map((v, i) => (
        <div key={i} className={active && !active.includes(i) ? 'ml-dim' : ''}>
          <span>{names[i]}</span>
          <div className={'ml-rail ' + (signed ? 'ml-signed' : '')}>
            <i
              style={{
                width: (Math.abs(v) / max) * (signed ? 50 : 100) + '%',
                left: signed ? Math.min(50, 50 + (50 * v) / max) + '%' : '0',
                background: v < 0 ? 'var(--accent)' : 'var(--teal)',
              }}
            />
          </div>
          <b>{percent ? (100 * v).toFixed(1) + '%' : fmt(v)}</b>
        </div>
      ))}
    </div>
  );
}
export function Strip({
  values,
  active,
  label,
}: {
  values: (number | string)[];
  active?: boolean[];
  label?: string;
}) {
  return (
    <div>
      {label && <p className="sys-caption">{label}</p>}
      <ul className="ml-strip">
        {values.map((v, i) => (
          <li
            key={i}
            data-lit={active?.[i]}
            aria-label={
              active
                ? String(v) + (active[i] ? ' included' : ' excluded')
                : undefined
            }
          >
            {typeof v === 'number' ? fmt(v) : v}
          </li>
        ))}
      </ul>
    </div>
  );
}
export function Matrix({
  rows,
  selected,
}: {
  rows: boolean[][];
  selected?: number;
}) {
  return (
    <div
      className="ml-grid"
      style={{ gridTemplateColumns: 'repeat(' + rows.length + ',1fr)' }}
    >
      {rows.map((row, i) =>
        row.map((ok, j) => (
          <span
            key={i + '-' + j}
            title={'Query ' + i + ' → key ' + j + (ok ? ' visible' : ' masked')}
            data-on={ok}
            data-focus={i === selected}
          >
            {i === selected && ok ? '•' : ''}
          </span>
        )),
      )}
    </div>
  );
}
export function Result({ children }: { children: ReactNode }) {
  return (
    <div className="sys-result" aria-live="polite">
      {children}
    </div>
  );
}
export function Lab({ children }: { children: ReactNode }) {
  return <div className="sys-stack ml-lab">{children}</div>;
}
export function lesson(
  chapters: Chapter[],
  practice: ReactNode,
  refs: [string, string][],
): SystemLesson {
  return {
    chapters,
    practice,
    sources: refs.map(([title, url]) => [
      title,
      url.startsWith('https:') ? url : 'https://arxiv.org/abs/' + url,
    ]),
  };
}
