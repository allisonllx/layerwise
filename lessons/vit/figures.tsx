import { useId, useState, type ReactNode } from 'react';
import { ArrowLeftRight, ArrowRight } from 'lucide-react';
import { Choices, Dial } from '../foundations';
import {
  counts,
  flight,
  imageSide,
  pixelWeight,
  slots,
  widths,
  type Slot,
  type Token,
} from './model';
import { Valley } from './valley';

const names = ['Class', ...slots];
const signed = (x: number) =>
  x < 0 ? '−' + Math.abs(x) : x > 0 ? '+' + x : '0';
const fixed = (x: number) => x.toFixed(2).replace('-', '−');
const part = (x: number) => x.toFixed(3).replace('-', '−');
const percent = (x: number) => (100 * x).toFixed(1) + '%';
const token = ([x, y]: Token) => `[${signed(x)}, ${signed(y)}]`;
const original = flight();
const colourName = (x: number) => (x > 0 ? 'red' : x < 0 ? 'blue' : 'sky');

function Lab({ children }: { children: ReactNode }) {
  return <div className="vit-lab fd-stack">{children}</div>;
}

function Swatch({
  pixels,
  small = false,
}: {
  pixels: number[];
  small?: boolean;
}) {
  return (
    <span
      className={small ? 'vit-pixels vit-mini' : 'vit-pixels'}
      aria-hidden="true"
    >
      {pixels.map((p, i) => (
        <span key={i} data-pixel={colourName(p)}>
          {small ? null : signed(p)}
        </span>
      ))}
    </span>
  );
}

type SelectPatch = { slot: Slot; select: (slot: Slot) => void };

function Photo({
  red,
  focus,
  sunset,
  select,
}: {
  red: Slot;
  focus?: Slot;
  sunset?: number;
  select?: (s: Slot) => void;
}) {
  return (
    <div className="vit-photo">
      <Valley red={red} guides focus={focus} sunset={sunset} />
      <div className="vit-corners">
        {slots.map((s) =>
          select ? (
            <button
              key={s}
              onClick={() => select(s)}
              aria-label={'Move red to ' + s}
              aria-pressed={s === red}
            >
              <span>{s}</span>
            </button>
          ) : (
            <div key={s}>
              <span>{s}</span>
            </div>
          ),
        )}
      </div>
    </div>
  );
}

export function PatchLab({ slot, select }: SelectPatch) {
  const piece = original.pieces[slots.indexOf(slot)];
  return (
    <Lab>
      <div className="vit-side vit-pair">
        <Photo red="A" focus={slot} />
        <fieldset className="vit-board" aria-label="Pick a patch">
          {original.pieces.map((p) => (
            <button
              key={p.slot}
              onClick={() => select(p.slot)}
              aria-pressed={p.slot === slot}
              aria-label={`Patch ${p.slot}, pixels ${p.pixels.join(', ')}`}
            >
              <Swatch pixels={p.pixels} />
            </button>
          ))}
        </fieldset>
      </div>
      <div className="vit-legend">
        <span data-pixel="red">Red +1</span>
        <span data-pixel="sky">Other 0</span>
        <span data-pixel="blue">Blue −1</span>
      </div>
      <div className="fd-result" aria-live="polite">
        <div className="vit-flat">
          <b>Patch {slot}</b> <ArrowRight aria-hidden="true" size={16} />
          <span>{piece.pixels.map(signed).join('  ')}</span>
        </div>
        <div className="fd-hint">
          Read the top pair first, then the bottom pair.
        </div>
      </div>
    </Lab>
  );
}

export function ProjectionLab({ slot, select }: SelectPatch) {
  const piece = original.pieces[slots.indexOf(slot)];
  return (
    <Lab>
      <fieldset className="vit-strip" aria-label="Project a patch">
        {original.pieces.map((p) => (
          <button
            key={p.slot}
            aria-pressed={p.slot === slot}
            onClick={() => select(p.slot)}
          >
            <Swatch pixels={p.pixels} small /> {p.slot}
          </button>
        ))}
      </fieldset>
      <div className="vit-sums">
        <span>Pixels</span>
        {piece.pixels.map((p, i) => (
          <b key={i} data-pixel={colourName(p)}>
            {signed(p)}
          </b>
        ))}
        <span>Weight</span>
        {piece.pixels.map((_, i) => (
          <span key={i}>× {pixelWeight}</span>
        ))}
        <span>Parts</span>
        {piece.pixels.map((p, i) => (
          <b key={i}>{signed(p * pixelWeight)}</b>
        ))}
      </div>
      <div className="fd-result" aria-live="polite">
        <b>The four parts add up to {signed(piece.colour)}.</b>
        <div>
          Patch {slot} becomes {token([piece.colour, 0])}.
        </div>
      </div>
      <div className="fd-hint">
        Each token has two numbers, [colour, height]. For now the weight on
        every pixel for height is 0.
      </div>
    </Lab>
  );
}

