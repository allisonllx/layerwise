// The illustrations read left to right. Colours carry through from inputs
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

function Modern() {
  return (
    <>
      <g fill="none" stroke="var(--wire)" strokeDasharray="4 5">
        <path d="M60 44 Q110 44 144 87 M60 142 Q110 142 144 98 M60 93H144 M238 92 C298 92 261 29 329 29 M238 92H329 M238 92 C298 92 261 155 329 155" />
      </g>
      {['sea', 'sun', 'coral'].map((ink, i) => (
        <g key={ink}>
          <g transform={'translate(14 ' + (25 + i * 49) + ')'}>
            <rect width="65" height="37" rx="9" fill={'var(--' + ink + ')'} />
            <path d="M13 14H50M13 23H35" />
          </g>
          <g transform={'translate(195 ' + (123 - i * 38) + ')'}>
            <path d="M-75 0L0 -35L75 0V13L0 48L-75 13Z" fill="var(--deep)" />
            <path d="M-75 0L0 -35L75 0L0 35Z" fill={'var(--' + ink + ')'} />
          </g>
          <g transform={'translate(340 ' + (30 + i * 63) + ')'}>
            <circle r="24" fill={'var(--' + ink + ')'} />
            <path fill="none" d="M-11 6L-4 -7L5 8L12 -5" />
          </g>
        </g>
      ))}
      <g transform="matrix(1 .47 -1 .47 195 46)">
        {Array.from({ length: 4 }, (_, i) =>
          Array.from({ length: i + 1 }, (_, j) => (
            <rect
              key={i + '-' + j}
              x={j * 14 - 26}
              y={i * 14 - 26}
              width="10"
              height="10"
              rx="2"
              fill={i === j ? 'var(--deep)' : 'var(--paper)'}
              strokeWidth="1.5"
            />
          )),
        )}
      </g>
    </>
  );
}
function Training() {
  return (
    <>
      <path
        d="M13 38Q110 52 157 115T374 34"
        fill="none"
        stroke="var(--wire)"
        strokeWidth="3"
        strokeDasharray="5 7"
      />
      <path
        d="M18 20C116 38 122 155 224 155S310 117 375 15"
        fill="none"
        strokeWidth="4"
      />
      {[
        [39, 27, 'sun'],
        [111, 78, 'coral'],
        [158, 129, 'sea'],
        [194, 150, 'sea'],
        [223, 155, 'teal'],
      ].map(([cx, cy, c], i) => (
        <circle key={i} cx={cx} cy={cy} r={16 - i} fill={'var(--' + c + ')'} />
      ))}
      <path
        d="M70 8l53 37m-24 3 24-3-4-24M147 60l38 33m-22 0 22 0-4-21"
        fill="none"
        stroke="var(--deep)"
        strokeWidth="5"
      />
      <g transform="translate(224 9) rotate(8)">
        <rect x="5" y="6" width="76" height="84" rx="9" fill="var(--deep)" />
        <rect width="76" height="84" rx="9" fill="var(--sky)" />
        <path d="M14 21h44M14 35h30" strokeWidth="4" />
        <path
          d="M23 57l10 10 22-22"
          fill="none"
          strokeWidth="8"
          stroke="var(--deep)"
        />
      </g>
    </>
  );
}
function Compute() {
  return (
    <>
      <g fill="none" stroke="var(--wire)" strokeWidth="2">
        {[0, 1, 2, 3].map((i) => (
          <path
            key={i}
            d={`M109 ${47 + 30 * i}H${128 + i * 5}L${158 + i * 5} ${67 + 17 * i}H200 M263 ${67 + 17 * i}H${286 + i * 4}L${305 + i * 4} ${47 + 30 * i}H350`}
          />
        ))}
      </g>
      {Array.from({ length: 16 }, (_, i) => (
        <rect
          key={i}
          x={8 + (i % 4) * 30}
          y={34 + Math.floor(i / 4) * 30}
          width="26"
          height="26"
          rx="4"
          fill={
            i < 8
              ? i % 4 < 2
                ? 'var(--sun)'
                : 'var(--sky)'
              : i % 4 < 2
                ? 'var(--sea)'
                : 'var(--coral)'
          }
        />
      ))}
      <rect
        x="170"
        y="30"
        width="118"
        height="126"
        rx="14"
        fill="var(--deep)"
      />
      <rect x="166" y="25" width="118" height="126" rx="14" fill="var(--sea)" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path
          key={i}
          d={`M${182 + i * 17} 15v10m0 126v12M155 ${46 + i * 17}h11m122 0h11`}
        />
      ))}
      <rect x="183" y="46" width="84" height="84" rx="6" fill="var(--deep)" />
      {['sun', 'sky', 'sea', 'coral'].map((c, i) => (
        <g key={c} fill={'var(--' + c + ')'}>
          <rect
            x={190 + 36 * (i % 2)}
            y={53 + 36 * Math.floor(i / 2)}
            width="34"
            height="34"
            rx="4"
          />
          <rect x="332" y={34 + 30 * i} width="48" height="26" rx="5" />
        </g>
      ))}
    </>
  );
}
function Robotics() {
  return (
    <>
      <path d="M10 167H378" stroke="var(--wire)" strokeDasharray="4 7" />
      <path
        d="M223 83Q275 15 330 62"
        fill="none"
        strokeWidth="3"
        strokeDasharray="5 8"
        stroke="var(--deep)"
      />
      <path d="M326 44L331 63 311 61" fill="none" strokeWidth="4" />
      <path d="M85 124L121 36 208 70" strokeWidth="33" fill="none" />
      <path
        d="M85 124L121 36 208 70"
        strokeWidth="28"
        stroke="var(--sea)"
        fill="none"
      />
      <path d="M205 68V96M176 122V95H235V122" fill="none" strokeWidth="11" />
      <path
        d="M205 68V96M176 122V95H235V122"
        fill="none"
        stroke="var(--sun)"
        strokeWidth="6"
      />
      {[
        [85, 122, 25],
        [121, 36, 25],
        [205, 68, 18],
      ].map(([x, y, r]) => (
        <g key={x}>
          <circle cx={x} cy={y} r={r} fill="var(--sun)" />
          <circle cx={x} cy={y} r={r * 0.43} fill="var(--deep)" />
        </g>
      ))}
      <rect x="29" y="133" width="112" height="27" rx="10" fill="var(--teal)" />
      <path d="M18 164V153H151V164Z" fill="var(--deep)" />
      <rect x="185" y="104" width="41" height="35" rx="5" fill="var(--coral)" />
      <path d="M200 104V119L206 115 212 119V104" fill="var(--sky)" />
      {['sea', 'sun', 'coral'].map((fill, i) => (
        <g key={fill} transform={`translate(${283 + i * 26} ${98 - i * 8})`}>
          <rect
            width="24"
            height={57 + i * 8}
            rx="3"
            fill={'var(--' + fill + ')'}
          />
          <path d="M5 12H19M5 19H19" strokeWidth="3" />
        </g>
      ))}
      <path d="M274 155H370V165H274Z" fill="var(--deep)" />
    </>
  );
}
function Safety() {
  return (
    <>
      <g stroke="var(--wire)" fill="none" strokeDasharray="4 5">
        <path d="M30 43H103L174 94H269L330 38H374M30 94H330M30 145H103L174 94L237 143H281" />
      </g>
      {['sun', 'sea', 'coral'].map((c, i) => (
        <g key={c} transform={`translate(12 ${25 + i * 51})`}>
          <rect width="68" height="34" rx="6" fill={`var(--${c})`} />
          <path d="M12 11H53M12 21H38" strokeWidth="3" />
        </g>
      ))}
      <circle cx="340" cy="38" r="23" fill="var(--sea)" />
      <circle cx="340" cy="94" r="23" fill="var(--sun)" />
      <path
        d="M329 38l8 8 14-16M332 86l16 16m-16 0 16-16"
        strokeWidth="4"
        fill="none"
      />
      <g transform="translate(185 79)">
        <path d="M40 36l25 20-9 11-26-22z" fill="var(--deep)" />
        <rect
          x="69"
          y="-13"
          width="70"
          height="26"
          rx="9"
          transform="rotate(41)"
          fill="var(--coral)"
        />
        <circle r="69" fill="var(--deep)" />
        <circle cx="-3" cy="-4" r="68" fill="var(--sea)" />
        <circle cx="-3" cy="-4" r="56" fill="var(--paper)" />
        <path
          d="M-47-23L-1 4 31-29M-47 24L-1 4 36 22"
          fill="none"
          strokeWidth="3"
        />
        <circle cx="-1" cy="4" r="14" fill="var(--coral)" />
        <circle cx="31" cy="-29" r="9" fill="var(--sun)" />
        <circle cx="36" cy="22" r="9" fill="var(--sea)" />
        <path
          d="M-43-36Q-32-50-14-53"
          fill="none"
          strokeWidth="4"
          stroke="var(--sky)"
        />
      </g>
    </>
  );
}
function Retrieval() {
  return (
    <>
      <g transform="translate(19 26)">
        <rect x="12" y="9" width="139" height="124" rx="9" fill="var(--deep)" />
        <rect x="5" y="4" width="140" height="124" rx="9" fill="var(--sea)" />
        <rect width="139" height="123" rx="9" fill="var(--sky)" />
        <path
          d="M15 22h105M15 42h71M15 82h80M15 102h94"
          fill="none"
          strokeWidth="5"
        />
        <rect
          x="14"
          y="54"
          width="110"
          height="15"
          rx="4"
          fill="var(--coral)"
        />
      </g>
      <path d="M168 86H210M193 71l17 15-17 15" fill="none" strokeWidth="5" />
      <path d="M309 114l53 49" stroke="var(--ink)" strokeWidth="26" />
      <path d="M309 114l53 49" stroke="var(--coral)" strokeWidth="20" />
      <circle cx="275" cy="79" r="64" fill="var(--deep)" />
      <circle cx="275" cy="79" r="53" fill="var(--sea)" />
      <path
        d="M240 99l30-45 39 29-34 25z"
        stroke="var(--deep)"
        fill="none"
        strokeDasharray="4 5"
      />
      {[
        [240, 99],
        [270, 54],
        [309, 83],
        [275, 108],
      ].map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={i === 1 ? 13 : 7}
          fill={i === 1 ? 'var(--sun)' : 'var(--sky)'}
        />
      ))}
    </>
  );
}

export default function TrackArt({
  track,
}: {
  track:
    | 'retrieval'
    | 'models'
    | 'systems'
    | 'modern'
    | 'compute'
    | 'training'
    | 'robotics'
    | 'safety';
}) {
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
      {track === 'retrieval' ? (
        <Retrieval />
      ) : track === 'safety' ? (
        <Safety />
      ) : track === 'robotics' ? (
        <Robotics />
      ) : track === 'training' ? (
        <Training />
      ) : track === 'compute' ? (
        <Compute />
      ) : track === 'models' ? (
        <Models />
      ) : track === 'modern' ? (
        <Modern />
      ) : (
        <Systems />
      )}
    </svg>
  );
}
