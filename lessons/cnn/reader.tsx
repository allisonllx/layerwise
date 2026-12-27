'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import LessonReader from '../../components/lesson-reader';
import { cnnChapterIds, cnnStepIds } from '../../lib/lesson-catalog';
import { pagesFor, predictions, more, playbookTitles } from './chapters';
import { useCnn, Figure, MathNote, type Experiment } from './experiments';
import Calculations from './full-lesson';
import { useTraining } from './filter-labs';
import { Lighthouse } from './lighthouse';

function Opening({ play, next }: { play: boolean; next: () => void }) {
  const [guess, pick] = useState<number | null>(null);
  return (
    <>
      <article>
        <div className="over chapter">
          <span>01</span>First look
        </div>
        <h2 tabIndex={-1}>
          {play ? (
            <>
              Which way gets <em>brighter?</em>
            </>
          ) : (
            <>
              Where does the <em>light change?</em>
            </>
          )}
        </h2>
        <p className="welcome">
          Look at the square where the tower meets the sky. In the enlarged
          view, which way does it get brighter?
        </p>
      </article>
      <figure className="scene">
        <Lighthouse play={play} />
        {!play && (
          <figcaption>
            <i />
            Fig. 01 &nbsp;·&nbsp; Where the tower meets the sky
            <i />
          </figcaption>
        )}
      </figure>
      <div className="under first">
        <div className="matchlist">
          {['From left to right', 'From top to bottom'].map((text, i) => (
            <button
              key={text}
              aria-pressed={guess === i}
              onClick={() => pick(i)}
            >
              <span>{'AB'[i]}</span>
              {text}
              <ArrowRight />
            </button>
          ))}
        </div>
        {guess !== null && (
          <p aria-live="polite" className="note">
            {guess === 0
              ? 'Exactly. Your eye goes from the dark tower on the left to the bright sky on the right.'
              : 'Look across the top row. See how the first three squares are dark and the next three are light?'}
          </p>
        )}
        <div className="buttons">
          <button className="continue" onClick={next}>
            How does a CNN see it? <ArrowRight />
          </button>
        </div>
      </div>
    </>
  );
}

function Inspector({
  step,
  trained,
  e,
  close,
  theme,
}: {
  step: number;
  trained: boolean;
  e: Experiment;
  close: () => void;
  theme: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      className={'calculation-inspector reader-palette cnn-inspector ' + theme}
      aria-label="CNN calculations"
      ref={ref}
      onCancel={close}
    >
      <Calculations
        trained={trained}
        initialStep={step}
        initial={e}
        close={close}
      />
    </dialog>
  );
}
function Lesson({ restart }: { restart: () => void }) {
  const training = useTraining();
  const edges = useCnn(training, false);
  const classifier = useCnn(training, true);
  const task = (chapter: number) =>
    cnnChapterIds[chapter] === 'overview' ||
    chapter >= cnnChapterIds.indexOf('shared-features')
      ? classifier
      : edges;
  const [run, setRun] = useState<'hand' | 'trained' | null>(null);
  return (
    <LessonReader
      nextModel={{
        href: '/transformer',
        label: 'Next · How does a Transformer find clues in words?',
      }}
      continueWith={{
        href: '/training/gradients#backward',
        label: 'See how an error changes a weight',
      }}
      title="Inside a CNN"
      pages={pagesFor(edges)}
      stepIds={cnnChapterIds}
      predictions={predictions}
      more={more}
      playbookTitles={playbookTitles}
      restart={restart}
      opening={(play, next) => <Opening play={play} next={next} />}
      figure={(chapter, active, inspect) => (
        <div className="cnn-lab">
          <Figure
            e={task(chapter)}
            chapter={chapter}
            active={active}
            inspect={(step, trained = false) => {
              setRun(trained ? 'trained' : 'hand');
              inspect(step);
            }}
          />
        </div>
      )}
      note={(chapter) => <MathNote chapter={chapter} e={task(chapter)} />}
      inspectorAt={cnnChapterIds.map((id) =>
        cnnStepIds.includes(id) ? cnnStepIds.indexOf(id) : null,
      )}
      calculations={(step, close, theme) => (
        <Inspector
          trained={run === 'trained'}
          step={step}
          e={run || step >= 4 ? classifier : edges}
          close={() => {
            setRun(null);
            close();
          }}
          theme={theme}
        />
      )}
    />
  );
}

export default function CnnReader() {
  const [session, reset] = useState(0);
  return <Lesson key={session} restart={() => reset((n) => n + 1)} />;
}