export type Frame = {
  red: 'A' | 'D';
  positions: boolean;
  swap: () => void;
  toggle: () => void;
};

function FrameControls({ red, positions, swap, toggle }: Frame) {
  return (
    <div className="vit-controls">
      <button onClick={swap}>
        <ArrowLeftRight /> Swap balloons
      </button>
      <button aria-pressed={positions} onClick={toggle}>
        Height {positions ? 'on' : 'off'}
      </button>
      <div className="fd-hint">
        Red in {red} · Blue in {red === 'A' ? 'D' : 'A'}
      </div>
    </div>
  );
}

export function PositionLab(frame: Frame) {
  const { red, positions } = frame;
  const { tokens } = flight(red, positions);
  const current = tokens[slots.indexOf(red) + 1];
  return (
    <Lab>
      <FrameControls {...frame} />
      <div className="vit-side">
        <Photo red={red} />
        <div className="vit-tokens">
          {slots.map((s, i) => (
            <div key={s}>
              <b data-pixel={colourName(tokens[i + 1][0])}>{s}</b>
              {token(tokens[i + 1])}
            </div>
          ))}
        </div>
      </div>
      <div className="fd-result" aria-live="polite">
        <b>Red patch · {red}</b>
        <div className="vit-formula">
          {token([current[0], 0])} + {token([0, current[1]])} = {token(current)}
        </div>
      </div>
      <div className="fd-hint">
        {positions
          ? 'The first number follows the balloon. The second stays with the square.'
          : 'Swap again. Red keeps exactly the same two numbers wherever it goes.'}
      </div>
    </Lab>
  );
}

function TokenName({ i, colour }: { i: number; colour: number }) {
  return <b data-pixel={i ? colourName(colour) : 'class'}>{names[i]}</b>;
}

