import { useId } from 'react';
import { opening, type Lights } from './model';

// The brightness scale is linear in the model. The illustration uses a
// warm ramp so the darker pane is still visible against the timber wall.
export function light(level: number) {
  const off = [34, 46, 63];
  const warm = [215, 132, 55];
  const bright = [255, 250, 184];
  const [a, b, t] =
    level <= 6
      ? ([off, warm, level / 6] as const)
      : ([warm, bright, (level - 6) / 4] as const);
  return (
    'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(' ') + ')'
  );
}

function Pane({ value }: { value: number }) {
  return (
    <g stroke="var(--ae-outline)" strokeWidth="2.5">
      <rect
        x="-34"
        y="-34"
        width="68"
        height="68"
        rx="2"
        fill="var(--ae-snow)"
      />
      <rect x="-28" y="-28" width="56" height="56" fill={light(value)} />
      <path
        fill="#ffe9a0"
        opacity={value / 25}
        stroke="none"
        d="M-26-2H26V26H-26Z"
      />
      <path d="M-28-4H28M0-28V28" strokeWidth="4" />
      <path d="M-38 33H38V41H-38Z" fill="var(--ae-snow)" />
    </g>
  );
}

// The same window positions appear in the opening and the small reconstructions.
function Cabin({ lights }: { lights: Lights }) {
  return (
    <g
      stroke="var(--ae-outline)"
      strokeWidth="2.5"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path fill="var(--ae-wood)" d="M54-65V-136H78V-65Z" />
      <path fill="var(--ae-snow)" d="M49-144H83V-132H49Z" />
      <path fill="var(--ae-wood)" d="M-129 56V-49L0-126L129-49V56Z" />
      <path
        d="M-128 43H128M-128 27H128M-128 11H128M-128-5H128M-128-21H128M-128-37H128M-115-53H115M-85-69H85M-54-85H54"
        opacity=".32"
      />
      <path
        d="M-128-29L0-105L128-29V-48L0-126L-128-48Z"
        fill="var(--ae-outline)"
        opacity=".28"
        stroke="none"
      />
      <path
        fill="var(--ae-rafters)"
        d="M-151-50L0-141L151-50L145-37L0-123L-145-37Z"
      />
      <path
        fill="var(--ae-snow)"
        d="M-152-50Q-160-58-141-70L-10-149Q0-156 11-149L144-68Q160-58 152-50Q148-46 139-52L0-135L-139-52Q-147-47-152-50Z"
      />
      <path
        fill="var(--ae-rafters)"
        d="M-21 56V-11Q-21-35 0-35Q21-35 21-11V56Z"
      />
      <path d="M-9-23V50M0-26V50M9-23V50" opacity=".5" />
      <circle cx="12" cy="15" r="3.5" fill="#f9be6b" />
      <path d="M-28 56H28V63H-28Z" fill="var(--ae-snow)" />
      <circle cy="-73" r="14" fill="var(--ae-snow)" />
      <path d="M-7-78H7M-8-73H8M-7-68H7" />
      {lights.map((value, i) => (
        <g key={i} transform={i ? 'translate(75 0)' : 'translate(-75 0)'}>
          <circle
            r="47"
            opacity={value ** 2 / 430}
            fill="#ffbc52"
            stroke="none"
          />
          <Pane value={value} />
        </g>
      ))}
    </g>
  );
}

