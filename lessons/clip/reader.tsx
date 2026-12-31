'use client';
import { useState, useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';
import LessonReader from '../../components/lesson-reader';
import { clipStepIds } from '../../lib/lesson-catalog';
import { pages, playbookTitles, predictions, more } from './chapters';
import { Figure, MathNote, Opening, useExperiment } from './experiments';
import Calculations from './lesson';
function Inspector({
  index,
  experiment,
  close,
}: {
  index: number;
  experiment: ReturnType<typeof useExperiment>;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="clip-inspector"
      aria-labelledby="calculation-title"
      onCancel={close}
    >
      <div className="inspector-heading">
        <strong>Calculation walkthrough</strong>
        <button onClick={close} aria-label="Close calculations">
          <X />
        </button>
      </div>
      <Calculations
        step={index - 1}
        iteration={index === 5 ? Math.min(experiment.updates, 39) : 0}
        caption={index === 2 ? experiment.caption : 0}
        candidates={experiment.candidates}
        anchor={experiment.anchor}
        order={experiment.order}
        direction={experiment.direction}
      />
    </dialog>
  );
}

export default function ClipReader() {
  const [session, restart] = useState(0);
  return <Lesson key={session} restart={() => restart((i) => i + 1)} />;
}
function Lesson({ restart }: { restart: () => void }) {
  const experiment = useExperiment();
  return (
    <LessonReader
      nextModel={{
        href: '/autoencoder',
        label: 'Next · Can a model rebuild a picture from a short code?',
      }}
      continueWith={{
        href: '/retrieval/contrastive#pairs',
        label: 'Train a search engine with matched pairs',
      }}
      title="Inside CLIP"
      stepIds={clipStepIds}
      pages={pages}
      predictions={predictions}
      more={more}
      playbookTitles={playbookTitles}
      restart={restart}
      opening={(play, next) => (
        <Opening play={play} next={next} experiment={experiment} />
      )}
      figure={(chapter, active) => (
        <Figure chapter={chapter} active={active} experiment={experiment} />
      )}
      note={(chapter) => <MathNote chapter={chapter} experiment={experiment} />}
      inspectorAt={[null, 1, 2, 3, 4, 5, 6, null]}
      calculations={(index, close, theme) => (
        <div className={'lesson-reader ' + theme}>
          <Inspector index={index} experiment={experiment} close={close} />
        </div>
      )}
    />
  );
}
