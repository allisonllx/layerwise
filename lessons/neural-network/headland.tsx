// Two opposite transitions on the same dark gallery. The boxes enlarge
// binary samples of the painting, with each pair in reading order.
export function Headland({
  play,
  guess,
}: {
  play: boolean;
  guess: number | null;
}) {
  const ink = play ? '#142d48' : '#2f3432',
    dark = play ? '#1c436b' : '#314a53',
    water = play ? '#66ceea' : '#79a8a6',
    terra = play ? '#ff7049' : '#c75332',
    halo = play ? '#ffce50' : '#f6b769',
    light = play ? '#fffdec' : '#fff2d4',
    hill = play ? '#77ad90' : '#a4a57a';
  const samples = [
    { name: 'West', x: 22, edge: 199 },
    { name: 'East', x: 372, edge: 321 },
  ];
  return (
    <svg
      className="plate"
      aria-label="On the west side the bright sky gives way to the dark lighthouse. On the east side the dark lighthouse gives way to bright sky. Each sample shows its two pixels from left to right."
      viewBox="0 0 520 414"
    >
      <defs>
        <clipPath id="headland">
          <path
            d={
              play
                ? 'M0 0H520V414H0Z'
                : 'M16 224C8 93 131 16 237 8S484 47 503 187Q527 355 351 395C172 434 26 375 16 224Z'
            }
          />
        </clipPath>
        <linearGradient id="nn-evening" x2="0" y2="1">
          <stop stopColor={play ? '#87cdff' : '#edb576'} />
          <stop offset=".75" stopColor={light} />
        </linearGradient>
      </defs>
      <g
        clipPath="url(#headland)"
        stroke={play ? ink : 'none'}
        strokeWidth="2.7"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path fill="url(#nn-evening)" d="M-3-3H524V423H-3Z" />
        <circle cx="388" cy="220" r="56" fill={halo} />
        <path
          fill={light}
          d="M-6 114H157Q154 102 139 102Q122 74 96 93Q76 85 67 101Q5 87 -6 114ZM374 95H542V44Q493 21 452 53Q427 40 420 73Q391 71 374 95Z"
        />
        <path
          fill={hill}
          d="M-9 218L54 213L73 225L98 222L163 255L276 285L381 258L459 232L504 238L541 224V314H-9Z"
        />
        <path fill={water} d="M-6 260H527V424H-6Z" />
        <path
          d="M29 291h83m-38-12h56m15 12h20m190-16h60m-46 14h95m-124 16h75m-29 13h58M67 304h67m-44 18h19"
          stroke={light}
          strokeWidth="4"
        />
        <path
          fill={dark}
          d="M-2 369L90 330L150 336L201 311L328 314L400 361L476 384L475 421H0Z"
        />
        <path
          d="M90 330L211 296L315 301L383 345L300 332L270 351L228 334L189 348L149 336Z"
          fill={hill}
        />
        <path
          d="M97 420L144 381L180 391L241 363L314 380L373 354L460 379L486 420Z"
          fill={ink}
        />
        <g stroke={ink} strokeWidth={play ? 3 : 2}>
          <path fill={light} d="M222 149H298L318 315Q262 331 202 315Z" />
          <path
            fill={terra}
            d="M218 188Q264 197 302 188L307 225Q264 234 213 225ZM208 264Q260 274 312 264L318 303Q264 314 203 303Z"
          />
          <path
            d="M226 168L208 315L236 321L245 168Z"
            stroke="none"
            fill={ink}
            opacity=".18"
          />
          <path d="M248 322V297a12 12 0 1 1 24 0V322Z" fill={dark} />
          <path d="M255 245v9h10v-9zM255 205v9h10v-9z" fill={ink} />
          <path d="M226 128V82H294V128Z" fill={halo} />
          <path d="M244 85V126H276V85Z" fill={light} />
          <path d="M260 41V61M213 83Q260 21 307 83Z" fill={terra} />
          <circle cx="260" cy="44" r="4" fill={ink} />
          <path d="M199 124H321V164H199Z" fill={dark} />
        </g>
        <path
          d="M122 76q10-8 18 1q3-12 16-13m170 15q8-4 13 4q4-9 12-7M100 273q8-6 17 4q4-8 14-9"
          stroke={ink}
          fill="none"
          strokeWidth="3"
        />
      </g>
      {samples.map(({ name, x, edge }, i) => {
        const show = guess === 2 || guess === i;
        const color = show ? 'var(--accent)' : ink;
        return (
          <g key={name}>
            <path
              d={'M' + (x + 63) + ' 172L' + edge + ' 144'}
              stroke={ink}
              strokeWidth="2"
              fill="none"
              strokeDasharray="4 4"
            />
            <rect
              x={edge - 13}
              y="137"
              width="26"
              height="14"
              rx="1"
              stroke={light}
              strokeWidth="5"
              fill="none"
            />
            <rect
              x={edge - 13}
              y="137"
              width="26"
              height="14"
              rx="1"
              stroke={color}
              strokeWidth="2"
              fill="none"
            />
            <g transform={'translate(' + x + ' 154)'}>
              <rect
                x="0"
                y="0"
                width="126"
                height="98"
                rx="13"
                fill="var(--paper)"
                stroke={color}
                strokeWidth={show ? 4 : 2}
              />
              <text
                x="63"
                y="25"
                fill={color}
                fontSize="20"
                textAnchor="middle"
                fontWeight="700"
              >
                {name}
              </text>
              {[i, 1 - i].map((d, j) => (
                <rect
                  key={j}
                  x={10 + j * 55}
                  y="35"
                  width="51"
                  height="51"
                  rx="5"
                  stroke={ink}
                  strokeWidth="1.8"
                  fill={d ? dark : light}
                />
              ))}
            </g>
          </g>
        );
      })}
    </svg>
  );
}
