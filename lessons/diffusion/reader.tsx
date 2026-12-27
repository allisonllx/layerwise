'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import LessonReader from '../../components/lesson-reader';
import { diffusionChapterIds } from '../../lib/lesson-catalog';
import { chapters } from './chapters';
import Calculations from './lesson';
import { Figure, Opening, useExperiment, type Experiment } from './experiments';

const ordered = diffusionChapterIds.map((id) => chapters[id]);
const pages = ordered.map(
  (c) =>
    [c.label, c.title, c.lead, c.body, c.prompt, c.panel, c.caption] as const,
);
const predictions = Object.fromEntries(
  ordered.flatMap((c, i) => (c.prediction ? [[i, c.prediction]] : [])),
);
const playTitles = ordered.map((c) => c.play ?? c.label);
const more = ordered.map((c) => c.next ?? '');
const inspection = ordered.map((c) => c.calculation ?? null);

function Inspector({
  initial,
  step,
  close,
  theme,
}: {
  initial: Experiment;
  step: number;
  close: () => void;
  theme: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={'calculation-inspector reader-palette diff-inspector ' + theme}
      onCancel={close}
      aria-label="Diffusion calculations"
    >
      <Calculations initial={initial} initialStep={step} close={close} />
    </dialog>
  );
}

function Lesson({ restart }: { restart: () => void }) {
  const e = useExperiment();
  return (
    <LessonReader
      nextModel={{
        href: '/mamba',
        label: 'Next · What can Mamba carry from one step to the next?',
      }}
      continueWith={{
        href: '/robotics/generation#sampling',
        label: 'See how a robot denoises a route',
      }}
      title="Inside Diffusion"
      stepIds={diffusionChapterIds}
      pages={pages}
      predictions={predictions}
      playbookTitles={playTitles}
      more={more}
      restart={restart}
      opening={(play, next) => <Opening play={play} next={next} />}
      figure={(chapter, active, inspect) => (
        <div className="diff-lab">
          <Figure
            id={diffusionChapterIds[chapter]}
            active={active}
            e={e}
            inspect={inspect}
          />
        </div>
      )}
      note={(i) => {
        const note = ordered[i].note;
        return note ? (
          <details className="math">
            <summary>{note[0]}</summary>
            <div>{note[1]}</div>
          </details>
        ) : null;
      }}
      inspectorAt={inspection}
      calculations={(step, close, theme) => (
        <Inspector initial={e} step={step} close={close} theme={theme} />
      )}
    />
  );
}
export default function DiffusionReader() {
  const [session, reset] = useState(0);
  return <Lesson key={session} restart={() => reset((i) => i + 1)} />;
}
