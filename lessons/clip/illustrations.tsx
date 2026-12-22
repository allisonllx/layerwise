/* oxlint-disable jsx-a11y/prefer-tag-over-role -- Inline SVG illustrations use role="img" for their accessible names. */
import { useId } from 'react';
import { examples } from './model';
export function Picture({ i = 0, fresh = false }) {
  if (i === 0)
    return (
      <span className={'art mini' + (fresh ? ' orange' : '')}>
        <span className="forJournal">
          <Garden fresh={fresh} />
        </span>
        <span className="forPlay">
          <Buddy fresh={fresh} />
        </span>
      </span>
    );
  return <Other i={i} />;
}
function Other({ i }: { i: number }) {
  const key = useId().replaceAll(':', '');
  return (
    <svg
      className="art"
      preserveAspectRatio="xMidYMid slice"
      viewBox="0 0 360 260"
      role="img"
      aria-label={examples[i].name + ' illustration'}
    >
      <defs>
        <filter id={key}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".56"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
      </defs>
      <path fill={['#f4bd65', '#96cbd4', '#f0ccb6'][i]} d="M0 0H360V260H0z" />
      <circle cx="263" cy="80" r="55" fill="#fff1bb" />
      <path fill="#f7e9c7" d="M0 140Q68 107 146 142T360 95V260H0" />
      <path fill="#6c9780" d="M0 142Q100 208 215 167T360 130V260H0" />
      <path fill="#265758" d="M0 220Q80 163 219 213T360 191V260H0" />
      {[0, 1, 2].map((j) => (
        <path
          key={j}
          d="M0 2q6 -3 11 3q1 -6 9 -7"
          fill="none"
          stroke="#262b31"
          strokeWidth="2"
          transform={
            'translate(' + (36 + 27 * j) + ' ' + (58 - (j % 2) * 17) + ')'
          }
        />
      ))}
      {i === 1 ? (
        <g
          fill="none"
          strokeWidth="8"
          stroke="#172939"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="91" cy="169" r="54" fill="#fbf3dcaa" />
          <circle cx="267" cy="169" r="54" fill="#fbf3dcaa" />
          <path
            d="M91 169L143 98H240L168 169ZM168 169L135 75M267 169L227 65"
            stroke="#d84c27"
          />
          <path d="M115 74H153M227 66H261q18 7 2 19M168 169l9 18h13" />
        </g>
      ) : (
        <g>
          <circle cx="180" cy="98" r="78" fill="#24534c" />
          <circle cx="121" cy="114" r="51" fill="#417961" />
          <circle cx="224" cy="104" r="62" fill="#396450" />
          <path
            d="M180 224V69m0 93 -57 -51m57 24 60-54"
            fill="none"
            stroke="#342d28"
            strokeWidth="11"
          />
        </g>
      )}
      <path
        d="M0 0H360V260H0z"
        filter={'url(#' + key + ')'}
        opacity=".16"
        style={{ mixBlendMode: 'multiply' }}
      />
    </svg>
  );
}
export function Garden({ fresh = false }) {
  const id = 'paper' + useId().replaceAll(':', '');
  const ink = fresh ? '#ac552f' : '#233431',
    shade = fresh ? '#863c21' : '#162922',
    cream = '#fff1cc';
  return (
    <svg
      role="img"
      aria-label={
        fresh
          ? 'An orange cat on a stack of books'
          : 'A cat sitting on a stack of books by a sunny window'
      }
      className="plate"
      viewBox="0 0 510 454"
    >
      <defs>
        <filter id={id}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".55"
            numOctaves="4"
            stitchTiles="stitch"
          />
        </filter>
        <clipPath id={id + 'a'}>
          <path d="M59 372V192A194 187 0 0 1 447 192V372Z" />
        </clipPath>
        <g id={id + 'b'}>
          <path
            d="M0 0Q-26 -53 -4 -117"
            fill="none"
            stroke="#384d34"
            strokeWidth="3"
          />
          {[0, 1, 2, 3].map((i) => (
            <g
              key={i}
              transform={
                'translate(' +
                (-7 - i * 2) +
                ' ' +
                (-15 - i * 25) +
                ') rotate(' +
                i * 5 +
                ')'
              }
            >
              <path
                fill={i % 2 ? '#456044' : '#778050'}
                d="M0 0Q-34 0 -39 -35Q-9 -33 0 0M0 -4Q9 -40 36 -39Q33 -11 0 -4"
              />
            </g>
          ))}
        </g>
        <g id={id + 'f'}>
          {[0, 60, 120, 180, 240, 300].map((i) => (
            <ellipse
              key={i}
              cy="-8"
              rx="5"
              ry="9"
              fill="#fff5d7"
              transform={'rotate(' + i + ')'}
            />
          ))}
          <circle r="5" fill="#d6942c" />
        </g>
      </defs>
      <g clipPath={'url(#' + id + 'a)'}>
        <path fill="#f5cf88" d="M0 0H510V400H0Z" />
        <circle cx="337" cy="110" r="58" fill="#fff3cd" />
        <path
          fill="#fbe4b0"
          d="M0 165Q42 146 97 150Q104 125 134 132Q146 82 187 106Q216 112 217 143Q290 140 315 172H0M245 198Q305 163 354 173Q372 126 413 151Q425 114 481 118V209Z"
        />
        <path fill="#dbaa64" d="M0 174Q100 135 201 210T510 160V370H0" />
        <path fill="#94955d" d="M0 208Q167 312 292 218T510 208V380H0" />
        <path fill="#687749" d="M0 249Q189 198 309 268T510 185V370H0" />
        {[0, 1, 2, 3].map((j) => (
          <g
            key={j}
            transform={
              'translate(' + (325 + j * 22) + ' ' + (218 - j * 9) + ')'
            }
          >
            <path fill="#425c42" d="M-6 0Q-9 -21 1 -53Q10 -32 7 1Z" />
            <path stroke="#425c42" strokeWidth="2" d="M1 -14V8" />
          </g>
        ))}
        <path d="M59 270Q170 237 216 270T451 258V375H59" fill="#4b694d" />
        <path
          d="M117 18V362M397 16V360M50 232H457"
          stroke="#f7e7bd"
          strokeWidth="8"
          fill="none"
        />
        <path
          d="M61 370V192A192 185 0 0 1 445 192V370"
          fill="none"
          stroke="#c38149"
          strokeWidth="9"
        />
        <path
          d="M53 365V192A200 196 0 0 1 453 192V365Z"
          fill="#674615"
          filter={'url(#' + id + ')'}
          opacity=".24"
          style={{ mixBlendMode: 'multiply' }}
        />
      </g>
      <path fill="#c27a45" d="M25 356H485L506 402H4Z" />
      <path fill="#875030" d="M4 402H506V410H4Z" />
      <path
        d="M38 379H409M90 392H480M8 400H343"
        stroke="#995530"
        strokeWidth="1.3"
      />
      <ellipse
        cx="249"
        cy="393"
        rx="172"
        ry="12"
        fill="#653a23"
        opacity=".33"
      />
      <g transform="translate(396 327)">
        <use href={'#' + id + 'b'} transform="rotate(31) scale(.97)" />
        <use href={'#' + id + 'b'} transform="rotate(-6) scale(.76)" />
        <path
          d="M-16 -6Q-7 -69 40 -130"
          fill="none"
          stroke="#425a38"
          strokeWidth="2"
        />
        <use href={'#' + id + 'f'} transform="translate(42 -131)" />
        <use href={'#' + id + 'f'} transform="translate(0 -82) scale(.85)" />
        <use href={'#' + id + 'f'} transform="translate(60 -69) scale(.75)" />
        <path d="M-42 -18H45L33 42Q0 52 -32 42Z" fill="#a9492d" />
        <rect x="-46" y="-25" width="95" height="13" rx="3" fill="#d97044" />
        <path
          d="M-37 3Q0 11 40 3M-35 13Q0 21 38 13"
          stroke="#efab6a"
          strokeWidth="3"
          fill="none"
        />
      </g>
      <g transform="rotate(-3 242 361)">
        {(
          [
            ['#274f46', 126, 250],
            ['#b95332', 107, 238],
            ['#e1a146', 133, 226],
          ] as const
        ).map(([c, x, w], j) => (
          <g transform={'translate(' + x + ' ' + (368 - j * 25) + ')'} key={j}>
            <rect height="27" width={w} rx="6" fill={c} />
            <path
              d={
                'M' +
                (w - 56) +
                ' 4H' +
                w +
                'Q' +
                (w - 5) +
                ' 13 ' +
                w +
                ' 23H' +
                (w - 56) +
                'Z'
              }
              fill="#fcebc1"
            />
            <path
              d={'M19 4V23M24 4V23M' + (w - 69) + ' 4V23M' + (w - 74) + ' 4V23'}
              stroke="#f8d491"
              strokeWidth="2"
            />
            <path d="M49 14H113" stroke="#ffedbb" strokeWidth="3" />
          </g>
        ))}
        <path d="M185 363v68l14-14 14 12v-66" fill="#cf6136" />
      </g>
      <path
        d="M277 290C206 317 115 264 86 322S129 413 77 437"
        fill="none"
        stroke={ink}
        strokeWidth="31"
        strokeLinecap="round"
      />
      <path
        d="M76 409Q97 423 108 410M70 330Q89 345 102 337"
        stroke="#fff1cc"
        opacity=".18"
        strokeWidth="5"
        fill="none"
      />
      <path
        d="M171 320Q122 319 139 257Q148 215 215 198L224 167H297Q344 239 323 317Z"
        fill={ink}
      />
      <path d="M167 316Q120 285 163 242Q165 302 220 291L241 317" fill={shade} />
      <path
        d="M223 185Q202 222 241 260L238 307Q217 327 270 320L277 258L291 307Q271 326 314 320Q327 301 304 225L302 187Z"
        fill={cream}
      />
      <path
        d="M187 131L178 51Q179 43 185 47L235 86Q251 80 281 86L328 48Q339 39 337 59L330 139Q348 183 303 202Q251 226 201 197Q165 175 187 131Z"
        fill={ink}
      />
      <path d="M192 66L218 91L195 104ZM323 67L299 91L320 102Z" fill="#e58c70" />
      <path
        d="M257 135Q264 163 291 164Q319 164 306 193Q270 220 220 202Q203 186 214 173Q222 163 235 164Q250 162 257 135Z"
        fill={cream}
      />
      {[220, 294].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="133" rx="20" ry="21" fill="#ffc969" />
          <ellipse cx={x + 4} cy="132" rx="9.5" ry="17" fill="#142922" />
          <circle cx={x + 8} cy="125" r="4" fill="#fffced" />
        </g>
      ))}
      <path d="M247 168Q256 164 267 168L257 177Z" fill="#d86649" />
      <path
        d="M257 176q-5 12-14 6m14-6q6 12 14 6M223 167l-71-12m72 20-78 6m81 0-61 22m126-36 66-16m-66 23 78 5m-81 3 57 21"
        fill="none"
        stroke="#252e25"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M218 209Q260 223 306 208"
        stroke="#bd432f"
        strokeWidth="9"
        fill="none"
      />
      <circle cx="267" cy="223" r="10" fill="#f7b84d" />
      <path d="M262 224h10" stroke="#82511d" strokeWidth="2" />
      <path
        d="M38 359Q-6 326 12 275Q52 317 38 359M40 359Q37 308 89 286Q83 340 40 359"
        fill="#234b3a"
      />
      <use
        href={'#' + id + 'b'}
        transform="translate(64 304) rotate(-7) scale(.78)"
      />
      <path fill="#f8df9e" d="M24 302H92L81 365Q48 377 30 362Z" />
      <path
        stroke="#be613a"
        strokeWidth="4"
        fill="none"
        d="M27 319L37 334L47 320L57 336L69 320L77 335L88 318"
      />
      <path
        d="M363 401Q395 369 437 389Q404 416 363 401M389 399Q438 391 454 435Q406 436 389 399M415 398Q444 359 490 385Q460 409 415 398"
        fill="#405e36"
      />
      <use href={'#' + id + 'f'} transform="translate(403 400) scale(1.3)" />
      <path
        d="M128 217Q218 144 338 204L329 323H133Z"
        opacity=".1"
        style={{ mixBlendMode: 'multiply' }}
        filter={'url(#' + id + ')'}
      />
    </svg>
  );
}
export function Buddy({ fresh = false }) {
  return (
    <svg
      viewBox="0 0 430 324"
      role="img"
      aria-label={
        fresh
          ? 'A new orange cat'
          : 'Illustration of a happy black and white cat'
      }
      className="plate"
    >
      <g
        stroke="var(--ink)"
        strokeWidth="5"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          d="M180 273C117 302 61 261 81 216S64 152 47 166"
          strokeWidth="34"
          fill="none"
        />
        <path
          fill="var(--ink)"
          d="M129 285Q106 194 173 151H259Q325 199 299 284Z"
        />
        <path fill="#fff9ec" d="M171 279Q155 190 216 190Q267 192 258 279Z" />
        <g transform="rotate(-6 219 142)">
          <path
            fill="var(--ink)"
            d="M111 99L113 28Q113 14 129 24L183 57Q219 49 252 57L309 22Q326 13 324 33L323 101Q353 146 323 187Q291 227 216 224Q129 224 106 181Q85 151 111 99Z"
          />
          <path
            fill="#ff9272"
            stroke="none"
            d="M128 42L165 67L130 82ZM309 42L273 68L308 81Z"
          />
          {[165, 271].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="126" rx="36" ry="38" fill="#fff4cd" />
              <ellipse cx={x - 1} cy="128" rx="21" ry="26" fill="var(--ink)" />
              <circle cx={x + 6} cy="119" r="8" fill="white" stroke="none" />
            </g>
          ))}
          <path
            fill="#fff9ec"
            d="M217 138Q206 163 173 161C135 158 123 199 167 216Q210 236 269 216C311 196 300 161 263 161Q231 164 217 138Z"
          />
          <path fill="#ff9170" d="M203 167Q217 161 233 167L218 180Z" />
          <path
            fill="none"
            d="M217 181q-10 18-25 7m25-7q10 18 25 7M142 163l-58-6m60 19-65 11m214-25 59-9m-57 22 65 8"
          />
        </g>
        {[148, 282].map((x) => (
          <g key={x} transform={'translate(' + x + ' 275)'}>
            <rect
              x="-41"
              y="-22"
              width="82"
              height="45"
              rx="22"
              fill="#fff9ec"
            />
            <path d="M-11 22v-10m22 10v-10" />
          </g>
        ))}
        <path
          fill="#ffca46"
          d="M57 36Q61 61 84 61Q62 64 57 88Q54 65 31 63Q54 60 57 36ZM368 196Q371 218 390 220Q371 223 368 244Q362 224 345 220Q365 217 368 196Z"
        />
        <path fill="none" d="M365 77l16-24m-7 40 28-9M45 289l-19 11" />
      </g>
    </svg>
  );
}
