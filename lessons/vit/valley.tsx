import { useId, type ReactNode } from 'react';
import { slots, type Slot } from './model';

function Balloon({ red, place }: { red: boolean; place: number }) {
  const main = red ? 'var(--vit-red)' : 'var(--vit-blue)';
  const light = red ? 'var(--vit-coral)' : 'var(--vit-sky)';
  const shade = red ? '#962e25' : '#234263';
  const x = place % 2 ? 382 : 168;
  const y = place < 2 ? 112 : 307;
  return (
    <g
      className="vit-balloon"
      style={{ transform: `translate(${x}px,${y}px)` }}
      fill="none"
      stroke="var(--vit-outline)"
      strokeWidth="2.4"
    >
      <path d="M-15 66L-10 99H10L15 66M-5 64V98M5 64V98" />
      <path d="M-11-70Q0-85 11-70" fill={shade} />
      <path
        fill={main}
        d="M0-73C-41-73-70-45-70-9C-70 25-33 53-15 72H15C33 53 70 25 70-9C70-45 41-73 0-73Z"
      />
      <path
        fill={light}
        d="M0-73C-23-73-48-50-48-9C-48 21-22 53-10 72H10C22 53 48 21 48-9C48-50 23-73 0-73Z"
        strokeWidth="1.6"
      />
      <path
        fill={main}
        d="M0-73C-23-58-20 10-4 72H4C20 10 23-58 0-73Z"
        strokeWidth="1.6"
      />
      <path
        fill="var(--vit-cream)"
        d="M-68 4Q-56 14-46 7Q-31 20-16 10Q0 23 16 10Q31 20 46 7Q56 14 68 4L64 13Q56 22 44 18Q30 31 15 22Q0 34-15 22Q-30 31-44 18Q-56 22-64 13Z"
        strokeWidth="1.7"
      />
      <path
        fill={shade}
        opacity=".21"
        stroke="none"
        d="M24-69Q70-8 10 59L-22 65L-15 72H15C33 53 70 25 70-9Q70-55 24-69Z"
      />
      <path
        d="M-57-20Q-53-37-41-46M-34-52L-31-54"
        stroke="var(--vit-cream)"
        strokeWidth="4"
        opacity=".84"
      />
      <path d="M-19 66H19L15 74H-15Z" fill={shade} />
      <path d="M-12 94H12L10 112H-10Z" fill="#c78548" />
      <path d="M-13 94H13V100H-13Z" fill="#fed784" />
      <path d="M-6 105H5" strokeWidth="1.6" />
      <path
        d="M-17 67Q-30 62-34 71T-53 74L-45 80L-49 86Q-34 91-30 79T-16 71Z"
        fill={main}
        strokeWidth="1.8"
      />
    </g>
  );
}

function Village() {
  return (
    <g stroke="var(--vit-outline)" strokeWidth="1.7">
      <path
        d="M123 377V319H141V377M100 381V353H126V381M142 369V340H177V369M178 381V353H205V381"
        fill="var(--vit-cream)"
      />
      <path
        d="M120 319L132 285L144 319ZM95 353L111 341L130 353ZM136 340L151 328H166L183 340ZM174 353L192 340L209 353Z"
        fill="#ae5833"
      />
      <path
        d="M132 299V279M128 283H136M132 328V336M150 347V353M159 347V353M167 347V353M106 359V366M117 359V366M186 359V367M195 359V367"
        strokeWidth="3"
      />
      <path d="M91 375V336M214 369V332" strokeWidth="5" />
      <path
        d="M91 361C73 361 87 305 91 301C95 305 109 361 91 361ZM214 355C198 355 210 300 214 297C218 300 230 355 214 355Z"
        fill="var(--vit-pine)"
      />
    </g>
  );
}

type View = {
  red: Slot;
  hero?: boolean;
  sunset?: number;
  guides?: boolean;
  focus?: Slot;
  children?: ReactNode;
};

