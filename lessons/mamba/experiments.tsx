import { Equation } from '../../components/equation';
import { useState, useEffect, useMemo } from 'react';
import {
  ArrowRight,
  ArrowDown,
  ArrowUpRight,
  Play,
  Pause,
  RotateCcw,
  Star,
} from 'lucide-react';
import {
  cardCodes,
  encodeCards,
  recallExamples,
  recallState,
  recallVector,
  type RecallToken,
} from './recall';
import {
  run,
  projectOutput,
  survivingWrites,
  inputWeights,
  A,
  D,
} from './model';
import type { ChapterId } from './chapters';

const fmt = (n: number) =>
  (Math.abs(n) < 0.00005 ? 0 : n).toFixed(4).replace('-', '−');
const pct = (n: number) => (100 * n).toFixed(1) + '%';
const original = recallExamples[0].tokens;
export function useExperiment() {
  const [example, setExample] = useState(0);
  const [tokens, setTokens] = useState(original);
  const [position, setPosition] = useState(2);
  const [channel, setChannel] = useState(0);
  const [coordinate, setCoordinate] = useState(0);
  const cards = useMemo(() => tokens.slice(0, -1), [tokens]);
  const input = useMemo(() => encodeCards(tokens), [tokens]);
  const trace = useMemo(() => run(input.values, input.marks), [input]);
  function choose(i: number) {
    setExample(i);
    setTokens(recallExamples[i].tokens);
    setPosition(2);
  }
  function toggle(i: number) {
    setTokens((prev) =>
      prev.map((t, j) => (i === j ? { ...t, marked: !t.marked } : t)),
    );
    setPosition(i);
  }
  return {
    example,
    choose,
    tokens,
    toggle,
    cards,
    input,
    trace,
    position,
    setPosition,
    channel,
    setChannel,
    coordinate,
    setCoordinate,
    r: trace[position],
  };
}
export type Experiment = ReturnType<typeof useExperiment>;
type Props = { e: Experiment };

function Face({ card }: { card: RecallToken }) {
  return (
    <>
      <span>{card.letter}</span>
      {card.marked && <Star fill="currentColor" aria-hidden />}
    </>
  );
}
export function Opening({ play, next }: { play: boolean; next: () => void }) {
  const [answer, pick] = useState('');
  return (
    <>
      <article>
        <div className="over chapter">
          <span>01</span>First look
        </div>
        <h2 tabIndex={-1}>
          Which letter should you <em>remember?</em>
        </h2>
        <p className="welcome">
          Read the cards from left to right. When you reach the question mark,
          name the last letter you saw with a star.
        </p>
      </article>
      <figure className="scene mb-opening">
        <div className="mb-desk">
          <ol className="mb-pack">
            {original.map((card, i) => (
              <li
                key={i}
                className={
                  card.marked ? 'marked' : card.letter === '?' ? 'question' : ''
                }
                aria-label={card.letter + (card.marked ? ' with a star' : '')}
              >
                <Face card={card} />
              </li>
            ))}
          </ol>
          <svg viewBox="0 0 360 52" fill="none" aria-hidden="true">
            <path
              d="M12 12 Q162 60 346 14 M329 8 L348 14 L335 27"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="2.3"
            />
          </svg>
        </div>
        {!play && (
          <figcaption>
            <i />
            Fig. 01 · The memory game
            <i />
          </figcaption>
        )}
      </figure>
      <div className="under first mb-first">
        <div className="mb-answers">
          {['A', 'B', 'C'].map((a) => (
            <button key={a} aria-pressed={answer === a} onClick={() => pick(a)}>
              {a}
            </button>
          ))}
        </div>
        {answer && (
          <p className="note" aria-live="polite">
            {answer === 'B'
              ? 'Exactly. The B has a star, and the C that follows it doesn’t.'
              : answer === 'A'
                ? 'A was the first starred letter. B came later, so B is the one to keep.'
                : 'C came last, but it has no star. Go back one card and you’ll find B.'}
          </p>
        )}
        <div className="buttons">
          <button className="continue" onClick={next}>
            Try it one card at a time <ArrowRight />
          </button>
        </div>
      </div>
    </>
  );
}

