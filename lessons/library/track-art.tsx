// Both illustrations read left to right. Colours carry through from inputs
// to nodes or tokens, using the same inks as the lesson index.
const layers = [
  { x: 186, ys: [49, 93, 137], fill: 'var(--sea)' },
  { x: 244, ys: [27, 71, 115, 159], fill: 'var(--sun)' },
  { x: 302, ys: [49, 93, 137], fill: 'var(--coral)' },
  { x: 360, ys: [71, 115], fill: 'var(--sea)' },
];

function Models() {
  return (
    <>
      <g fill="none" strokeWidth="1.6" stroke="var(--wire)">
        <path d="M120 49H186M120 93H186M120 137H186" strokeDasharray="3 6" />
        {layers
          .slice(1)
          .map(({ x, ys }, i) =>
            ys.map((y) =>
              layers[i].ys.map((start) => (
                <path
                  key={[x, y, start].join('-')}
                  d={`M${layers[i].x} ${start}L${x} ${y}`}
                />
              )),
            ),
          )}
      </g>
      {layers.map(({ x, ys, fill }) =>
        ys.map((y) => (
          <circle key={x + '-' + y} cx={x} cy={y} r="11" fill={fill} />
        )),
      )}
      <g transform="rotate(-7 83 90)">
        <rect
          x="20"
          y="17"
          width="127"
          height="131"
          rx="7"
          fill="var(--ink)"
          transform="translate(2 3)"
        />
        <rect
          x="20"
          y="17"
          width="127"
          height="131"
          rx="7"
          fill="var(--paper)"
        />
        <g stroke="none">
          <path fill="var(--sky)" d="M29 26H138V132H29Z" />
          <circle cx="57" cy="58" r="20" fill="var(--sun)" />
          <path fill="var(--sea)" d="M29 87H138V132H29Z" />
          <path
            fill="var(--deep)"
            d="M138 78L108 85 76 93 68 106 47 111 38 132H138Z"
          />
          <path
            fill="var(--teal)"
            d="M138 78L116 83 94 81 76 93 107 92 138 85Z"
          />
          <path
            fill="none"
            stroke="var(--paper)"
            d="M37 95H54M48 101H62M118 34H130"
          />
        </g>
        <path fill="var(--paper)" d="M86 85L91 48H104L109 85Z" />
        <path fill="var(--coral)" stroke="none" d="M90.5 59H104.5L106 70H89Z" />
        <path fill="var(--sun)" d="M91 48V37H104V48" />
        <path fill="var(--coral)" d="M87 37L97.5 29 108 37ZM87 49H108" />
        <path
          fill="none"
          d="M40 42Q45 41 47 46Q49 41 54 42M67 36Q70 36 72 39Q74 36 77 36"
        />
      </g>
      <g transform="rotate(5 99 143)">
        <rect
          x="31"
          y="122"
          width="134"
          height="39"
          rx="7"
          fill="var(--paper)"
        />
        <text
          x="98"
          y="148"
          textAnchor="middle"
          fontFamily="Georgia,serif"
          fontStyle="italic"
          fontSize="22"
          stroke="none"
          fill="var(--ink)"
        >
          a lighthouse
        </text>
      </g>
    </>
  );
}

const jobs = [
  { y: 44, color: 'var(--coral)', length: 4 },
  { y: 93, color: 'var(--sun)', length: 2 },
  { y: 142, color: 'var(--sea)', length: 3 },
];

function Systems() {
  return (
    <>
      {jobs.map(({ y, color, length }, i) => (
        <g key={y}>
          <path
            d={`M69 ${y} C115 ${y} 98 93 150 93H218 C273 93 244 ${y} 292 ${y}`}
            fill="none"
            stroke="var(--wire)"
            strokeDasharray="3 6"
          />
          <g transform={`translate(${i === 1 ? 28 : 10} ${y - 21})`}>
            <path
              d="M8 0H60Q68 0 68 8V28Q68 36 60 36H24L12 45V36H8Q0 36 0 28V8Q0 0 8 0Z"
              fill={color}
            />
            <path d="M13 13H55M13 23H40" strokeWidth="3" />
          </g>
          {Array.from({ length }, (_, j) => (
            <rect
              key={j}
              x={290 + j * 23}
              y={y - 9}
              width="18"
              height="18"
              rx="4"
              fill={color}
            />
          ))}
        </g>
      ))}
      <g transform="translate(187 88)">
        {/* A chip package and its contacts, seen from above at an angle. */}
        <path fill="var(--deep)" d="M-75 0L0 -40 75 0V17L0 57 -75 17Z" />
        <path fill="var(--teal)" d="M-75 0L0 40V57L-75 17Z" />
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}>
            {Array.from({ length: 6 }, (_, i) => (
              <g key={i} transform={`translate(${8 + 11 * i} ${-6 * i})`}>
                <path d="M0 42L6 39V46L15 51V56L9 59 0 54Z" fill="var(--sun)" />
                <path
                  d="M0 -33l9 -5 7 4 -9 5Z"
                  fill="var(--sun)"
                  transform={`translate(0 ${12 * i})`}
                />
              </g>
            ))}
          </g>
        ))}
        <path fill="var(--sea)" d="M-75 0L0 -40 75 0 0 40Z" />
        <path fill="var(--deep)" d="M-47 -11L0 -36 47 -11V0L0 25 -47 0Z" />
        <path fill="var(--paper)" d="M-47 -11L0 -36 47 -11 0 14Z" />
        <g transform="matrix(1 .53 -1 .53 0 -11)" stroke="none">
          {Array.from({ length: 9 }, (_, i) => (
            <rect
              key={i}
              x={(i % 3) * 12 - 17}
              y={Math.floor(i / 3) * 12 - 17}
              width="10"
              height="10"
              rx="1"
              fill={i === 4 ? 'var(--coral)' : 'var(--deep)'}
            />
          ))}
        </g>
      </g>
    </>
  );
}

export default function TrackArt({ track }: { track: 'models' | 'systems' }) {
  return (
    <svg
      aria-hidden="true"
      className="track-art"
      viewBox="0 0 390 186"
      stroke="var(--ink)"
      strokeWidth="2.25"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {track === 'models' ? <Models /> : <Systems />}
    </svg>
  );
}
