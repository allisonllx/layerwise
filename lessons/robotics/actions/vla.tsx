/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import { Choice, Playback, Range } from '../../systems/controls';
import type { SystemLesson } from '../../systems/types';
import type { Question } from '../../../components/prediction';
import { Book } from '../ui';
import {
  commands,
  decode,
  ground,
  transfer as scaleMoves,
  type Sign,
  type Scene,
  type Style,
} from './model';

function signed(mm: number) {
  const rounded = Number(mm.toFixed(2));
  return (rounded > 0 ? '+' : '') + rounded;
}

const x = (mm: number) => 168 + 0.75 * mm;
function Grounding() {
  const [sign, setSign] = useState<Sign>('Ring');
  const [scene, setScene] = useState<Scene>('Original');
  const { slots, target, query } = ground(sign, scene);
  const result =
    target === undefined
      ? 'No match. Hold the book.'
      : 'Align at x = ' + signed(target) + ' mm.';
  return (
    <div className="sys-stack">
      <Choice
        label="Shelve by the…"
        options={['Star', 'Ring'] as const}
        value={sign}
        onChange={setSign}
      />
      <Choice
        label="Shelf signs"
        options={['Original', 'Swapped', 'Covered'] as const}
        value={scene}
        onChange={setScene}
      />
      <svg
        className="action-plot"
        viewBox="0 0 336 182"
        // eslint-disable-next-line jsx-a11y/prefer-tag-over-role -- Inline SVG changes with the controls.
        role="img"
        aria-label={
          slots
            .map(
              (s) =>
                s.name +
                ' at ' +
                signed(s.x) +
                ' millimetres scores ' +
                s.score,
            )
            .join('. ') +
          '. ' +
          result
        }
      >
        <rect
          x="6"
          y="6"
          width="324"
          height="98"
          fill="var(--soft)"
          stroke="var(--ink)"
          rx="4"
        />
        <path d="M168 6V104" stroke="var(--ink)" />
        {slots.map((s) => (
          <g
            key={s.x}
            transform={'translate(' + x(s.x) + ' 0)'}
            textAnchor="middle"
          >
            <rect
              x="-56"
              y="16"
              width="112"
              height="76"
              rx="6"
              fill={s.score ? 'var(--mint)' : 'var(--paper)'}
              stroke={s.score ? 'var(--teal)' : 'var(--line)'}
              strokeWidth={s.score ? 2 : 1}
            />
            {s.name === 'Star' ? (
              <path
                d="M0 22L5 33L17 35L8 43L10 55L0 49L-10 55L-8 43L-17 35L-5 33Z"
                fill="var(--sand)"
                stroke="var(--ink)"
                strokeWidth="1.5"
              />
            ) : s.name === 'Ring' ? (
              <circle
                cx="0"
                cy="40"
                r="13"
                stroke="var(--ink)"
                strokeWidth="5"
                fill="none"
              />
            ) : (
              <rect
                x="-36"
                y="25"
                width="72"
                height="30"
                fill="var(--line)"
                stroke="var(--muted)"
                strokeDasharray="3 3"
              />
            )}
            <text y="76">
              [{s.key.join(', ')}] · score {s.score}
            </text>
            <text y="123">{signed(s.x)} mm</text>
          </g>
        ))}
        {target !== undefined && (
          <g stroke="var(--accent)" fill="none" strokeWidth="2.5">
            <path d={'M168 153H' + x(target)} strokeDasharray="4 3" />
            <path d={'M' + x(target) + ' 166V137m-6 6l6-6 6 6'} />
          </g>
        )}
        <Book x={168} y={153} size={28} />
      </svg>
      <div className="sys-result">
        Read each pair as [star, ring]. Multiply matching entries by those of
        the {sign.toLowerCase()} query [{query.join(', ')}] and add.
        {slots.map((slot, i) => (
          <div key={slot.x}>
            {i ? 'Right' : 'Left'} · {query[0]} × {slot.key[0]} + {query[1]} ×{' '}
            {slot.key[1]} = {slot.score}
          </div>
        ))}
        <br />
        <strong>{result}</strong>{' '}
        {target === undefined
          ? 'Get a clearer view before choosing a bay.'
          : 'The book starts at x = 0.'}
      </div>
    </div>
  );
}