function Presets({ e }: Props) {
  return (
    <div className="mb-presets">
      {['Original', 'Star A only', 'Longer gap'].map((label, i) => (
        <button
          key={label}
          aria-pressed={
            e.example === i &&
            e.tokens.every(
              (t, j) => t.marked === recallExamples[i].tokens[j].marked,
            )
          }
          onClick={() => e.choose(i)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Cards({
  cards,
  selected,
  onPick,
  edit = false,
}: {
  cards: RecallToken[];
  selected?: number;
  onPick: (i: number) => void;
  edit?: boolean;
}) {
  return (
    <div className="mb-row">
      {cards.map((card, i) => (
        <button
          key={i}
          aria-label={
            'Card ' +
            (i + 1) +
            ', ' +
            card.letter +
            (card.marked ? ', starred' : ', no star')
          }
          aria-pressed={edit ? card.marked : selected === i}
          onClick={() => onPick(i)}
        >
          <Face card={card} />
        </button>
      ))}
    </div>
  );
}
function Positions({ e }: Props) {
  return <Cards cards={e.cards} selected={e.position} onPick={e.setPosition} />;
}

function Game({
  e,
  compare,
  active,
}: Props & { compare: boolean; active: boolean }) {
  const [count, read] = useState(0);
  const [playing, play] = useState(false);
  const cards = compare ? e.tokens : original;
  const done = count === cards.length;
  if (playing && (!active || done)) play(false);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => read((n) => n + 1), 1200);
    return () => clearTimeout(timer);
  }, [playing, count]);
  const target = recallState(cards, cards.length, true);
  const current = cards[count - 1];
  return (
    <>
      {compare && <Presets e={e} />}
      <Cards
        cards={cards}
        selected={count - 1}
        onPick={(i) => {
          play(false);
          read(i + 1);
        }}
      />
      <div className="mb-notes">
        {(compare ? [false, true] : [false]).map((selective) => {
          const held = recallState(cards, count, selective);
          return (
            <div key={String(selective)}>
              <b>{selective ? 'Starred only' : 'Every letter'}</b>
              <strong>{held ?? '–'}</strong>
              <span>
                {done
                  ? held === target
                    ? 'Correct'
                    : 'Missed it'
                  : !current
                    ? 'Empty note'
                    : selective && !current.marked
                      ? 'Leave it alone'
                      : 'Write ' + current.letter}
              </span>
            </div>
          );
        })}
      </div>
      <p aria-live="polite">
        {done
          ? target
            ? 'The last starred letter was ' + target + '.'
            : 'There were no stars. The note should be empty.'
          : count
            ? 'Card ' +
              count +
              ' of ' +
              cards.length +
              ' · ' +
              current.letter +
              (current.marked ? ' has a star.' : ' has no star.')
            : 'Ready for the first card?'}
      </p>
      <div className="mb-play">
        <button
          className="action"
          onClick={() => {
            if (done) read(0);
            play(!playing);
          }}
        >
          {playing ? <Pause /> : <Play />}
          {playing ? 'Pause' : done ? 'Replay' : 'Play'}
        </button>
        <button
          disabled={done}
          onClick={() => {
            play(false);
            read(count + 1);
          }}
        >
          Next card
        </button>
        <button
          aria-label="Start over"
          onClick={() => {
            play(false);
            read(0);
          }}
        >
          <RotateCcw />
        </button>
      </div>
    </>
  );
}

function Edit({ e }: Props) {
  const held = recallState(e.tokens, e.tokens.length, true);
  return (
    <>
      <Presets e={e} />
      <Cards cards={e.cards} edit onPick={e.toggle} />
      <div className="mb-vector">
        {recallVector(held).map((v, i) => (
          <div key={i} className={v ? 'lit' : ''}>
            {'ABC'[i]}
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="mb-total" aria-live="polite">
        At the question mark <b>{held ?? 'Empty note'}</b>
      </div>
      <button onClick={() => e.choose(e.example)}>
        <RotateCcw /> Reset stars
      </button>
    </>
  );
}

function Pick({ e, cell = false }: Props & { cell?: boolean }) {
  return (
    <div className="mb-pick">
      <label>
        Channel
        <select
          value={e.channel}
          onChange={(ev) => e.setChannel(+ev.target.value)}
        >
          {[0, 1, 2, 3].map((i) => (
            <option key={i}>{i}</option>
          ))}
        </select>
      </label>
      {cell && (
        <label>
          Cell
          <select
            value={e.coordinate}
            onChange={(ev) => e.setCoordinate(+ev.target.value)}
          >
            <option>0</option>
            <option>1</option>
          </select>
        </label>
      )}
    </div>
  );
}
function Pair({ label, value }: { label: string; value: string }) {
  return (
    <div className="mb-total">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}
function Inputs({ e }: Props) {
  const card = e.cards[e.position];
  return (
    <>
      <Positions e={e} />
      <div className="mb-vector">
        {Object.entries(cardCodes).map(([name, code]) => (
          <div key={name} className={card.letter === name ? 'lit' : ''}>
            {name}
            <strong>{code}</strong>
          </div>
        ))}
      </div>
      <Pair
        label={card.marked ? 'Star present' : 'No star'}
        value={String(e.r.mark)}
      />
      <Pair
        label={'Card ' + (e.position + 1) + ' · [letter code, star]'}
        value={'[' + e.r.value + ', ' + e.r.mark + ']'}
      />
    </>
  );
}
const stages = [
  [
    'Split the input',
    'Each card gives us four numbers for the memory path and four more for the gate.',
  ],
  [
    'Mix neighbors',
    'Each channel mixes this card with the one just before it.',
  ],
  [
    'Set the controls',
    'The mixture helps decide how much to keep, what to write and what to read.',
  ],
  [
    'Update the state',
    'This is where memory changes. All eight cells carry their new values to the next card.',
  ],
  [
    'Read and combine',
    'Read the updated cells, add a shortcut from the input and apply the gate. Combine the channels to get two numbers.',
  ],
  [
    'Gate',
    'This branch changes what leaves the block. The next card gets the same updated state either way.',
  ],
];
function MapView({
  e,
  recap,
  inspect,
}: Props & { recap: boolean; inspect: (step: number) => void }) {
  const [selected, set] = useState(3);
  function node(i: number) {
    return (
      <button
        key={i}
        className={'mb-node-' + i}
        aria-pressed={recap ? undefined : selected === i}
        onClick={() => (recap ? inspect(i === 5 ? 4 : i) : set(i))}
      >
        {stages[i][0]}
        {recap && <ArrowUpRight />}
      </button>
    );
  }
  return (
    <>
      {recap && <Positions e={e} />}
      <div className="mb-map">
        {node(0)}
        <div className="mb-path">
          {[1, 2, 3].map((i) => (
            <div key={i}>
              <ArrowDown />
              {node(i)}
            </div>
          ))}
          <span>State → next card</span>
          <ArrowDown />
        </div>
        <div className="mb-branch">
          <ArrowDown />
          {node(5)}
          <ArrowDown />
        </div>
        {node(4)}
      </div>
      {recap ? (
        <Pair label="Output features" value={e.r.output.map(fmt).join(' · ')} />
      ) : (
        <p className="mb-callout" aria-live="polite">
          {stages[selected][1]}
        </p>
      )}
    </>
  );
}

function Context({ e }: Props) {
  const { r, channel: d, position: i } = e;
  const [a, b] = inputWeights[d];
  return (
    <>
      <Positions e={e} />
      <Pick e={e} />
      <p className="mb-callout">
        For channel {d}, we chose weights of {a} for the letter code and {b} for
        the star.
      </p>
      <Pair
        label="Current"
        value={
          a +
          ' × ' +
          r.value +
          ' + ' +
          b +
          ' × ' +
          r.mark +
          ' = ' +
          r.x[d].toFixed(2)
        }
      />
      <div className="mb-vector">
        {[r.previousX[d], r.x[d]].map((v, j) => (
          <div key={j}>
            {j ? 'Current' : i ? 'Previous' : 'No previous card'}
            <strong>
              {v.toFixed(2)} × {j ? '0.8' : '0.2'}
            </strong>
            {(v * (j ? 0.8 : 0.2)).toFixed(3)}
          </div>
        ))}
      </div>
      <Pair label="Sum" value={fmt(r.conv[d])} />
      <Pair label="After SiLU · u" value={fmt(r.u[d])} />
    </>
  );
}
function Compare({ e }: Props) {
  const { input, position: i, channel: d, coordinate: n } = e;
  const variants = [0, 1].map(
    (mark) =>
      run(
        input.values,
        input.marks.map((m, j) => (j === i ? mark : m)),
      )[i],
  );
  const rows: [string, (r: Experiment['r']) => string][] = [
    ['Before', (r) => fmt(r.before[d][n])],
    ['Input u', (r) => fmt(r.u[d])],
    ['Step size Δ', (r) => fmt(r.delta[d])],
    ['Write weight B', (r) => fmt(r.B[n])],
    ['Fraction kept', (r) => pct(r.retain[d][n])],
    ['Amount kept', (r) => fmt(r.kept[d][n])],
    ['New addition', (r) => fmt(r.written[d][n])],
    ['After', (r) => fmt(r.state[d][n])],
  ];
  return (
    <>
      <Positions e={e} />
      <Pick e={e} cell />
      <table className="mb-compare">
        <thead>
          <tr>
            <th>Card {i + 1}</th>
            <th>No star</th>
            <th>Star</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, show]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {variants.map((r, j) => (
                <td key={j} className={e.r.mark === j ? 'lit' : ''}>
                  {show(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        The shaded column matches your card. Even without a star, this card adds{' '}
        {fmt(variants[0].written[d][n])} to the cell.
      </p>
    </>
  );
}
function Update({ e }: Props) {
  const { r, channel: d, coordinate: n } = e;
  return (
    <>
      <Positions e={e} />
      <div className="mb-grid">
        <span>Channel</span>
        <span>Cell 0</span>
        <span>Cell 1</span>
        {r.state.map((channel, i) => (
          <div className="mb-cells" key={i}>
            <b>{i}</b>
            {channel.map((v, j) => (
              <button
                key={j}
                aria-pressed={i === d && j === n}
                aria-label={'Channel ' + i + ', cell ' + j + ', ' + fmt(v)}
                onClick={() => {
                  e.setChannel(i);
                  e.setCoordinate(j);
                }}
              >
                {fmt(v)}
              </button>
            ))}
          </div>
        ))}
      </div>
      <Pair label="Before" value={fmt(r.before[d][n])} />
      <Pair label={'Keep ' + pct(r.retain[d][n])} value={fmt(r.kept[d][n])} />
      <Pair label="Add · Δ × B × u" value={fmt(r.written[d][n])} />
      <Pair label="After" value={fmt(r.state[d][n])} />
      <details className="mb-why">
        <summary>How much do we keep and write?</summary>
        <p>
          This cell has a fixed decay rate A = {A[d][n]}. The card sets the step
          size Δ. A larger step makes the exponent more negative, leaving a
          smaller fraction of the old value.
        </p>
        <Equation>{String.raw`e^{\Delta A}=e^{${r.delta[d].toFixed(4)}\times(${A[d][n]})}\approx ${r.retain[d][n].toFixed(4)}`}</Equation>
        <p>
          The same step size also scales the new write. Multiply it by the write
          weight B and the processed input u.
        </p>
        <Equation>{String.raw`${r.delta[d].toFixed(3)}\times (${r.B[n].toFixed(3)})\times (${r.u[d].toFixed(3)})\approx ${r.written[d][n].toFixed(4)}`}</Equation>
      </details>
    </>
  );
}
function History({ e }: Props) {
  const { trace, channel: d, coordinate: n, position } = e;
  const parts = survivingWrites(trace, position, d, n);
  const max = Math.max(...trace.map((r) => Math.abs(r.written[d][n])), 1e-9);
  return (
    <>
      <Presets e={e} />
      <Positions e={e} />
      <Pick e={e} cell />
      <div className="mb-history">
        <b>Card</b>
        <b>Written</b>
        <b>Left now</b>
        <span />
        {parts.map((part, i) => (
          <div key={i}>
            <span>
              {i + 1} · {e.cards[i].letter}
            </span>
            <span>{fmt(trace[i].written[d][n])}</span>
            <span>{fmt(part)}</span>
            <i>
              <i style={{ width: pct(Math.abs(part) / max) }} />
            </i>
          </div>
        ))}
      </div>
      <Pair label="Cell total" value={fmt(e.r.state[d][n])} />
      <p>
        Bar length shows the size of each remaining amount. The numbers are
        rounded.
      </p>
    </>
  );
}
function Readout({ e }: Props) {
  const { r, channel: d } = e;
  return (
    <>
      <Positions e={e} />
      <Pick e={e} />
      <div className="mb-vector">
        {r.C.map((v, j) => (
          <div key={j}>
            Cell {j}
            <strong>{fmt(r.state[d][j])}</strong>× {fmt(v)} (weight)
            <strong>{fmt(v * r.state[d][j])}</strong>
          </div>
        ))}
      </div>
      <Pair label={'Readout · channel ' + d} value={fmt(r.read[d])} />
    </>
  );
}
function Gate({ e }: Props) {
  const [enabled, set] = useState(true);
  const { r, channel: d } = e;
  const result = enabled
    ? r.output
    : projectOutput(r.read.map((v, i) => v + r.skip[i]));
  return (
    <>
      <Positions e={e} />
      <Pick e={e} />
      <div className="mb-presets">
        <button aria-pressed={enabled} onClick={() => set(true)}>
          Use gate
        </button>
        <button aria-pressed={!enabled} onClick={() => set(false)}>
          Bypass gate
        </button>
      </div>
      <Pair label="State passed on" value={r.state[d].map(fmt).join(' · ')} />
      <Pair label="Readout" value={fmt(r.read[d])} />
      <Pair label={'Shortcut · ' + D[d] + ' × u'} value={fmt(r.skip[d])} />
      <Pair label="Sum" value={fmt(r.read[d] + r.skip[d])} />
      <Pair
        label={'Multiply by ' + (enabled ? fmt(r.gate[d]) : '1')}
        value={fmt(enabled ? r.gated[d] : r.read[d] + r.skip[d])}
      />
      <Pair
        label="Output from all four channels"
        value={result.map(fmt).join(' · ')}
      />
      {!enabled && (
        <p>
          All four gates are bypassed here. The full calculation always uses the
          gates.
        </p>
      )}
    </>
  );
}
export function Figure({
  id,
  e,
  active,
  inspect,
}: Props & { id: ChapterId; active: boolean; inspect: (i: number) => void }) {
  switch (id) {
    case 'state':
      return <Game e={e} active={active} compare={false} />;
    case 'selection':
      return <Game key={e.example} e={e} active={active} compare />;
    case 'output':
      return <Edit e={e} />;
    case 'sequence':
      return <Inputs e={e} />;
    case 'overview':
    case 'block':
      return <MapView e={e} recap={id === 'block'} inspect={inspect} />;
    case 'local-context':
      return <Context e={e} />;
    case 'controls':
      return <Compare e={e} />;
    case 'update':
      return <Update e={e} />;
    case 'history':
      return <History e={e} />;
    case 'readout':
      return <Readout e={e} />;
    case 'gate':
      return <Gate e={e} />;
    case 'task':
      return null;
  }
}
