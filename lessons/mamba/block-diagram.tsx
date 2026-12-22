import type { ReactNode } from 'react';

export default function BlockDiagram({ go }: { go: (step: number) => void }) {
  const node = (
    x: number,
    y: number,
    w: number,
    h: number,
    content: ReactNode,
    tone = '',
    step?: number,
  ) => (
    <foreignObject x={x} y={y} width={w} height={h}>
      {step === undefined ? (
        <div className={`m-block-node ${tone}`}>{content}</div>
      ) : (
        <button className={`m-block-node ${tone}`} onClick={() => go(step)}>
          {content}
        </button>
      )}
    </foreignObject>
  );
  return (
    <figure className="m-block-map">
      <section
        className="m-block-scroll"
        // Keyboard users can pan the overflow diagram.
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        aria-label="Mamba block architecture; scroll horizontally on small screens"
      >
        <svg
          className="m-block-diagram"
          viewBox="0 0 640 610"
          aria-label="Input splits into a state branch and a gate branch, which multiply before output projection"
        >
          <defs>
            <marker
              id="mamba-flow-arrow"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path
                d="M1 1 L7 4 L1 7"
                fill="none"
                stroke="var(--accent)"
                strokeWidth="1.2"
              />
            </marker>
            <marker
              id="mamba-gate-arrow"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path
                d="M1 1 L7 4 L1 7"
                fill="none"
                stroke="var(--purple)"
                strokeWidth="1.2"
              />
            </marker>
          </defs>
          <g aria-hidden="true">
            <path
              className="m-block-wire"
              d="M320 74 V92 Q320 104 308 104 H202 Q190 104 190 116 V138"
              markerEnd="url(#mamba-flow-arrow)"
            />
            <path
              className="m-block-wire gate"
              d="M320 74 V92 Q320 104 332 104 H478 Q490 104 490 116 V226"
              markerEnd="url(#mamba-gate-arrow)"
            />
            <path
              className="m-block-wire"
              d="M190 200 V314"
              markerEnd="url(#mamba-flow-arrow)"
            />
            <path
              className="m-block-wire params"
              d="M190 212 H58 Q46 212 46 224 V248"
            />
            <path
              className="m-block-wire params"
              d="M76 296 V348 Q76 356 88 356 H110"
              markerEnd="url(#mamba-flow-arrow)"
            />
            <path
              className="m-block-wire"
              d="M190 398 V426"
              markerEnd="url(#mamba-flow-arrow)"
            />
            <path
              className="m-block-wire"
              d="M190 474 V488 Q190 504 206 504 H300"
              markerEnd="url(#mamba-flow-arrow)"
            />
            <path
              className="m-block-wire gate"
              d="M490 290 V488 Q490 504 474 504 H340"
              markerEnd="url(#mamba-gate-arrow)"
            />
            <path
              className="m-block-wire"
              d="M320 523 V548"
              markerEnd="url(#mamba-flow-arrow)"
            />
            <circle
              cx="320"
              cy="504"
              r="19"
              fill="var(--wash)"
              stroke="var(--gold)"
            />
            <text
              x="320"
              y="510"
              textAnchor="middle"
              fill="var(--gold)"
              fontSize="22"
            >
              ×
            </text>
            <text className="m-block-label" x="201" y="125">
              x · 4 features
            </text>
            <text className="m-block-label" x="501" y="125">
              z · 4 features
            </text>
            <text className="m-block-label" x="202" y="272">
              u
            </text>
            <text className="m-block-label" x="370" y="490">
              gate
            </text>
          </g>
          {node(
            225,
            12,
            190,
            62,
            <>
              <span>Input projection</span>
              <small>2 → 4 + 4</small>
            </>,
            '',
            0,
          )}
          {node(
            110,
            138,
            160,
            62,
            <>
              <span>Causal convolution</span>
              <small>then SiLU · 4 → 4</small>
            </>,
            '',
            1,
          )}
          {node(
            6,
            248,
            134,
            48,
            <>
              <span>Δ, B, C</span>
              <small>from input u</small>
            </>,
            'params',
            2,
          )}
          {node(
            110,
            314,
            160,
            84,
            <>
              <span>Selective scan</span>
              <span className="m-block-cells" aria-hidden="true">
                {Array.from({ length: 8 }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
              <small>state · 4 × 2</small>
            </>,
            'state',
            3,
          )}
          {node(
            410,
            226,
            160,
            64,
            <>
              <span>SiLU(z)</span>
              <small>output gate</small>
            </>,
            'gate',
          )}
          {node(
            100,
            426,
            180,
            48,
            <>
              <span>Readout + direct path</span>
              <small>C · state + D × u</small>
            </>,
          )}
          {node(
            225,
            548,
            190,
            54,
            <>
              <span>Output projection</span>
              <small>4 → 2 features</small>
            </>,
            'output',
          )}
        </svg>
      </section>
      <figcaption className="m-block-caption">
        The state path and gate meet at ×. Select a state-path button to revisit
        its step.
        <span className="m-block-pan-hint">
          Swipe sideways to see both branches.
        </span>
      </figcaption>
    </figure>
  );
}
