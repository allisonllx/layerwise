import { image } from './model';

export function Lighthouse({ play }: { play: boolean }) {
  const ink = play ? '#152e48' : '#35342c',
    blue = play ? '#2360ac' : '#364e58',
    red = play ? '#ff7146' : '#bf5133',
    sun = play ? '#ffca4f' : '#f6ae64',
    cream = play ? '#fffde8' : '#fff1cd',
    water = play ? '#60c8dd' : '#80aaa3';
  return (
    <svg
      className="plate"
      viewBox="0 0 520 440"
      aria-label="A lighthouse beside the sea. The edge of its dark gallery against the sky is enlarged into a grid of dark and light pixels."
    >
      <defs>
        <clipPath id="coast">
          <path
            d={
              play
                ? 'M0 0H520V440H0Z'
                : 'M22 313C-7 191 40 31 194 12C336-7 471 40 506 193C541 350 426 431 293 431C130 431 45 407 22 313Z'
            }
          />
        </clipPath>
        <linearGradient id="dawn" x2="0" y2="1">
          <stop stopColor={play ? '#96d4fe' : '#efc17e'} />
          <stop offset=".62" stopColor={cream} />
        </linearGradient>
        <filter id="salt">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".68"
            numOctaves="3"
          />
        </filter>
      </defs>
      <g
        clipPath="url(#coast)"
        stroke={play ? ink : 'none'}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path fill="url(#dawn)" d="M-3-3H524V444H-3Z" />
        <circle cx="111" cy="162" r="75" fill={sun} />
        <path
          d="M-4 171H106Q95 152 76 156Q60 122 33 149Q7 143-4 171ZM264 97H441Q436 80 402 81Q374 29 338 72Q310 59 298 83Q274 81 264 97Z"
          fill={cream}
        />
        <path
          d="M-5 269L56 218L93 240L141 205L272 270L416 213L530 222V320H-5Z"
          fill={play ? '#7ca8ce' : '#b5ae8c'}
        />
        <path d="M-5 268H525V450H-5Z" fill={water} />
        <path
          d="M17 299h45m246-13h51m-91 22h63m-41 17h67m33-12h94m-47-17h45m-82 47h42m-120 13h58m-22 23h56"
          stroke={cream}
          strokeWidth="4"
        />
        <path
          d="M-6 285L60 257L135 254L269 287L324 361L255 420L127 447H-5Z"
          fill={blue}
        />
        <path
          d="M-6 259L78 242L227 266L284 295L259 315L199 307L165 333L110 299L55 311L-6 349Z"
          fill={play ? '#9ccd71' : '#8c995b'}
        />
        <path
          d="M-6 350L71 329L163 405L232 371L293 398L362 387L463 434V445H-6Z"
          fill={ink}
        />
        <g stroke={ink} strokeWidth={play ? 3.5 : 2}>
          <path d="M127 147H202L224 293Q167 309 105 293Z" fill={cream} />
          <path
            d="M122 183Q166 192 207 183L212 219Q169 228 117 219Z M112 253Q164 266 218 253L223 286Q164 300 106 286Z"
            fill={red}
          />
          <path
            d="M127 147H154L148 299L105 293Z"
            stroke="none"
            fill={ink}
            opacity=".17"
          />
          <path d="M112 123H217V160H112Z" fill={blue} />
          <path d="M132 123V78H197V123Z" fill={sun} />
          <path
            d="M140 84H151V117H140ZM173 84H185V117H173Z"
            fill={cream}
            stroke="none"
          />
          <path d="M129 81H200M163 81V121M122 122H207M165 45V31" fill="none" />
          <path d="M116 78Q165 13 213 78Z" fill={red} />
          <circle cx="165" cy="41" r="5" fill={ink} />
          <path d="M149 299V272A15 15 0 0 1 179 272V299Z" fill={blue} />
          <path d="M159 172h11v13h-11ZM157 231h15v16h-15Z" fill={ink} />
        </g>
        <g stroke={ink} strokeWidth="3" fill="none">
          <path d="M223 54q10-2 15 7q4-10 15-11M258 38q9-1 14 7q5-10 13-10M33 195q11 0 17 9q6-11 17-10" />
        </g>
        <path
          d="M205 129h24v24h-24z"
          fill="none"
          stroke={ink}
          strokeWidth="5"
        />
        <path
          d="M205 129h24v24h-24z"
          fill="none"
          stroke={cream}
          strokeWidth="2.5"
        />
        <path
          d="M229 129L318 116M229 153L310 254"
          fill="none"
          stroke={ink}
          strokeWidth="2"
          strokeDasharray="5 6"
        />
        <g stroke={cream} strokeWidth="3" fill="none">
          <path d="M41 363q19-23 40 0q23-17 38 0m129 23q18-22 31-7q19-19 41-2m34 21h45" />
        </g>
        {!play && (
          <path
            d="M0 0H520V440H0Z"
            filter="url(#salt)"
            opacity=".22"
            style={{ mixBlendMode: 'multiply' }}
          />
        )}
      </g>
      <g transform="translate(294 108)">
        <rect
          width="199"
          height="199"
          x="4"
          y="6"
          rx="21"
          fill={ink}
          opacity={play ? 1 : 0.22}
        />
        <rect
          width="199"
          height="199"
          rx="21"
          fill={play ? '#fff' : cream}
          stroke={ink}
          strokeWidth={play ? 4 : 2}
        />
        {image.flat().map((v, i) => (
          <rect
            key={i}
            x={11 + (i % 6) * 30}
            y={11 + Math.floor(i / 6) * 30}
            width="27"
            height="27"
            rx="4"
            fill={'hsl(205, 9%, ' + Math.round(v * 100) + '%)'}
            stroke={ink}
            strokeOpacity=".27"
          />
        ))}
      </g>
    </svg>
  );
}
