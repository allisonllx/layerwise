import { fitBank } from './lib/bank';
import { Equation } from '../../components/equation';
import { useState } from 'react';
import { ArrowDown, LockKeyhole } from 'lucide-react';
import { type Model, vocabulary } from './lib/transformer';

const num = (n: number) => n.toFixed(3).replace('-', '−');
const share = (w: number) => (w * 100).toFixed(1) + '%';

type Props = {
  chapter: number;
  words: string[];
  model: Model;
  otherModel: Model;
  example: number;
  choose: (index: number) => void;
  token: number;
  selectToken: (i: number) => void;
  position: number;
  move: (i: number) => void;
};

export function BankProbe({
  rows,
  steps,
  train,
  after,
  setAfter,
  recap = false,
}: {
  rows: Model[];
  steps: number;
  train: (n: number) => void;
  after: boolean;
  setAfter: (v: boolean) => void;
  recap?: boolean;
}) {
  const inputs = rows.map((m) => (after ? m.finalNorm : m.x)[6][0]) as [
    number,
    number,
  ];
  const { money, weight, midpoint, x } = fitBank(inputs, steps);
  const first = rows[0].blockOutput[6];
  const mean = first.reduce((s, v) => s + v, 0) / first.length;
  const divisor = Math.sqrt(
    first.reduce((s, v) => s + (v - mean) ** 2, 0) / first.length + 1e-5,
  );
  if (recap)
    return (
      <div className="bank-recap">
        <b>Frozen next-word prediction · “cat” both times</b>
        <div>
          Meaning classifier · {after ? 'after the block' : 'before attention'}{' '}
          · {steps ? 'step ' + steps : 'untrained'}
        </div>
        <div aria-live="polite">
          Canoe → {share(1 - money[0])} river · Cash → {share(money[1])} money
        </div>
        {(!after || !steps) && (
          <button
            onClick={() => {
              setAfter(true);
              train(1);
            }}
          >
            Try one step after the block
          </button>
        )}
        <small>
          These are the two training examples. We haven’t tested a new sentence.
        </small>
      </div>
    );
  return (
    <div className="bank-probe">
      <fieldset className="bank-options">
        <legend>First coordinate of “bank”</legend>
        <button aria-pressed={!after} onClick={() => setAfter(false)}>
          Before attention
        </button>
        <button aria-pressed={after} onClick={() => setAfter(true)}>
          After the block
        </button>
      </fieldset>
      <p className="note">
        {after ? (
          <>
            For “canoe”, the block’s first number is {num(first[0])}. The final
            normalisation subtracts the mean of all twelve numbers and divides
            by their spread. ({num(first[0])} − {num(mean)}) ÷ {num(divisor)} ≈{' '}
            {inputs[0].toFixed(5)}.
          </>
        ) : (
          <>
            Before attention, “bank” occupies the same position in both
            sentences. Its first number is {inputs[0].toFixed(5)} both times.
          </>
        )}
      </p>
      <div className="bank-table" aria-live="polite">
        <b>Clue → label</b>
        <b>Input</b>
        <b>Zoom</b>
        <b>P(money)</b>
        {['canoe → river', 'cash → money'].map((label, i) => (
          <div key={label}>
            <span>{label}</span>
            <span>{inputs[i].toFixed(5)}</span>
            <span>{num(x[i])}</span>
            <strong>{share(money[i])}</strong>
          </div>
        ))}
      </div>
      <p className="note">
        Zoom uses the unrounded numbers. It subtracts the midpoint and magnifies
        the difference 1,000 times. P(money) is the classifier’s chance of the
        financial meaning. River gets the rest.
      </p>
      <div className="bank-options">
        <button disabled={steps >= 20} onClick={() => train(steps + 1)}>
          Train one step
        </button>
        <button onClick={() => train(0)} disabled={!steps}>
          Reset
        </button>
      </div>
      <div aria-live="polite">
        <b>
          Step {steps} of 20 · weight {weight.toFixed(3)}
        </b>
        <p className="note">
          {!steps
            ? 'The weight starts at zero, so both sentences get even odds.'
            : !after
              ? 'The inputs are identical. The labels pull in opposite directions and the weight stays at zero.'
              : 'The gap is tiny, but it’s consistent. The same weight now pushes the two guesses in opposite directions.'}{' '}
          Switching inputs repeats the same number of steps from zero.
        </p>
      </div>
      <details className="math">
        <summary>How does the weight change the odds?</summary>
        <div>
          Subtract the midpoint ({midpoint.toFixed(6)}) and multiply by 1,000 to
          magnify the gap. The two inputs become {x[0].toFixed(3)} and{' '}
          {x[1].toFixed(3)}. Multiply each by the weight. Softmax compares that
          score for money with zero for river. Each step subtracts the average
          of (probability − label) × magnified input from the weight. River’s
          label is 0 and money’s is 1.
        </div>
      </details>
    </div>
  );
}