// The central 460 units form a square crop for every magnified patch view.
export function Valley({
  red,
  hero,
  sunset = 0,
  guides,
  focus,
  children,
}: View) {
  const id = useId();
  const index = slots.indexOf(red);
  const label = `The ${index < 2 ? 'red' : 'blue'} balloon is higher in the picture. Red is in the ${index < 2 ? 'upper' : 'lower'} ${index % 2 ? 'right' : 'left'}.${sunset ? ' A red sun is in the lower left.' : ''}`;
  return (
    <svg
      className={hero ? 'vit-valley plate' : 'vit-valley'}
      viewBox={hero ? '0 0 550 460' : '45 0 460 460'}
      aria-label={label}
    >
      <title>{label}</title>
      <defs>
        <clipPath id={id + 'edge'}>
          <path
            className="vit-cutout"
            d="M15 295C-5 139 78 17 219 11C405 1 533 74 540 233C547 370 457 453 287 451C134 450 29 406 15 295Z"
          />
          <rect className="vit-square" width="550" height="460" />
        </clipPath>
        <linearGradient id={id + 'day'} x2="0" y2="1">
          <stop stopColor="var(--vit-horizon)" />
          <stop offset=".58" stopColor="var(--vit-cream)" />
        </linearGradient>
        {hero && (
          <filter id={id + 'grain'}>
            <feTurbulence
              type="fractalNoise"
              baseFrequency=".61"
              numOctaves="3"
            />
          </filter>
        )}
      </defs>
      <g
        clipPath={hero ? `url(#${id}edge)` : undefined}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.5"
        stroke="var(--vit-line)"
      >
        <path fill={`url(#${id}day)`} d="M0 0H550V460H0Z" />
        <path
          fill="var(--vit-cream)"
          d="M-12 140Q5 105 42 115Q61 85 87 104Q116 92 119 128Q144 127 154 140ZM328 109Q330 96 355 96Q369 63 398 78Q432 22 475 85Q509 80 511 109ZM212 170Q217 158 234 160Q260 121 286 157Q310 148 321 170Z"
        />
        <g stroke="var(--vit-outline)" fill="none" strokeWidth="3.3">
          <path d="M253 95Q264 92 271 101Q274 89 286 87M288 68Q299 66 304 76Q308 65 318 64M335 148Q346 147 351 154Q354 144 364 144M68 215Q78 212 83 221Q88 211 98 213" />
        </g>
        <path
          fill="var(--vit-far)"
          d="M-5 285L74 229L106 245L154 208L203 239L274 193L329 228L393 178L417 194L466 164L556 222V383H-5Z"
        />
        <path
          fill="var(--vit-cream)"
          stroke="none"
          d="M241 214L274 193L309 216L282 210L273 218L260 209ZM366 199L393 178L418 195L398 191L389 197L382 192ZM433 185L466 164L501 187L473 179L463 185L452 180Z"
        />
        <path
          fill="var(--vit-ridge)"
          d="M-3 280L51 243L118 270L167 242L276 290L353 242L433 265L487 225L557 202V356H-3Z"
        />
        <path
          fill="var(--vit-field)"
          d="M-3 273Q129 280 336 358L555 318V464H-3Z"
        />
        <path
          fill="var(--vit-meadow)"
          d="M559 241Q457 274 205 350Q101 382-3 371V464H559Z"
        />
        <path
          fill="var(--vit-river)"
          d="M295 295Q211 308 290 320C359 330 353 342 276 348C204 354 233 365 308 371C415 380 359 402 299 417Q247 431 327 464H210Q183 428 275 405C341 387 320 386 270 380C165 367 183 348 268 341C327 336 341 331 284 324Q196 309 295 295Z"
        />
        <path
          stroke="var(--vit-cream)"
          strokeWidth="3"
          fill="none"
          d="M260 350L288 346M286 376L314 379M232 437Q232 429 250 421M238 447L246 454"
        />
        <Village />
        <path fill="var(--vit-grass)" d="M-3 337Q121 332 278 460H-3Z" />
        <path
          fill="var(--vit-pine)"
          d="M-3 390Q96 385 179 467H-3ZM550 320Q498 324 457 390Q419 441 315 465H550Z"
        />
        {[22, 55, 76, 448, 482, 511, 539].map((x, i) => (
          <path
            key={x}
            transform={`translate(${x} ${[280, 306, 350, 372, 330, 277, 239][i]})`}
            fill="var(--vit-dark)"
            d="M0 0L-14 42L-7 39L-22 73L-11 69L-28 105H-3V134H3V105H28L11 69L22 73L7 39L14 42Z"
          />
        ))}
        {sunset > 0 && (
          <circle
            cx="155"
            cy="333"
            r={32 + 15 * sunset}
            fill="var(--vit-red)"
          />
        )}
        <Balloon red place={index} />
        <Balloon red={false} place={3 - index} />
        {hero && (
          <path
            className="vit-grain"
            d="M0 0H550V460H0Z"
            filter={`url(#${id}grain)`}
          />
        )}
        {guides && (
          <g fill="none" strokeWidth="4">
            <path
              d="M0 230H550M275 0V460"
              stroke="var(--vit-outline)"
              opacity=".75"
            />
            <path
              d="M0 230H550M275 0V460"
              stroke="white"
              strokeDasharray="9 11"
            />
          </g>
        )}
        {focus &&
          slots.map((slot, i) => (
            <rect
              key={slot}
              x={45 + 230 * (i % 2)}
              y={i < 2 ? 0 : 230}
              width="230"
              height="230"
              fill={focus === slot ? 'none' : 'var(--paper)'}
              fillOpacity=".55"
              stroke="none"
            />
          ))}
        {children}
      </g>
    </svg>
  );
}
