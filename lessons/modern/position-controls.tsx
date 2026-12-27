import { Range } from './ui';
import type { ComponentProps, ReactNode } from 'react';
import { seq } from './model';
import './position-context.css';

export function Pairs({
  value,
  onChange,
  children,
}: {
  value: number;
  onChange: (i: number) => void;
  children?: (i: number) => ReactNode;
}) {
  return (
    <fieldset className="lw-freq-pairs">
      <legend>Choose a pair</legend>
      <div>
        {seq(4).map((i) => (
          <button
            key={i}
            aria-pressed={value === i}
            onClick={() => onChange(i)}
          >
            Pair {i}
            {children && <small>{children(i)}</small>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
export function Steps(props: ComponentProps<typeof Range>) {
  const { min, max } = props,
    stride = Math.ceil((max - min) / 8);
  return (
    <div>
      <Range {...props} />
      <div className="lw-freq-ticks" aria-hidden="true">
        {seq((max - min) / stride + 1).map((i) => (
          <span key={i}>{min + i * stride}</span>
        ))}
      </div>
    </div>
  );
}