function Sentence({
  words,
  index,
  select,
  mask = false,
}: {
  words: string[];
  index: number;
  select: (i: number) => void;
  mask?: boolean;
}) {
  return (
    <fieldset
      className="word-strip"
      aria-label={mask ? 'Read up to a word' : 'Select a token'}
    >
      {words.map((word, i) => (
        <button
          key={i}
          aria-pressed={index === i}
          data-future={(mask && i > index) || undefined}
          onClick={() => select(i)}
        >
          {word}
          <small>{i + 1}</small>
        </button>
      ))}
    </fieldset>
  );
}

function Numbers({ values }: { values: number[] }) {
  return (
    <div className="feature-strip">
      {values.map((n, i) => (
        <span
          key={i}
          style={{
            backgroundColor:
              'color-mix(in srgb, ' +
              (n < 0 ? 'var(--alt)' : 'var(--color)') +
              ' ' +
              Math.min(65, Math.round(Math.abs(n) * 50)) +
              '%, var(--paper))',
          }}
        >
          {n.toFixed(2)}
        </span>
      ))}
    </div>
  );
}

function Sketch({ clue }: { clue: string }) {
  const [weight, set] = useState(70);
  const total = (100 - weight) * 2 + weight * 8;
  return (
    <>
      <svg
        className="mix-sketch"
        viewBox="0 0 360 174"
        aria-label={'The mix for bank is ' + total / 100}
      >
        {[100 - weight, weight].map((w, i) => (
          <g key={i} transform={i ? 'translate(360 0) scale(-1 1)' : undefined}>
            <path
              d="M78 47C78 108 180 76 180 137"
              stroke="var(--edge)"
              fill="none"
              strokeDasharray="3 4"
            />
            <path
              d="M78 47C78 108 180 76 180 137"
              stroke={i ? 'var(--color)' : 'var(--alt)'}
              strokeWidth={w / 5}
              fill="none"
            />
          </g>
        ))}
        {['took', clue, 'bank'].map((word, i) => (
          <g
            key={i}
            transform={
              'translate(' +
              [78, 282, 180][i] +
              ' ' +
              (i === 2 ? 149 : 25) +
              ')'
            }
          >
            <rect
              x="-62"
              y="-22"
              width="124"
              height="44"
              rx="11"
              stroke="var(--ink)"
              strokeWidth="1.4"
              fill={i === 2 ? 'var(--ink)' : 'var(--paper)'}
            />
            <text y="6" fill={i === 2 ? 'var(--paper)' : 'var(--ink)'}>
              {word} · {i === 2 ? (total / 100).toFixed(1) : i ? 8 : 2}
            </text>
            {i !== 2 && (
              <text x={i ? 34 : -34} y="76" fill="var(--ink)">
                {i ? weight : 100 - weight}%
              </text>
            )}
          </g>
        ))}
      </svg>
      <label className="weight-slider">
        <span>Share for “{clue}”</span>
        <b>{weight}%</b>
        <input
          type="range"
          min="0"
          max="100"
          step="5"
          aria-label={'Share for ' + clue}
          value={weight}
          onChange={(e) => set(Number(e.target.value))}
        />
      </label>
      <div className="sum-line" aria-live="polite">
        {100 - weight}% × 2 + {weight}% × 8 = <b>{(total / 100).toFixed(1)}</b>
      </div>
      <p className="note">
        {weight === 100
          ? 'Only “' + clue + '” contributes now.'
          : weight === 0
            ? 'Only “took” contributes now.'
            : weight === 50
              ? 'Equal weights give you the ordinary average of 2 and 8.'
              : 'The mix lands closer to ' +
                (weight > 50 ? '8' : '2') +
                ' because “' +
                (weight > 50 ? clue : 'took') +
                '” gets the bigger share.'}
      </p>
    </>
  );
}

function Match({ model: m, words }: Props) {
  const [source, select] = useState(3);
  return (
    <>
      <Sentence words={words} index={source} select={select} />
      <div className="compare-vectors">
        <div>
          Query from <strong>bank</strong>
          <Numbers values={m.qh[0][6]} />
        </div>
        <div>
          Key from <strong>{words[source]}</strong>
          <Numbers values={m.kh[0][source]} />
        </div>
        <div className="sum-line">
          Match score <b>{num(m.scores[0][6][source])}</b>
        </div>
      </div>
      <div className="payload">
        Value from <strong>{words[source]}</strong>
        <Numbers values={m.vh[0][source]} />
      </div>
      <p className="note">
        Only the query and key go into this score. The value waits until we know
        how much of it to take.
      </p>
    </>
  );
}