// Preview motion on the single lateral axis. Keep its scale across both heads.
function Rail({ positions, goal }: { positions: number[]; goal: number }) {
  const start = positions[0];
  const end = positions[positions.length - 1];
  return (
    <svg
      className="action-plot"
      // eslint-disable-next-line jsx-a11y/prefer-tag-over-role -- Inline SVG changes with the controls.
      role="img"
      viewBox="0 0 336 104"
      aria-label={
        'Lateral preview in millimetres, ' +
        positions.map(signed).join(' then ') +
        '. Target ' +
        signed(goal)
      }
    >
      <rect
        x="5"
        y="37"
        width="326"
        height="28"
        fill="var(--soft)"
        stroke="var(--line)"
        rx="6"
      />
      <g textAnchor="middle">
        <path
          d={'M' + x(goal) + ' 25V76'}
          stroke="var(--teal)"
          strokeDasharray="3 2"
          strokeWidth="2"
        />
        <text x={x(goal)} y="17" fill="var(--teal)">
          Goal {signed(goal)}
        </text>
        <path
          d={'M' + x(start) + ' 51V76'}
          stroke="var(--ink)"
          strokeWidth="1.5"
        />
        <text x={x(start)} y="93">
          Start {signed(start)}
        </text>
      </g>
      <path
        d={'M' + x(start) + ' 51H' + x(end)}
        stroke="var(--accent)"
        strokeWidth="3"
      />
      {positions.slice(0, -1).map((v, i) => (
        <circle
          key={i}
          cx={x(v)}
          cy="51"
          r="3.4"
          fill="var(--paper)"
          strokeWidth="1.5"
          stroke="var(--accent)"
        />
      ))}
      <Book x={x(end)} y={51} size={24} />
    </svg>
  );
}

function Tokens() {
  const [levels, setLevels] = useState('5');
  const [start, setStart] = useState(0);
  const [frame, seek] = useState(1);
  const goal = 120;
  const { tokens, spacing } = decode(goal, start, Number(levels));
  const prefix = tokens.slice(0, frame);
  const current = prefix[frame - 1];
  const cursor = current?.x ?? start;
  return (
    <div className="sys-stack">
      <Choice
        label="Available tokens"
        options={['3', '5', '11', '21']}
        value={levels}
        onChange={setLevels}
      />
      <Range
        label="Starting x"
        min={-80}
        max={80}
        step={5}
        unit=" mm"
        value={start}
        onChange={setStart}
      />
      <Rail goal={goal} positions={[start, ...prefix.map((t) => t.x)]} />
      <div className="action-cells">
        {tokens.map((t, i) => (
          <div key={i} data-latest={i + 1 === frame}>
            <span>{i < frame ? 'T' + t.token : 'Move ' + (i + 1)}</span>
            <b>{i < frame ? signed(t.delta) : '…'}</b>
          </div>
        ))}
      </div>
      <Playback frame={frame} max={commands} onChange={seek} delay={1150} />
      <div className="sys-result">
        {current ? (
          <>
            Move {frame} · {signed(goal - current.x + current.delta)} mm
            remaining ÷ {commands - frame + 1} ≈ {signed(current.requested)} mm
            requested → T{current.token} · {signed(current.delta)} mm
          </>
        ) : (
          'No tokens yet. Decode the first move.'
        )}
        <br />
        <strong>x = {signed(cursor)} mm</strong> ·{' '}
        {frame === commands ? 'final error' : 'distance left'}{' '}
        {Math.abs(goal - cursor)} mm
      </div>
      <p className="sys-caption">
        {Number(levels)} tokens span −50 to +50 mm. That gives{' '}
        {Number(levels) - 1} gaps of 100 ÷ {Number(levels) - 1} = {spacing} mm
        each. T0 means −50 mm and T{(Number(levels) - 1) / 2} means stay still.
      </p>
    </div>
  );
}

