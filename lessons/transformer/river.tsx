// Both readings of “bank” in the same landscape.
export default function River({ play }: { play: boolean }) {
  const ink = play ? '#142e52' : '#453b2b',
    green = play ? '#21847a' : '#5c7052',
    shade = play ? '#175574' : '#354e42',
    sun = play ? '#ffbb49' : '#ed945a',
    red = play ? '#ff7744' : '#c14d2a',
    cream = play ? '#fff9db' : '#fff0cd';
  return (
    <svg
      className="plate"
      aria-label="A red canoe on a river below a bank building in the hills"
      viewBox="0 0 520 426"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <defs>
        <clipPath id="valley">
          <path
            d={
              play
                ? 'M0 0H520V426H0Z'
                : 'M19 314C-30 189 52 22 224 11C390 -9 504 88 511 227C523 373 395 407 271 410C145 415 53 399 19 314Z'
            }
          />
        </clipPath>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor={play ? '#87caff' : '#edca92'} />
          <stop offset=".56" stopColor={cream} />
        </linearGradient>
        <linearGradient id="river" x2="0" y2="1">
          <stop stopColor={play ? '#81dfea' : '#a9c8bd'} />
          <stop offset="1" stopColor={play ? '#4ba8de' : '#577f7c'} />
        </linearGradient>
        <filter id="grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".58"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <g id="fir">
          <path d="M0 2V-49" stroke={ink} strokeWidth="3" />
          <path d="M0-110L-17-68L-9-70L-26-40L-15-44L-31-11Q-3-6 30-12L14-44L25-41L10-71L16-69Z" />
        </g>
      </defs>
      <g
        clipPath="url(#valley)"
        stroke={play ? ink : 'none'}
        strokeWidth={play ? 3 : 0}
      >
        <path fill="url(#sky)" d="M-4-4H524V430H-4Z" />
        <circle cx="175" cy="122" r="59" fill={sun} />
        <path
          d="M46 107h94q0-11-17-12c-6-25-40-28-48-3q-25-5-29 15ZM315 83h156q-7-17-29-17c-9-36-57-37-66-4q-16-17-33 8q-26-2-28 13Z"
          fill={cream}
        />
        <path
          d="M-5 206L87 139L132 168L231 105L351 183L432 112L530 168V264H-5Z"
          fill={play ? '#76a9db' : '#b7b59a'}
        />
        <path
          d="M190 131L231 105L274 133L240 124L231 132L220 123Z"
          fill={cream}
          stroke="none"
        />
        <path
          d="M-5 152Q88 154 171 207Q260 160 316 159Q437 134 530 172V245H-5Z"
          fill={play ? '#89bf89' : '#909c73'}
        />
        <path d="M-5 216Q108 190 251 220T530 207V440H-5Z" fill="url(#river)" />
        <path
          d="M526 203Q342 170 219 219Q180 233 332 243T525 288Z"
          fill={play ? '#97cb66' : '#a3ab6b'}
        />
        {[
          [254, 213, 0.52],
          [282, 208, 0.73],
          [441, 209, 0.95],
          [478, 213, 1.33],
          [504, 224, 1.1],
        ].map(([x, y, s], i) => (
          <use
            key={i}
            href="#fir"
            transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}
            fill={i % 2 ? shade : green}
          />
        ))}
        <g
          transform="translate(298 110)"
          stroke={ink}
          strokeWidth={play ? 3 : 1.8}
        >
          <path d="M8 41H122V103H8Z" fill={play ? '#5578ac' : '#9b7051'} />
          <path
            fill={cream}
            d="M0 36L65 0L130 36V46H0ZM0 99H130V106H0ZM-5 106H135V113H-5Z"
          />
          <path d="M-5 37L65-2L135 37H-5Z" fill={sun} />
          <text
            x="65"
            y="31"
            textAnchor="middle"
            fontSize="18"
            fontWeight="900"
            letterSpacing="2"
            stroke="none"
            fill={ink}
          >
            BANK
          </text>
          {[10, 40, 77, 107].map((x) => (
            <path
              key={x}
              transform={'translate(' + x + ' 46)'}
              d="M0 0H14L12 6V47L14 53H0L2 47V6Z"
              fill={cream}
            />
          ))}
          <path d="M58 99V76Q65 64 72 76V99" fill={ink} />
        </g>
        <path
          d="M-8 210Q101 198 148 225T63 254Q12 268 93 290T85 339L-6 369Z"
          fill={play ? '#c4d767' : '#c6b46b'}
        />
        {[
          [10, 243, 1.4],
          [43, 242, 1.84],
          [94, 226, 1.12],
          [130, 225, 0.67],
          [71, 257, 1.31],
          [0, 293, 1.6],
        ].map(([x, y, s], i) => (
          <use
            key={i}
            href="#fir"
            transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}
            fill={i % 2 ? shade : green}
          />
        ))}
        <g stroke={cream} strokeWidth="3" fill="none" opacity=".85">
          <path d="M163 234h29m-59 18h101m14 0h23m63 9h51m-285 11h66m11 0h45m224 29h62m-164 30h66m-258 18h46m74 16h96m-145 13h29m70-96h36" />
        </g>
        <g
          transform="translate(145 279) rotate(-4)"
          stroke={ink}
          strokeWidth={play ? 4 : 2.5}
        >
          <ellipse
            cx="92"
            cy="52"
            rx="93"
            ry="7"
            fill={shade}
            opacity=".5"
            stroke="none"
          />
          <path d="M0 0Q95 21 189 0L162 26H22Z" fill={ink} />
          <path d="M0 0Q90 35 189 0Q168 47 145 46H43Q20 42 0 0Z" fill={red} />
          <path
            d="M11 12Q94 41 177 12"
            fill="none"
            stroke={cream}
            strokeWidth="4"
          />
          <path
            d="M116-22L67 31L57 33L34 56Q36 69 50 70L73 43L72 34L122-18Z"
            fill={sun}
          />
          {play && (
            <g fill={ink}>
              <circle cx="110" cy="29" r="1.8" />
              <circle cx="140" cy="26" r="1.8" />
              <path d="M120 32q6 9 12-1" fill="none" strokeWidth="3" />
            </g>
          )}
        </g>
        <path
          d="M529 280Q384 289 361 344Q335 360 240 385T93 435H530Z"
          fill={green}
        />
        {[
          [518, 340, 1.82],
          [454, 351, 1.26],
          [394, 375, 0.82],
          [11, 395, 1.44],
          [66, 429, 1.15],
          [119, 425, 0.68],
        ].map(([x, y, s], i) => (
          <use
            key={i}
            href="#fir"
            transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}
            fill={shade}
          />
        ))}
        <path
          d="M-6 324Q134 353 210 415Q368 352 530 351V439H-6Z"
          fill={shade}
        />
        <g fill="none" stroke={ink} strokeWidth="3">
          <path d="M225 66q10-3 16 6q2-9 14-12M266 48q8 0 12 6q3-8 11-9M265 84q8-2 11 5q3-7 10-9" />
        </g>
        {!play && (
          <path
            d="M0 0H520V426H0Z"
            filter="url(#grain)"
            opacity=".22"
            style={{ mixBlendMode: 'multiply' }}
          />
        )}
      </g>
    </svg>
  );
}