export function CabinAtDusk({ swap, play }: { swap: boolean; play: boolean }) {
  const lights = swap ? ([opening[1], opening[0]] as const) : opening;
  const id = useId();
  const cream = play ? '#fff9d9' : '#fff0cd';
  const outline = play ? '#102744' : '#302d30';
  const forest = play ? '#175675' : '#26454b';
  const shore = play ? '#83b6e7' : '#95afb6';
  const stroke = play ? outline : 'none';
  return (
    <svg
      className="plate ae-cabin"
      viewBox="0 0 520 436"
      aria-label={
        swap
          ? 'Another night at the snowy cabin. The left window now glows at 4, the right at 8. Their reflections have swapped too.'
          : 'A snowy cabin by a lake at dusk. The left window glows at 8 and the right at 4. Two bands of light ripple across the water.'
      }
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <defs>
        <clipPath id={id + 'lake'}>
          <path
            d={
              play
                ? 'M0 0H520V436H0Z'
                : 'M14 301C-12 158 57 18 238 9C400-2 497 90 511 223C528 371 407 423 271 427C137 430 34 402 14 301Z'
            }
          />
        </clipPath>
        <linearGradient id={id + 'sky'} x2="0" y2="1">
          <stop stopColor={play ? '#3360af' : '#27435e'} />
          <stop offset=".48" stopColor={play ? '#86a8f5' : '#70829b'} />
          <stop offset=".83" stopColor={play ? '#ffaf84' : '#ecaa81'} />
          <stop offset="1" stopColor={cream} />
        </linearGradient>
        <linearGradient id={id + 'water'} x2="0" y2="1">
          <stop stopColor={play ? '#478ec1' : '#668990'} />
          <stop offset="1" stopColor={play ? '#174e94' : '#233f50'} />
        </linearGradient>
        <filter id={id + 'snow'}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".64"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <g id={id + 'pine'}>
          <path d="M0 0V-38" stroke={outline} strokeWidth="5" />
          <path d="M0-144L-17-97L-9-100L-28-61L-16-65L-40-14Q-2-7 38-15L15-66L27-62L9-101L17-98Z" />
          <path
            fill={cream}
            d="M0-144L-16-100L-4-110L1-105L6-115L13-109ZM-11-95L-24-69L-14-76L-7-73L-1-79L10-76L0-87Z"
            stroke="none"
          />
        </g>
      </defs>
      <g clipPath={'url(#' + id + 'lake)'} stroke={stroke} strokeWidth="2.7">
        <path fill={'url(#' + id + 'sky)'} d="M-3-3H524V246H-3Z" />
        <g fill={cream}>
          <path d="M156 41A35 35 0 1 0 195 87A39 39 0 0 1 156 41Z" />
          {[
            [103, 110],
            [217, 63],
            [249, 29],
            [280, 70],
            [377, 103],
            [399, 66],
            [458, 130],
          ].map(([x, y]) => (
            <path
              key={x}
              transform={'translate(' + x + ' ' + y + ')'}
              d="M0-6L1.7-1.7L6 0L1.7 1.7L0 6L-1.7 1.7L-6 0L-1.7-1.7Z"
              stroke="none"
            />
          ))}
          {[
            [70, 129],
            [100, 83],
            [125, 118],
            [205, 94],
            [228, 41],
            [239, 76],
            [265, 53],
            [309, 31],
            [309, 81],
            [340, 51],
            [365, 83],
            [405, 112],
            [421, 89],
          ].map(([x, y]) => (
            <circle key={x + '-' + y} cx={x} cy={y} r="1.6" stroke="none" />
          ))}
        </g>
        <path
          fill={shore}
          d="M-4 197L98 128L150 172L215 119L300 195L395 119L530 222V287H-4Z"
        />
        <path
          fill={cream}
          stroke="none"
          d="M62 152L98 128L131 156L107 149L100 156L91 147ZM349 156L395 119L443 156L400 143L390 149L383 140Z"
        />
        <path
          fill={play ? '#3f83a6' : '#477079'}
          d="M-4 230Q66 156 152 202L330 218Q460 164 531 160V333H-4Z"
        />
        {[
          [52, 260, 0.78],
          [91, 269, 1.12],
          [123, 256, 0.81],
          [406, 264, 0.68],
          [437, 257, 0.98],
          [478, 255, 1.18],
        ].map(([x, y, s]) => (
          <use
            key={x}
            href={'#' + id + 'pine'}
            transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}
            fill={forest}
          />
        ))}
        <path fill={'url(#' + id + 'water)'} d="M-4 290H524V440H-4Z" />
        <path
          fill={shore}
          d="M-4 258Q117 245 228 266Q415 275 524 254V326L394 320H119L-4 326Z"
        />
        <path
          fill={cream}
          d="M-4 267Q61 248 188 273Q351 270 524 258V294Q404 316 282 310Q139 302-4 318Z"
        />
        <path
          d="M326 96C338 75 286 88 303 63C310 54 295 51 290 50C318 46 321 53 317 64C311 76 349 70 326 96Z"
          fill={cream}
          opacity=".68"
          stroke="none"
        />
        <g transform="translate(260 233)">
          <Cabin lights={lights} />
        </g>
        <path
          d="M71 294Q104 278 151 288Q183 288 211 297H71ZM370 293Q415 278 441 286L461 302Z"
          fill={cream}
          stroke="none"
        />
        <g fill="none" strokeWidth="3" stroke={shore}>
          <path d="M60 307H134M361 302H407M245 307H286M124 315H321M371 319H411M91 332H134M246 342H275M414 331H445M74 356H148M359 356H421M164 375H203M228 390H280M390 378H453M290 399H334M236 367H269" />
        </g>
        {lights.map((value, i) => (
          <g key={i} transform={'translate(' + (i ? 335 : 185) + ' 0)'}>
            <path
              d="M-21 277L-49 309H45L22 277Z"
              fill="#ffbe46"
              opacity={value ** 2 / 180}
              stroke="none"
            />
            <g stroke={light(value)} strokeWidth="5">
              <path d="M-31 326H28M-22 335H37M-33 344H8M18 344H24M-18 355H27M-30 366H4M-5 379H21M-19 389H1" />
              <path
                d="M-19 326H13M-11 335H18M-18 344H0M-5 355H12M-21 366H-9"
                stroke={cream}
                opacity={value ** 2 / 135}
                strokeWidth="3"
              />
            </g>
          </g>
        ))}
        <path
          fill={forest}
          d="M-3 284Q79 282 134 332L-3 350ZM523 267Q456 282 404 335L524 347Z"
        />
        {[
          [15, 306, 1.38],
          [63, 309, 1.2],
          [92, 321, 0.65],
          [452, 318, 1.03],
          [490, 307, 1.37],
        ].map(([x, y, s]) => (
          <use
            key={x}
            href={'#' + id + 'pine'}
            transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}
            fill={play ? '#143d62' : '#203a42'}
          />
        ))}
        <path
          fill={cream}
          d="M-4 301Q60 290 131 329Q80 320-4 344ZM529 311Q460 297 410 331Q480 324 530 341Z"
        />
        {!play && (
          <path
            d="M0 0H520V436H0Z"
            filter={'url(#' + id + 'snow)'}
            opacity=".23"
            style={{ mixBlendMode: 'multiply' }}
          />
        )}
      </g>
    </svg>
  );
}

export function CabinCrop({ lights }: { lights: Lights }) {
  return (
    <svg
      className="ae-cabin ae-crop"
      viewBox="-149 -96 298 176"
      aria-hidden="true"
    >
      <path d="M-150-96H150V81H-150Z" fill="var(--ae-sky)" />
      <path
        d="M-150 48Q-126 34 0 56Q120 37 150 45V81H-150Z"
        fill="var(--ae-snow)"
      />
      <Cabin lights={lights} />
    </svg>
  );
}
