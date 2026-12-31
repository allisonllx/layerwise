// Every pot uses the rim as the origin so the same illustration can sit
// above a calendar or on the windowsill.
function Blossom({
  x,
  y,
  scale = 1,
  tilt = 0,
}: {
  x: number;
  y: number;
  scale?: number;
  tilt?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${scale})`}>
      <path
        d="M-39-6C-42-25-29-31-17-26Q-9-46 7-37Q20-37 23-20Q46-25 42-5Q38 12 23 17H-23Q-36 9-39-6Z"
        fill="var(--rnn-scarlet)"
      />
      <path
        d="M-13-24Q-18-9 0 4Q22 3 24-17Q33-8 27 10H-26Q-31-9-13-24"
        fill="var(--rnn-coral)"
        stroke="none"
      />
      <ellipse cx="1" cy="3" rx="15" ry="11" fill="var(--rnn-dark)" />
      <ellipse
        cx="0"
        cy="0"
        rx="8"
        ry="6"
        fill="var(--rnn-sun)"
        stroke="none"
      />
      <path
        d="M-42-7Q-27-14-20 1Q-8-5 0 12Q14-5 29 1Q40-10 45-6C46 18 34 33 6 34C-20 36-42 19-42-7Z"
        fill="var(--rnn-coral)"
      />
      <path
        d="M-38-3Q-24 24 2 22Q31 25 42-2Q38 34 4 33Q-33 35-38-3"
        fill="var(--rnn-scarlet)"
        stroke="none"
      />
      <path
        d="M-22 4Q-21 10-16 14M-10 9L-8 15M24 6L20 13"
        stroke="var(--rnn-cream)"
        strokeWidth="3.4"
        fill="none"
      />
    </g>
  );
}

function Poppies() {
  return (
    <g>
      <g fill="none" stroke="var(--rnn-evergreen)" strokeWidth="5">
        <path d="M-6 10Q-1-51-32-121M0 6Q8-68 38-79M-5-22Q-20-68-61-65M0-56Q34-137 63-142Q82-148 78-128" />
      </g>
      <path
        d="M-7-24Q-36-78-85-54Q-67-20-7-24ZM3-22Q40-76 83-43Q60-13 3-22Z"
        fill="var(--rnn-green)"
      />
      <path
        d="M-6-8Q-35-36-72-27Q-55 8-6-8ZM-13-58Q-26-90 4-114Q14-84-13-58ZM2-7Q26-37 58-21Q27 4 2-7Z"
        fill="var(--rnn-evergreen)"
      />
      <path
        d="M-14-28L-64-50M13-26L60-41"
        fill="none"
        stroke="var(--rnn-evergreen)"
      />
      <path d="M78-134Q92-122 76-110Q62-125 78-134Z" fill="var(--rnn-green)" />
      <Blossom x={-33} y={-128} tilt={-13} scale={1.03} />
      <Blossom x={41} y={-81} tilt={11} scale={0.84} />
    </g>
  );
}

function Pot({ tuesday, reveal }: { tuesday: boolean; reveal: boolean }) {
  return (
    <g>
      <ellipse
        cx="14"
        cy="106"
        rx="87"
        ry="9"
        stroke="none"
        fill="var(--rnn-dark)"
        opacity=".19"
      />
      <path
        d="M-66 7H66L52 98Q50 105 44 105H-44Q-52 105-53 98Z"
        fill="var(--rnn-clay)"
      />
      <path
        d="M-64 22H64L52 98Q50 104 43 104H24L37 30H-62Z"
        fill="var(--rnn-shade)"
        stroke="none"
      />
      <g transform={tuesday ? 'scale(-1 1)' : undefined}>
        <Poppies />
      </g>
      <rect
        x="-73"
        width="146"
        y="-3"
        height="25"
        rx="5"
        fill="var(--rnn-rim)"
      />
      <path
        d="M-63 5H-36M-29 5H-25"
        stroke="var(--rnn-cream)"
        strokeWidth="4"
      />
      <rect
        x="-40"
        y="35"
        width="80"
        height="37"
        rx="5"
        fill="var(--rnn-cream)"
      />
      <text
        x="0"
        y="61"
        textAnchor="middle"
        stroke="none"
        fontFamily="space-grotesk, sans-serif"
        fontWeight="700"
        fontSize="23"
        fill="var(--rnn-dark)"
      >
        {tuesday ? 'TUE' : 'MON'}
      </text>
      {reveal && (
        <g>
          <rect
            x="-39"
            y="82"
            width="78"
            height="13"
            rx="6.5"
            fill="var(--rnn-cream)"
          />
          <rect
            x="-38"
            y="83"
            width={tuesday ? 38 : 19}
            height="11"
            rx="5.5"
            fill="#207680"
            stroke="none"
          />
        </g>
      )}
    </g>
  );
}

export function Windowsill({
  play,
  reveal,
}: {
  play: boolean;
  reveal: boolean;
}) {
  return (
    <svg
      className="plate rnn-window"
      viewBox="0 0 520 425"
      aria-label={
        'Two poppies in terracotta pots on a sunny windowsill. The left pot was watered on Monday and the right pot on Tuesday.' +
        (reveal ? ' The Monday pot has less water left.' : '')
      }
    >
      <defs>
        <clipPath id="rnn-view">
          <path
            d={
              play
                ? 'M0 0H520V425H0Z'
                : 'M9 267C-2 138 75 17 229 10C410-3 504 76 512 211C522 377 426 417 263 416Q20 419 9 267Z'
            }
          />
        </clipPath>
        <linearGradient id="rnn-sky" x2="0" y2="1">
          <stop stopColor={play ? '#96d7ff' : '#e8b46e'} />
          <stop offset=".78" stopColor="var(--rnn-cream)" />
        </linearGradient>
        <filter id="rnn-speckle">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".75"
            numOctaves="3"
          />
        </filter>
      </defs>
      <g
        clipPath="url(#rnn-view)"
        strokeWidth={play ? 3.4 : 2.1}
        strokeLinejoin="round"
        strokeLinecap="round"
        stroke={play ? 'var(--rnn-dark)' : 'none'}
      >
        <rect width="520" height="305" fill="url(#rnn-sky)" />
        <circle cx="315" cy="79" r="47" fill="var(--rnn-sun)" />
        <path
          fill="var(--rnn-cream)"
          d="M-22 100Q-7 74 29 79Q45 49 65 68Q84 28 108 60Q126 54 144 76Q166 72 179 100ZM354 89Q364 68 387 72Q403 49 425 61Q444 25 465 54Q493 45 500 80L534 89Z"
        />
        <path
          d="M184 62Q196 60 199 69Q202 59 214 58M211 39Q218 38 223 44Q225 37 233 35"
          fill="none"
          stroke="var(--rnn-dark)"
          strokeWidth="3"
        />
        <path
          d="M-11 243Q125 130 293 193Q393 202 532 119V310H-11Z"
          fill={play ? '#7bbec9' : '#90ab9e'}
        />
        <path
          d="M-12 151Q111 176 228 230Q409 172 526 201V310H-12Z"
          fill={play ? '#b5da8c' : '#9ba671'}
        />
        <path
          d="M-10 206Q103 183 270 251Q422 187 532 202V310H-10Z"
          fill={play ? '#6cb177' : '#537863'}
        />
        <g stroke="var(--rnn-dark)">
          <path d="M234-10H260V280H234Z" fill="var(--rnn-cream)" />
          <path
            d="M250-10H259V280H250Z"
            stroke="none"
            fill="var(--rnn-shade)"
            opacity=".45"
          />
          <path d="M-14 278H530V301H-14Z" fill="var(--rnn-cream)" />
          <path d="M-14 301H530V436H-14Z" fill={play ? '#ffe2ab' : '#edc18a'} />
          <path d="M-14 365H530V436H-14Z" fill={play ? '#f3ac64' : '#c88250'} />
          <path d="M-14 366H530V378H-14Z" fill="var(--rnn-cream)" />
          <path
            d="M-11 377H530V390H-11Z"
            fill="var(--rnn-dark)"
            stroke="none"
            opacity=".22"
          />
          <g stroke="var(--rnn-cream)" strokeWidth="3.4">
            <path d="M13 318H88M228 338H258M268 338H282M451 318H516M34 356H102" />
          </g>
          <g transform="translate(151 238)">
            <Pot reveal={reveal} tuesday={false} />
          </g>
          <g transform="translate(367 238)">
            <Pot reveal={reveal} tuesday />
          </g>
        </g>
        {!play && (
          <rect
            width="520"
            height="425"
            stroke="none"
            filter="url(#rnn-speckle)"
            opacity=".19"
            style={{ mixBlendMode: 'multiply' }}
          />
        )}
      </g>
    </svg>
  );
}
