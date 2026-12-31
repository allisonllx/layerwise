'use client';
import { useState, useLayoutEffect, useRef } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import LessonReader from '../../components/lesson-reader';
import {
  transformerChapterIds,
  transformerStepIds,
} from '../../lib/lesson-catalog';

import { pages, playbookTitles, more, predictions } from './chapters';
import { bankExamples, examples, runModel } from './lib/transformer';
import { Figure, MathNote, BankProbe } from './experiments';
import Architecture from './architecture';
import River from './river';
import Calculations from './lesson';
import '../../components/calculations.css';

const models = bankExamples.map(runModel);
const inspectorAt = [null, null, 0, null, 5, 6, 7, 9, 11, null, null];
const chapterForStep = [2, 2, 4, 4, 4, 4, 5, 6, 7, 7, 7, 8];

const calculationLinks = transformerStepIds.map((slug, i) => ({
  slug,
  chapter: chapterForStep[i],
}));
function Inspector({
  step,
  words,
  token,
  theme,
  close,
}: {
  step: number;
  words: string[];
  token: number;
  theme: string;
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
      className={'calculation-inspector reader-palette ' + theme}
      aria-label="Transformer calculations"
      ref={dialog}
      onCancel={close}
    >
      <Calculations
        close={close}
        initialStep={step}
        initialExample={examples.indexOf(words)}
        initialToken={token}
      />
    </dialog>
  );
}

function Opening({
  play,
  next,
  example,
  swap,
}: {
  play: boolean;
  next: () => void;
  example: number;
  swap: () => void;
}) {
  const [guess, choose] = useState<number | null>(null);
  const clue = bankExamples[example][3];
  return (
    <>
      <article>
        <div className="over chapter">
          <span>01</span>Two meanings
        </div>
        <h2 tabIndex={-1}>
          {play ? (
            <>
              Which <em>bank</em> is it?
            </>
          ) : (
            <>
              What does <em>“bank”</em> mean here?
            </>
          )}
        </h2>
        <p className="welcome">
          “We took the <strong>{clue}</strong> to the bank.”
        </p>
      </article>
      <figure className="scene">
        <River play={play} />
        {!play && (
          <figcaption>
            <i />
            Fig. 01 &nbsp;·&nbsp; One word, two places
            <i />
          </figcaption>
        )}
      </figure>
      <div className="under first">
        <div className="matchlist">
          {['The edge of a river', 'A place to deposit money'].map(
            (label, i) => (
              <button
                key={i}
                aria-pressed={guess === i}
                onClick={() => choose(i)}
              >
                <span>{'AB'[i]}</span>
                {label}
                <ArrowRight />
              </button>
            ),
          )}
        </div>
        <div className="context-clue" aria-live="polite">
          {guess !== null && (
            <p className="note">
              {guess === example ? 'That fits. ' : 'That’s one meaning. '}
              {example === 0
                ? 'A canoe makes the riverbank more likely.'
                : '“Cash” suggests a bank where you keep money.'}
            </p>
          )}
          <button
            className="retry"
            onClick={() => {
              swap();
              choose(null);
            }}
          >
            <RefreshCw /> Try “{bankExamples[1 - example][3]}” instead
          </button>
        </div>
        <div className="buttons">
          <button className="continue" onClick={next}>
            See the map <ArrowRight />
          </button>
        </div>
      </div>
    </>
  );
}

function Lesson({ restart }: { restart: () => void }) {
  const [example, choose] = useState(0);
  const [token, selectToken] = useState(6);
  const [position, move] = useState(1);
  const [steps, train] = useState(0);
  const [after, setAfter] = useState(true);
  const probe = { rows: models, steps, train, after, setAfter };
  const words = bankExamples[example],
    model = models[example];
  const inspector = (step: number, close: () => void, theme: string) => (
    <Inspector
      step={step}
      words={words}
      token={step === 0 ? token : step === 6 ? position : 6}
      close={close}
      theme={theme}
    />
  );
  return (
    <LessonReader
      nextModel={{
        href: '/vit',
        label: 'Next · What if each token were a piece of a picture?',
      }}
      continueWith={{
        href: '/systems/inference#generation',
        label: 'Follow the next token through an inference server',
      }}
      title="Inside a Transformer"
      stepIds={transformerChapterIds}
      pages={pages}
      predictions={predictions}
      playbookTitles={playbookTitles}
      more={more}
      restart={restart}
      opening={(play, next) => (
        <Opening
          play={play}
          next={next}
          example={example}
          swap={() => choose(1 - example)}
        />
      )}
      figure={(chapter, _active, inspect) =>
        chapter === 9 ? (
          <BankProbe {...probe} />
        ) : chapter === 1 || chapter === 10 ? (
          <Architecture
            recap={chapter === 10}
            clue={words[3]}
            inspect={inspect}
          />
        ) : (
          <Figure
            chapter={chapter}
            model={model}
            otherModel={models[1 - example]}
            words={words}
            example={example}
            choose={choose}
            token={token}
            selectToken={selectToken}
            position={position}
            move={move}
          />
        )
      }
      note={(chapter) =>
        chapter === 10 ? (
          <BankProbe {...probe} recap />
        ) : (
          <MathNote chapter={chapter} model={model} position={position} />
        )
      }
      inspectorAt={inspectorAt}
      calculations={inspector}
      calculationLinks={calculationLinks}
    />
  );
}
export default function TransformerReader() {
  const [session, restart] = useState(0);
  return <Lesson key={session} restart={() => restart((n) => n + 1)} />;
}
