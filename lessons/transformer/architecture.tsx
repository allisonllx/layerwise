import { useState } from 'react';
import { ArrowDown, ArrowUpRight, Plus } from 'lucide-react';

// The same order drives the lesson map and the calculation index.
export const stages = [
  { title: 'Input', summary: 'Give each word a starting point', steps: [0] },
  {
    title: 'Self-attention',
    summary: 'Gather clues from other words',
    steps: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  },
  {
    title: 'Feed-forward network (MLP)',
    summary: 'Work on each word separately',
    steps: [10],
  },
  {
    title: 'Prediction',
    summary: 'Score the possible next words',
    steps: [11],
  },
];
export const stepNames = [
  'Word + position',
  'Normalize',
  'Queries, keys, values',
  'Split into heads',
  'Reorder axes',
  'Score the keys',
  'Mask + softmax',
  'Mix the values',
  'Join + project',
  'Add the input',
  'Expand, activate, compress',
  'Add, normalize + predict',
];

function StageIcon({ stage }: { stage: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 42"
      className="stage-icon"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      {stage === 0 ? (
        [0, 1, 2].map((i) => (
          <g key={i} transform={'translate(' + (i * 20 + 3) + ' 8)'}>
            <rect width="16" height="26" rx="4" fill="var(--paper)" />
            <path d="M5 8h6M5 13h6M5 18h3" />
          </g>
        ))
      ) : stage === 1 ? (
        <>
          {[8, 32, 56].map((x, i) => (
            <g key={x}>
              <path
                d={'M' + x + ' 9 Q' + x + ' 23 32 32'}
                strokeWidth={i === 1 ? 4 : 2}
              />
              <circle cx={x} cy={8} r={5} fill="var(--paper)" />
            </g>
          ))}
          <circle cx={32} cy={33} r="6" fill="currentColor" />
        </>
      ) : stage === 2 ? (
        <>
          {[6, 21, 36].map((y) => (
            <g key={y}>
              {[12, 30].map((v) => (
                <path
                  key={v}
                  d={'M7 ' + v + ' L32 ' + y + ' L57 ' + v}
                  opacity=".7"
                />
              ))}
              <circle cx="32" cy={y} r="4" fill="currentColor" />
            </g>
          ))}
          {[7, 57].flatMap((x) =>
            [12, 30].map((y) => (
              <circle
                key={x + '-' + y}
                cx={x}
                cy={y}
                r="4.5"
                fill="var(--paper)"
              />
            )),
          )}
        </>
      ) : (
        [23, 47, 32].map((w, i) => (
          <rect
            key={w}
            x="6"
            y={5 + i * 12}
            rx="2"
            width={w}
            height="7"
            fill={i === 1 ? 'currentColor' : 'var(--paper)'}
          />
        ))
      )}
    </svg>
  );
}

export default function Architecture({
  recap,
  clue,
  inspect,
}: {
  recap: boolean;
  clue: string;
  inspect: (step: number) => void;
}) {
  const [active, select] = useState(1);
  const descriptions = recap
    ? [
        'The word embedding and the position add up to twelve numbers for “bank”. Swapping the clue leaves those numbers alone.',
        'Each head scores keys, hides later words and mixes values. We combine the three results and add them to the input.',
        'After normalization, the MLP expands twelve numbers to 48, applies the GELU curve and compresses them back to twelve. We add that update too.',
        'We normalize the final row for “bank” and turn it into twelve scores. Softmax gives us a probability for each possible next token.',
      ]
    : [
        'The model starts with numbers for the word “bank” and its place in the sentence. It hasn’t used the clue yet.',
        'This is where “' +
          clue +
          '” can influence “bank”. Attention decides how much information to take from each word it can see.',
        'MLP stands for multilayer perceptron. This little network works on the numbers for “bank” after attention has brought in the clues.',
        'The model uses the updated numbers for “bank” to estimate how likely each next word is.',
      ];
  function node(index: number) {
    const stage = stages[index];
    return (
      <button
        type="button"
        className="stage-node"
        data-stage={index}
        aria-pressed={active === index}
        onClick={() => select(index)}
      >
        <StageIcon stage={index} />
        <span>
          <strong>{stage.title}</strong>
          <small>{stage.summary}</small>
        </span>
      </button>
    );
  }
  return (
    <div className="architecture-map">
      {node(0)}
      <ArrowDown aria-hidden size={17} />
      <div className="block-frame">
        <span className="block-label">One Transformer block</span>
        {[1, 2].map((i) => (
          <div className="block-part" key={i}>
            {node(i)}
            {recap ? (
              <div className="skip-sum">
                <Plus size={16} />
                <small>Add input</small>
              </div>
            ) : (
              i === 1 && <ArrowDown aria-hidden size={17} />
            )}
          </div>
        ))}
      </div>
      <ArrowDown aria-hidden size={17} />
      {node(3)}
      <div className="stage-detail" aria-live="polite">
        <p>{descriptions[active]}</p>
        {recap && (
          <div className="step-links">
            {stages[active].steps.map((step) => (
              <button
                key={step}
                aria-haspopup="dialog"
                onClick={() => inspect(step)}
              >
                {stepNames[step]} <ArrowUpRight size={13} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