function Experts() {
  const [style, setStyle] = useState<Style>('Steady');
  const [limit, setLimit] = useState(40);
  const [context, setContext] = useState('Source only');
  const { sequence, end, assumed } = scaleMoves(
    style,
    limit,
    context === 'New limit',
  );
  const clips = sequence.filter((t) => t.clipped).length;
  return (
    <div className="sys-stack">
      <Choice
        label="Prompt for the last four moves"
        options={['Steady', 'Slow finish'] as const}
        value={style}
        onChange={setStyle}
      />
      <Choice
        label="Scale given to the expert · source is 50 mm"
        options={['Source only', 'New limit']}
        value={context}
        onChange={setContext}
      />
      <Range
        label="New robot’s limit"
        min={20}
        max={80}
        step={5}
        value={limit}
        unit=" mm"
        onChange={setLimit}
      />
      <Rail goal={120} positions={[0, ...sequence.map((t) => t.x)]} />
      <div className="action-cells">
        {sequence.map((t, i) => (
          <div key={i} data-latest={t.clipped}>
            <span>{t.command.toFixed(3)}</span>
            <b>{signed(t.delta)}</b>
            {t.clipped && <span>Capped</span>}
          </div>
        ))}
      </div>
      <p className="sys-caption">
        Each cell gives the normalised command above the actual move in mm.
        Divide the desired move by {assumed}, cap at 1 and multiply by {limit}.
        For the first move, {style === 'Steady' ? 30 : 40} mm becomes{' '}
        {Number(sequence[0].command.toFixed(3))} and the book travels{' '}
        {signed(sequence[0].delta)} mm.
      </p>
      <div className="sys-result">
        <strong>x = {signed(end)} mm</strong> · final error{' '}
        {Number(Math.abs(end - 120).toFixed(2))} mm
        <br />
        {clips
          ? 'At least one move exceeds the assumed limit. Excess travel is lost.'
          : Math.abs(end - 120) < 1e-8
            ? limit === 50
              ? 'Aligned. Both robots use the same scale.'
              : 'Aligned. The expert used the receiving robot’s scale.'
            : 'The receiving robot scales the commands differently.'}
      </div>
    </div>
  );
}

export const transfer: Question = [
  'A third robot moves 60 mm for a command of 1. What command would move the book 15 mm to the right?',
  ['0.25', '0.40', '0.60'],
  0,
  'Divide the desired distance by the distance for a full command. A quarter of 60 mm is 15 mm. The same command on the original 50 mm scale would move only 12.5 mm.',
];

