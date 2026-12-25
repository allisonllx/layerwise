import type { ReactNode } from 'react';

export function Pair({ children }: { children: ReactNode }) {
  return <div className="robot-pair">{children}</div>;
}

type Mark = { x: number; y: number; size?: number; angle?: number };

// Overhead view. The arrow points in the direction of the base, in SVG degrees.
export function Robot({ x, y, size = 24, angle = 0 }: Mark) {
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${angle}) scale(${size / 32})`}
      stroke="var(--ink)"
      strokeWidth="1.6"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="-11" y="-15" width="19" height="30" rx="4" fill="var(--ink)" />
      <rect
        x="-15"
        y="-10.5"
        width="29"
        height="21"
        rx="6"
        fill="var(--mint)"
      />
      <path d="M-10-6V6" stroke="var(--teal)" strokeWidth="3" />
      <path d="M-4-7L10 0 -4 7 -1 0Z" fill="var(--teal)" stroke="var(--teal)" />
      <path d="M15-5V5" strokeWidth="2" />
    </g>
  );
}

export function Book({ x, y, size = 24, angle = 0 }: Mark) {
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${angle}) scale(${size / 24})`}
      stroke="var(--ink)"
      strokeWidth="1.4"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect
        x="-11"
        y="-13"
        width="22"
        height="28"
        rx="2.5"
        fill="var(--paper)"
      />
      <rect
        x="-11"
        y="-15"
        width="22"
        height="27"
        rx="2.5"
        fill="var(--sand)"
      />
      <path d="M-6-15V12M-3-8H8M-3-4H4" fill="none" />
      <path d="M2 6V15L5 13 8 15V6Z" fill="var(--accent)" stroke="none" />
    </g>
  );
}