function Mask({ words, model: m, position, move }: Props) {
  return (
    <>
      <Sentence words={words} index={position} select={move} mask />
      <div className="attention-table mask-table" aria-live="polite">
        <div>
          <span>Source</span>
          <span>Score</span>
          <span>Weight for “{words[position]}”</span>
        </div>
        {words.map((word, i) => {
          const w = m.attention[0][position][i],
            hidden = i > position;
          return (
            <div key={i} data-blocked={hidden || undefined}>
              <strong>{word}</strong>
              <span>
                {hidden ? (
                  <LockKeyhole size={14} aria-label="Masked" />
                ) : (
                  num(m.scores[0][position][i])
                )}
              </span>
              <span className="rail">
                <i style={{ width: share(w) }} />
              </span>
              <b>{hidden ? '0%' : share(w)}</b>
            </div>
          );
        })}
      </div>
      <p className="note">
        {position === 6
          ? 'At “bank”, all seven words are visible.'
          : position === 0
            ? '“We” can only use itself.'
            : '“' +
              words[position] +
              '” can use the first ' +
              (position + 1) +
              ' words, including itself.'}
      </p>
    </>
  );
}

function Mix({ model: m, words }: Props) {
  const [head, setHead] = useState(0),
    [feature, setFeature] = useState(0);
  return (
    <>
      <div className="segments">
        {[0, 1, 2].map((h) => (
          <button key={h} aria-pressed={h === head} onClick={() => setHead(h)}>
            Head {h + 1}
          </button>
        ))}
      </div>
      <label className="row">
        Mix for “bank”
        <select
          aria-label="Value feature"
          value={feature}
          onChange={(e) => setFeature(+e.target.value)}
        >
          {[0, 1, 2, 3].map((i) => (
            <option key={i} value={i}>
              Number {i + 1} of 4
            </option>
          ))}
        </select>
      </label>
      <div className="attention-table mix-table" aria-live="polite">
        <div>
          <span>Source</span>
          <span>Weight</span>
          <span>× Value</span>
          <span>Piece</span>
        </div>
        {words.map((word, i) => {
          const w = m.attention[head][6][i],
            v = m.vh[head][i][feature];
          return (
            <div key={i}>
              <strong>{word}</strong>
              <span>{share(w)}</span>
              <span>{num(v)}</span>
              <b>{num(w * v)}</b>
            </div>
          );
        })}
      </div>
      <div className="row sum-line">
        <strong>Sum of all seven pieces</strong>
        <b>{num(m.context[head][6][feature])}</b>
      </div>
    </>
  );
}