const vla: SystemLesson = {
  chapters: [
    {
      id: 'grounding',
      label: 'Grounding',
      title: (
        <>
          Which bay does <em>“the ring”</em> mean?
        </>
      ),
      intro: (
        <>
          The robot has reached the shelf. To follow “shelve by the ring”, it
          must connect a word to a visible place. This is grounding. A
          vision-language-action model (VLA) turns images and instructions into
          actions. Here we expose an intermediate decision so we can test it
          separately.
        </>
      ),
      tryThis:
        'Swap the signs while keeping the instruction fixed. Then cover both signs. Should a motor command still follow?',
      Lab: Grounding,
      caption:
        'A hand-coded feature matcher, with coordinates in millimetres along the shelf. The arrow shows the chosen bay. The robot still has to move the book.',
      takeaway:
        'The ring can move from right to left while the words stay the same. With both signs hidden, neither bay scores a match, so our rule holds the book. Once a bay is visible, how can we turn its position into a move?',
      explain: 'From two features to a VLA',
      deeper: (
        <>
          <p>
            The feature order is [star, ring]. Multiply corresponding entries in
            the instruction and sign vectors and sum them. A score of one gives
            a match. Covered signs have zero vectors and trigger our
            hand-written hold rule. A learned model could be confidently wrong.
          </p>
          <p>
            In <a href="/clip#similarity">CLIP</a>, learned image and text
            vectors support a similarity calculation. The original OpenVLA
            instead fuses SigLIP and DINOv2 patch features, projects them into
            the language model’s space and lets a Transformer use the image and
            instruction together to predict actions. It need not explicitly
            choose a bay.
          </p>
          <p>
            A system can also split planning from execution. Google DeepMind’s
            Gemini Robotics ER 2 can hand a subtask to a lower-level VLA.
            Checking that the book actually reached the bay requires fresh
            observations.
          </p>
        </>
      ),
    },
    {
      id: 'tokens',
      label: 'Action tokens',
      title: (
        <>
          Can a token mean <em>move right?</em>
        </>
      ),
      intro:
        'Put the ring back at +120 mm. The book has four moves to get there. RT-2 and the original OpenVLA use action tokens, symbols for actions. Here each token means one distance. The decoder chooses the next token using the moves it already chose. This is autoregressive generation.',
      tryThis:
        'Play all four tokens from zero. Why is the last move larger? At the last frame choose eleven tokens, then start at +5 mm. Can a smaller spacing still miss?',
      Lab: Tokens,
      caption:
        'Rule-based decoder. At each step divide the remaining displacement by the moves left. Round to the nearest token, breaking ties away from zero. The book previews a prefix before execution.',
      takeaway:
        'With five tokens, three +25 mm moves leave 45 mm. The nearest token is +50 mm, so the book overshoots by 5 mm. More tokens shrink the gaps. Could we ask for exact distances and get all four at once?',
      explain: 'What does a real token decoder learn?',
      deeper: (
        <>
          <p>
            With five tokens, +120 ÷ 4 = +30 mm becomes T3, or +25 mm. The next
            request uses 95 ÷ 3. After three +25 mm moves the final request is
            +45 mm, which becomes +50 mm. No new camera image arrived between
            those choices.
          </p>
          <p>
            RT-2 expresses robot actions as tokens and co-trains on robot and
            web vision-language tasks. Original OpenVLA maps binned action
            components to vocabulary entries. A{' '}
            <a href="/transformer#prediction">next-token distribution</a>{' '}
            learned from demonstrations replaces our rounding rule.
          </p>
          <p>
            Our four tokens encode successive moves on one axis. A real action
            can need several tokens just to describe one instant, including
            translation, rotation and gripper state. Components, quantisation
            ranges and conventions must agree at training and execution.
          </p>
        </>
      ),
    },
    {
      id: 'experts',
      label: 'Action experts',
      title: (
        <>
          Does the same command travel <em>as far?</em>
        </>
      ),
      intro:
        'An action expert is the part of a model such as π0 that can propose a whole sequence of continuous commands. A command of 1 means the full distance a robot can move in one step. On the original robot that’s 50 mm. What if we send its four commands to a robot with a 40 mm limit?',
      tryThis:
        'Give the expert the new limit. Then lower it to 30 mm. Compare Steady with Slow finish. Can both reach the same bay?',
      Lab: Experts,
      caption:
        'These two example plans are fixed. Steady asks for 30 mm four times. Slow finish asks for 40, 40, 25 and 15 mm. A capped move loses the excess. The calculation uses unrounded values.',
      takeaway:
        'At a 30 mm limit, four steady moves reach 120 mm. Slow finish loses 10 mm on each of its first two moves. Knowing the limit helps us predict the shortfall. Can the robot learn what a command will do from experience?',
      explain: 'What does a continuous action expert add?',
      deeper: (
        <>
          <p>
            In π0 a smaller set of weights handles robot state and action
            inputs. Attention connects it to the vision-language backbone. The
            expert refines a noisy action chunk using{' '}
            <a href="/robotics/generation#sampling">flow matching</a>. Each
            update covers the whole chunk. Several updates can still miss a
            control deadline.
          </p>
          <p>
            Here each prompt has just one clean target A after scaling and
            capping. The ideal straight path is (1 − u)ε + uA. At u = 1 the
            noise disappears. We evaluate this endpoint directly to isolate
            transfer. Real demonstrations can have multiple valid styles for the
            same prompt.
          </p>
          <p>
            Continuous output need not use flow. OpenVLA-OFT uses parallel chunk
            prediction with an absolute-error training objective. Speed depends
            on the backbone, chunk size, refinement passes and hardware.
          </p>
          <p>
            π0.5 trains with high-level subtask predictions alongside low-level
            actions. π0.7 adds context such as strategy and visual subgoals. A
            goal image can specify an arrangement more precisely than words. It
            still leaves open which actions can produce that image.
          </p>
        </>
      ),
    },
  ],
  practice: (
    <p>
      Open X-Embodiment combines data across robots and studies transfer with
      RT-X models. Shared data can teach common tasks. The receiving robot still
      needs compatible observations, coordinate frames, action units and limits.
      Our one-axis scale correction assumes perfect tracking and does not test
      transfer between real robots.
    </p>
  ),
  sources: [
    ['Brohan et al. · RT-2', 'https://robotics-transformer2.github.io/'],
    ['Kim et al. · OpenVLA', 'https://openvla.github.io/'],
    [
      'OpenVLA · Action tokeniser implementation',
      'https://github.com/openvla/openvla/blob/main/prismatic/vla/action_tokenizer.py',
    ],
    [
      'Open X-Embodiment Collaboration · Datasets and RT-X',
      'https://arxiv.org/abs/2310.08864',
    ],
    ['Black et al. · π0', 'https://arxiv.org/abs/2410.24164'],
    ['Kim et al. · OpenVLA-OFT', 'https://arxiv.org/abs/2502.19645'],
    ['Physical Intelligence · π0.5', 'https://arxiv.org/abs/2504.16054'],
    ['Physical Intelligence · π0.7', 'https://arxiv.org/abs/2604.15483'],
    [
      'Google DeepMind · Gemini Robotics ER 2',
      'https://deepmind.google/models/gemini-robotics/embodied-reasoning/',
    ],
  ],
};
export default vla;