export function AttentionLab({ red, positions }: Frame) {
  const [receiver, choose] = useState('Class');
  const { tokens, rows } = flight(red, positions);
  const { query, matches, amounts, total, shares } =
    rows[names.indexOf(receiver)];
  const strongest = shares.indexOf(Math.max(...shares.slice(1)), 1);
  const key = tokens[strongest][0];
  const match = matches[strongest];
  return (
    <Lab>
      <Choices
        label="Receiving token"
        options={names}
        value={receiver}
        onChange={choose}
      />
      <div className="vit-read">
        <b>
          {receiver} has query {signed(query)}
        </b>
        <span className="fd-hint">Match = query × key</span>
      </div>
      <table className="vit-table">
        <thead>
          <tr>
            <th>From</th>
            <th>Key</th>
            <th>Match</th>
            <th>Amount</th>
            <th>Share</th>
          </tr>
        </thead>
        <tbody>
          {tokens.map(([key], i) => (
            <tr key={names[i]}>
              <th scope="row" aria-label={names[i]}>
                <TokenName i={i} colour={key} />
              </th>
              <td>{signed(key)}</td>
              <td>{signed(matches[i])}</td>
              <td>{fixed(amounts[i])}</td>
              <td aria-label={percent(shares[i])}>
                <div className="vit-bar">
                  <i style={{ width: percent(shares[i]) }} />
                  <b>{percent(shares[i])}</b>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th colSpan={3}>Total</th>
            <td>{fixed(total)}</td>
            <td>100%</td>
          </tr>
        </tfoot>
      </table>
      <div className="fd-result" aria-live="polite">
        <b>
          {key > 0 ? 'Red' : 'Blue'} patch {names[strongest]} · {signed(query)}{' '}
          × ({signed(key)}) = {signed(match)}
        </b>
        <div>
          Amount ≈ {fixed(amounts[strongest])} from e<sup>{match}</sup>
        </div>
        <div>
          Share ≈ {fixed(amounts[strongest])} ÷ {fixed(total)} ≈{' '}
          {percent(shares[strongest])}
        </div>
      </div>
      <div className="fd-hint">
        {query === 0
          ? 'Every match is zero. All five tokens get an equal share.'
          : query < 0
            ? 'A negative query times a negative key gives blue the largest match.'
            : 'A positive query gives red the largest share.'}{' '}
        Height is {positions ? 'on' : 'off'}. It comes into play next.
      </div>
    </Lab>
  );
}

type Flight = ReturnType<typeof flight>;
function Scores({ model }: { model: Flight }) {
  return (
    <div className="vit-scores">
      <span data-pixel="red">Red {part(model.redScore)}</span>
      <span data-pixel="blue">Blue {part(model.blueScore)}</span>
      <b>{model.guess}</b>
    </div>
  );
}

// Use the same frame as the table, including when the learner has swapped
// the balloons or turned position information off in a previous chapter.
export function redExample({ red, positions }: Frame) {
  const model = flight(red, positions);
  const row = model.rows[0];
  const i = 1 + slots.indexOf(red);
  const share = part(row.shares[i]);
  return (
    'Class takes a share of each token’s value, here its height. Red in ' +
    red +
    ' gets ' +
    percent(row.shares[i]) +
    ' of the mix. Divide by 100 to get ' +
    share +
    '. Its part is ' +
    share +
    ' × (' +
    signed(model.tokens[i][1]) +
    ') = ' +
    part(row.contributions[i]) +
    '.'
  );
}
export function ReadoutLab(frame: Frame) {
  const model = flight(frame.red, frame.positions);
  const { shares, contributions, update } = model.rows[0];
  return (
    <Lab>
      <FrameControls {...frame} />
      <table className="vit-table">
        <thead>
          <tr>
            <th>From</th>
            <th>Share</th>
            <th>× Height</th>
            <th>= Part</th>
          </tr>
        </thead>
        <tbody>
          {model.tokens.map(([key, value], i) => (
            <tr key={names[i]}>
              <th scope="row" aria-label={names[i]}>
                <TokenName i={i} colour={key} />
              </th>
              <td>{percent(shares[i])}</td>
              <td>{signed(value)}</td>
              <td>{part(contributions[i])}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th colSpan={3}>Sum of parts</th>
            <td>{part(update)}</td>
          </tr>
        </tfoot>
      </table>
      <div className="fd-result" aria-live="polite">
        <div className="vit-formula">
          Class [1, 0] + [0, {part(update)}] = [1, {part(update)}]
        </div>
        <Scores model={model} />
      </div>
      <div className="fd-hint">
        {frame.positions
          ? 'The two empty patches cancel. Totals use the unrounded numbers.'
          : 'The red patch still gets the biggest share. Every height is zero, so neither class wins.'}
      </div>
    </Lab>
  );
}

export function ShortcutLab() {
  const [light, set] = useState(0);
  const model = flight('A', true, light);
  const { shares } = model.rows[0];
  return (
    <Lab>
      <Dial
        min={0}
        max={4}
        step={1}
        value={light}
        label="Red pixels in C"
        onChange={set}
      />
      <div className="vit-side">
        <Photo red="A" sunset={light} />
        <div className="vit-sunset">
          <div className="vit-read">
            <b>C</b> <Swatch pixels={model.pieces[2].pixels} small />
          </div>
          <div>
            {light} × 0.5 = {model.pieces[2].colour}
          </div>
          <b>Class shares</b>
          <div className="vit-shares">
            {slots.map((s, i) => (
              <span key={s}>
                {s} {percent(shares[i + 1])}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="fd-result" aria-live="polite">
        <div>
          In the picture · <b>Red higher</b>
        </div>
        <div>Model prediction</div>
        <Scores model={model} />
      </div>
      <div className="fd-hint">
        {light < 3
          ? 'As the sun grows, more of the mix comes from the lower half.'
          : light === 3
            ? 'A and C have equal shares and opposite heights, so they cancel. B’s positive part outweighs D’s negative part. Red stays ahead.'
            : 'The sun has a key of 2, beating the balloon’s 1.5. The model mistakes a red sky for a low red balloon.'}
      </div>
    </Lab>
  );
}

const sizes = widths.map((w) => w + ' px');
const integer = (n: number) => n.toLocaleString('en-US');
export function CostLab() {
  const id = useId();
  const [size, resize] = useState('16 px');
  const [mode, set] = useState('Full attention');
  const width = widths[sizes.indexOf(size)];
  const { across, patches, tokens, pairs } = counts(width);
  const step = 460 / across;
  const start = (Math.floor(across / 2) - 1) * step;
  const local = mode === '3 × 3 filter';
  const compare = width === 8 ? 16 : 32;
  const factor = (pairs / counts(compare).pairs).toFixed(1);
  return (
    <Lab>
      <Choices
        label="Patch width"
        value={size}
        options={sizes}
        onChange={resize}
      />
      <div className="vit-side vit-cost">
        <Valley red="A">
          <defs>
            <pattern
              id={id}
              patternUnits="userSpaceOnUse"
              width={step}
              height={step}
              x="45"
            >
              <path
                d={`M0 ${step}V0H${step}`}
                fill="none"
                stroke="#283230"
                strokeWidth="3"
              />
            </pattern>
            <mask id={id + 'mask'}>
              <rect x="45" width="460" height="460" fill="white" />
              <rect
                x={45 + start}
                y={start}
                width={step * 3}
                height={step * 3}
                fill="black"
              />
            </mask>
          </defs>
          <g stroke="none">
            {local && (
              <rect
                x="45"
                width="460"
                height="460"
                mask={`url(#${id}mask)`}
                fill="var(--paper)"
                fillOpacity=".82"
              />
            )}
            <rect x="45" width="460" height="460" fill={`url(#${id})`} />
            <rect
              x={45 + start + step}
              y={start + step}
              width={step}
              height={step}
              fill="#232a28"
              stroke="#fff9ed"
              strokeWidth="4"
            />
          </g>
        </Valley>
        <div className="vit-receipt">
          <span>Per side</span>
          <b>
            {imageSide} ÷ {width} = {across}
          </b>
          <span>Patches</span>
          <b>
            {across} × {across} = {patches}
          </b>
          <span>With class</span>
          <b>
            {patches} + 1 = {tokens}
          </b>
        </div>
      </div>
      <Choices
        label="Reach in one layer"
        options={['Full attention', '3 × 3 filter']}
        value={mode}
        onChange={set}
      />
      <div className="fd-result" aria-live="polite">
        {local ? (
          <>
            <b>The centre square can use 9 patches.</b>
            <div>
              One local filter sees a 3 × 3 neighbourhood on this same grid.
              Stacking layers extends its reach.
            </div>
          </>
        ) : (
          <>
            <b>
              {tokens} × {tokens} = {integer(pairs)} attention scores
            </b>
            <div>
              The centre patch can use all {tokens} tokens. Every other token
              gets the same reach.
            </div>
          </>
        )}
      </div>
      <div className="fd-hint">
        {width === 32
          ? 'Halve the width to 16 pixels. How many times more scores will full attention compute?'
          : `Full attention uses ${factor} times as many scores as at ${compare} px (${integer(counts(compare).pairs)} scores).`}
      </div>
    </Lab>
  );
}

export function RaceAgain() {
  const [red, move] = useState<Slot>('A');
  const model = flight(red);
  const { contributions, shares } = model.rows[0];
  const r = slots.indexOf(red);
  const b = 3 - r;
  return (
    <Lab>
      <div className="vit-side">
        <Photo red={red} select={move} />
        <div className="vit-receipt">
          <span>Red · {red}</span>
          <b>{token(model.tokens[r + 1])}</b>
          <span>Its share</span>
          <b>{percent(shares[r + 1])}</b>
          <span>Its part</span>
          <b>{part(contributions[r + 1])}</b>
        </div>
      </div>
      <div className="fd-result" aria-live="polite">
        <b>
          Red {red} and blue {slots[b]}
        </b>
        <div>
          {part(contributions[r + 1])} + ({part(contributions[b + 1])}) ≈{' '}
          {part(model.redScore)}
        </div>
        <Scores model={model} />
      </div>
      <div className="fd-hint">
        The other two squares cancel and the class token adds zero. Only a move
        across rows can change this answer.
      </div>
    </Lab>
  );
}