export function Figure(props: Props) {
  const {
    chapter,
    words,
    model: m,
    token,
    selectToken,
    example,
    choose,
  } = props;
  const [feature, setFeature] = useState(0);
  const swap = (
    <fieldset className="segments" aria-label="Change the clue">
      {['canoe', 'cash'].map((word, i) => (
        <button key={i} aria-pressed={example === i} onClick={() => choose(i)}>
          {word}
        </button>
      ))}
    </fieldset>
  );
  switch (chapter) {
    case 2:
      return (
        <>
          {swap}
          <Sentence words={words} index={token} select={selectToken} />
          <div className="feature-sum">
            {[
              'Word · “' + words[token] + '”',
              '+ Position ' + (token + 1),
              '= Starting numbers',
            ].map((label, i) => (
              <div key={label}>
                {label}
                <Numbers
                  values={[m.embedding, m.position, m.x][i][token].slice(0, 4)}
                />
              </div>
            ))}
          </div>
          <p className="note">
            You’re seeing four of the twelve numbers.{' '}
            {token === 2 || token === 5
              ? 'Both copies of “the” have the same embedding. Position tells them apart.'
              : 'Try swapping the clue while you follow “bank”.'}
          </p>
        </>
      );
    case 3:
      return <Sketch clue={words[3]} />;
    case 4:
      return <Match {...props} />;
    case 5:
      return <Mask {...props} />;
    case 6:
      return <Mix {...props} />;
    case 7:
      return (
        <>
          {swap}
          <label className="row">
            Following “bank”
            <select
              aria-label="Output feature"
              value={feature}
              onChange={(e) => setFeature(+e.target.value)}
            >
              {m.x[6].map((_, i) => (
                <option key={i} value={i}>
                  Number {i + 1} of 12
                </option>
              ))}
            </select>
          </label>
          <div className="residual-path" aria-live="polite">
            {[
              'Starting number',
              '+ Attention update',
              'After attention',
              '+ Network update',
              'Block output',
            ].map((label, i) => (
              <div key={label}>
                {i === 2 || i === 4 ? <ArrowDown size={16} /> : null}
                <div className="row">
                  <span>{label}</span>
                  <b>
                    {num(
                      [m.x, m.projected, m.residual, m.down, m.blockOutput][
                        i
                      ][6][feature],
                    )}
                  </b>
                </div>
              </div>
            ))}
          </div>
          <p className="note">
            The clue reaches “bank” through the attention update. Even a small
            change can carry through to the output.
          </p>
        </>
      );
    default: {
      const ranked = m.probabilities[6]
        .map((p, i) => ({
          p,
          word: vocabulary[i],
          other: props.otherModel.probabilities[6][i],
        }))
        .sort((a, b) => b.p - a.p)
        .slice(0, 5);
      return (
        <>
          {swap}
          <div className="sum-line">
            {words.join(' ')} <b>___</b>
          </div>
          <div className="bars next-token" aria-live="polite">
            {ranked.map(({ p, word }, i) => (
              <div key={word} className={i === 0 ? 'target' : ''}>
                <div className="row">
                  <span>{word}</span>
                  <b>{(p * 100).toFixed(3)}%</b>
                </div>
                <div className="rail">
                  <i style={{ width: (p * 100).toFixed(3) + '%' }} />
                </div>
              </div>
            ))}
          </div>
          <p className="note">
            Why “{ranked[0].word}”? It’s an odd guess from an untrained model.
            It gets <strong>{(ranked[0].p * 100).toFixed(3)}%</strong> with “
            {words[3]}” and{' '}
            <strong>{(ranked[0].other * 100).toFixed(3)}%</strong> with “
            {example === 0 ? 'cash' : 'canoe'}”. The clue nudges the odds, even
            though the winner stays the same.
          </p>
        </>
      );
    }
  }
}

const notes = [
  null,
  null,
  [
    'Why add the position?',
    'Without a position signal, both copies of “the” would start with identical lists. Here we add a repeating pattern of sines and cosines, one number at a time.',
  ],
  [
    'What’s a weighted average?',
    'Multiply each number by its share, then add the results. With 25% of 2 and 75% of 8, you get 0.5 + 6 = 6.5.',
  ],
  [
    'How do we get the score?',
    'First the model puts the twelve starting numbers on a common scale. Three sets of weights turn them into queries, keys and values. We’re looking at the first group of four numbers in each list. Multiply matching query and key entries and add the products. Divide by √4, or 2, to get the score.',
  ],
  [
    'How does softmax work?',
    'Raise e (about 2.718) to each visible score. Divide each result by the sum of those results. This gives every visible token a positive share, even if its score was negative.',
  ],
  [
    'Why do the totals look slightly off?',
    'We round the numbers on screen. The model uses the full numbers to multiply each weight by its value and add the products.',
  ],
  [
    'What does the second network do?',
    'The feed-forward network works on one word at a time. It takes twelve numbers, expands them to 48, applies a curve called GELU to each one, then combines them back into twelve.',
  ],
  [
    'How would it keep writing?',
    'A text generator can pick the most likely token or sample one according to these probabilities. It adds that token to the sentence and repeats the process. Our small model stops after one prediction.',
  ],
];
export function MathNote({
  chapter,
  model,
  position,
}: Pick<Props, 'chapter' | 'model' | 'position'>) {
  const note = notes[chapter];
  return (
    note && (
      <details className="math">
        <summary>{note[0]}</summary>
        <div>
          {note[1]}
          {chapter === 5 && (
            <>
              {' '}
              For “We”, divide its exponential by the sum for the {position +
                1}{' '}
              visible {position === 0 ? 'word' : 'words'}.
              <Equation>{String.raw`\frac{e^{${model.scores[0][position][0].toFixed(3)}}}{${model.scores[0][
                position
              ]
                .slice(0, position + 1)
                .reduce((sum, score) => sum + Math.exp(score), 0)
                .toFixed(
                  3,
                )}}\approx ${(100 * model.attention[0][position][0]).toFixed(1)}\%`}</Equation>
              {position === 0
                ? 'With one word, the top and bottom are identical.'
                : 'Selecting another word changes the query too. Watch both the score and the sum.'}
            </>
          )}
        </div>
      </details>
    )
  );
}
