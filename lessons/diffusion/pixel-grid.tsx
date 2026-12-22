'use client';
import { memo } from 'react';

function PixelGrid({
  values,
  side = 8,
  title,
  caption,
  selected,
  onSelect,
  tone = 'image',
}: {
  values: number[];
  side?: number;
  title: string;
  caption?: string;
  selected?: number;
  onSelect?: (i: number) => void;
  tone?: 'image' | 'signed' | 'error';
}) {
  function color(v: number) {
    if (tone === 'image') {
      const c = Math.round(Math.max(0, Math.min(1, (v + 1) / 2)) * 255);
      return `rgb(${c},${c},${c})`;
    }
    const end =
      tone === 'error'
        ? 'var(--accent)'
        : v >= 0
          ? 'var(--positive)'
          : 'var(--negative)';
    const strength = Math.min(1, Math.abs(v) / (tone === 'error' ? 4 : 3));
    return `color-mix(in srgb, ${end} ${strength * 100}%, var(--zero))`;
  }
  return (
    <figure className="diff-pixels">
      {title && <figcaption>{title}</figcaption>}
      <div
        className="diff-pixel-grid"
        style={{ gridTemplateColumns: `repeat(${side},1fr)` }}
      >
        {values.map((v, i) =>
          onSelect ? (
            <button
              key={i}
              style={{ background: color(v) }}
              className={i === selected ? 'selected' : ''}
              aria-label={`${title}, row ${Math.floor(i / side) + 1}, column ${(i % side) + 1}: ${v.toFixed(3)}`}
              aria-pressed={i === selected}
              tabIndex={i === (selected ?? 0) ? 0 : -1}
              onKeyDown={(ev) => {
                const next =
                  ev.key === 'ArrowUp'
                    ? i - side
                    : ev.key === 'ArrowDown'
                      ? i + side
                      : ev.key === 'ArrowLeft' && i % side > 0
                        ? i - 1
                        : ev.key === 'ArrowRight' && i % side < side - 1
                          ? i + 1
                          : null;
                if (next === null || next < 0 || next >= values.length) return;
                ev.preventDefault();
                ev.currentTarget.parentElement
                  ?.querySelectorAll('button')
                  [next]?.focus();
                onSelect(next);
              }}
              onClick={() => onSelect(i)}
            />
          ) : (
            <span
              key={i}
              title={`Row ${Math.floor(i / side) + 1}, column ${(i % side) + 1}: ${v.toFixed(3)}`}
              style={{ background: color(v) }}
            />
          ),
        )}
      </div>
      {caption && <p>{caption}</p>}
    </figure>
  );
}
export default memo(PixelGrid);
