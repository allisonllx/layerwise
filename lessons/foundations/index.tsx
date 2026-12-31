'use client';
import {
  createContext,
  useContext,
  useId,
  useState,
  type ReactNode,
} from 'react';
import { ArrowRight } from 'lucide-react';
import LessonReader from '../../components/lesson-reader';
import type { Question } from '../../components/prediction';
import { foundationSteps, lessons } from '../../lib/lesson-catalog';

export type Story = {
  label: string;
  title: ReactNode;
  playTitle?: string;
  prompt: ReactNode;
  art: (choice: number | null, play: boolean) => ReactNode;
  caption: string;
  choices: readonly string[];
  feedback: readonly ReactNode[];
  next: string;
};
export type Chapter = {
  id: string;
  label: string;
  title: ReactNode;
  playTitle?: string;
  lead: string;
  body: string;
  tryThis: string;
  panel: string;
  caption: string;
  figure: ReactNode;
  next?: string;
  predict?: Question;
  note?: { title: string; body: ReactNode };
};

const Restart = createContext<() => void>(() => {});
// A lesson owns its experiments. Remount the whole lesson on Start over,
// including the opening guess, optional predictions and any open details.
export function Session({ children }: { children: ReactNode }) {
  const [attempt, reset] = useState(0);
  return (
    <Restart.Provider key={attempt} value={() => reset((n) => n + 1)}>
      <div className="foundations">{children}</div>
    </Restart.Provider>
  );
}
const routes = {
  'neural-network': [
    'How does a CNN read a whole image?',
    '/training/gradients#backward',
    'Follow a gradient through the network',
  ],
  rnn: [
    'How does a Transformer look back at words?',
    '/mamba#state',
    'Compare the memory in Mamba',
  ],
  vit: [
    'How does CLIP match images with captions?',
    '/cnn#convolution',
    'Compare a sliding filter in a CNN',
  ],
  autoencoder: [
    'How does Diffusion draw a new image?',
    '/retrieval/vectors#pooling',
    'Compare ways to compress a sentence',
  ],
};
export function Foundation({
  slug,
  story,
  chapters,
  sources,
}: {
  slug: keyof typeof foundationSteps;
  story: Story;
  chapters: readonly Chapter[];
  sources: readonly (readonly [string, string])[];
}) {
  const restart = useContext(Restart);
  const [choice, pick] = useState<number | null>(null);
  const ids = foundationSteps[slug];
  const index = lessons.findIndex((l) => l.id === slug);
  const [onward, href, label] = routes[slug];
  const predictions: Partial<Record<number, Question>> = {};
  chapters.forEach((c, i) => {
    if (c.predict) predictions[i + 1] = c.predict;
  });
  if (
    ids.length !== chapters.length + 1 ||
    chapters.some((c, i) => c.id !== ids[i + 1])
  )
    throw Error('Chapter links out of sync for ' + slug);
  return (
    <LessonReader
      title={lessons[index].title}
      stepIds={ids}
      pages={[
        [story.label],
        ...chapters.map(
          (c) =>
            [
              c.label,
              c.title,
              c.lead,
              c.body,
              c.tryThis,
              c.panel,
              c.caption,
            ] as const,
        ),
      ]}
      playbookTitles={['', ...chapters.map((c) => c.playTitle ?? c.title)]}
      more={[
        '',
        ...chapters.map((c, i) => c.next ?? chapters[i + 1]?.label ?? ''),
      ]}
      predictions={predictions}
      nextModel={{ href: lessons[index + 1].href, label: 'Next · ' + onward }}
      continueWith={{ href, label }}
      opening={(play, next) => (
        <>
          <article>
            <div className="over chapter">
              <span>01</span>
              {story.label}
            </div>
            <h2 tabIndex={-1}>
              {play ? (story.playTitle ?? story.title) : story.title}
            </h2>
            <p className="welcome">{story.prompt}</p>
          </article>
          <figure className="scene">
            {story.art(choice, play)}
            {!play && (
              <figcaption>
                <i />
                Fig. 01 &nbsp;·&nbsp; {story.caption}
                <i />
              </figcaption>
            )}
          </figure>
          <div className="under first">
            <div className="matchlist">
              {story.choices.map((option, i) => (
                <button
                  key={option}
                  aria-pressed={choice === i}
                  onClick={() => pick(i)}
                >
                  <span>{String.fromCharCode(65 + i)}</span>
                  {option}
                  <ArrowRight />
                </button>
              ))}
            </div>
            <div aria-live="polite">
              {choice !== null && (
                <p className="note">{story.feedback[choice]}</p>
              )}
            </div>
            <div className="buttons">
              <button className="continue" onClick={next}>
                {story.next}
                <ArrowRight />
              </button>
            </div>
          </div>
        </>
      )}
      figure={(i) => chapters[i - 1].figure}
      note={(i) => {
        const { note } = chapters[i - 1];
        return (
          <>
            {note && (
              <details className="math">
                <summary>{note.title}</summary>
                <div>{note.body}</div>
              </details>
            )}
            {i === chapters.length && (
              <details className="math">
                <summary>Sources and further reading</summary>
                <div className="fd-sources">
                  {sources.map(([name, url]) => (
                    <a key={url} href={url}>
                      {name}
                    </a>
                  ))}
                </div>
              </details>
            )}
          </>
        );
      }}
      inspectorAt={[]}
      calculations={() => null}
      restart={restart}
    />
  );
}

export function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="fd-choices">
      <legend>{label}</legend>
      <div className="fd-row">
        {options.map((o) => (
          <button
            type="button"
            key={o}
            aria-pressed={value === o}
            onClick={() => onChange(o)}
          >
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function Dial({
  label,
  min,
  max,
  step,
  value,
  onChange,
  format = String,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (n: number) => void;
  format?: (n: number) => string;
}) {
  const id = useId();
  const steps = (max - min) / step;
  const ticks = steps <= 10 && Math.abs(steps - Math.round(steps)) < 1e-6;
  return (
    <div className="fd-dial">
      <div>
        <label htmlFor={id}>{label}</label>
        <b>{format(value)}</b>
      </div>
      <div className="fd-rail">
        <span aria-hidden="true">{format(min)}</span>
        <input
          type="range"
          id={id}
          min={min}
          max={max}
          step={step}
          value={value}
          aria-valuetext={format(value)}
          list={ticks ? id + '-ticks' : undefined}
          onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
        />
        <span aria-hidden="true">{format(max)}</span>
      </div>
      {ticks && (
        <datalist id={id + '-ticks'}>
          {Array.from({ length: Math.round(steps) + 1 }, (_, i) => (
            <option key={i} value={Number((min + i * step).toPrecision(10))}>
              {format(Number((min + i * step).toPrecision(10)))}
            </option>
          ))}
        </datalist>
      )}
    </div>
  );
}
