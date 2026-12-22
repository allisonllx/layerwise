'use client';

import {
  useLayoutEffect,
  useCallback,
  useSyncExternalStore,
  useState,
  useRef,
  useEffect,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Gamepad2,
  Layers,
  Menu,
  MoveRight,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { useLessonLink, replaceLessonStep } from '../lib/use-lesson-link';

type Question = readonly [string, readonly string[], number, string];
type ReaderProps = {
  title: string;
  stepIds: readonly string[];
  pages: readonly (readonly [
    string,
    ReactNode?,
    string?,
    string?,
    string?,
    string?,
    string?,
  ])[];
  playbookTitles: readonly string[];
  more: readonly string[];
  predictions: Partial<Record<number, Question>>;
  opening: (play: boolean, next: () => void) => ReactNode;
  figure: (
    chapter: number,
    active: boolean,
    inspect: (step: number) => void,
  ) => ReactNode;
  note: (chapter: number) => ReactNode;
  calculationLinks?: readonly { slug: string; chapter: number }[];
  inspectorAt: readonly (number | null)[];
  calculations: (index: number, close: () => void, theme: Theme) => ReactNode;
  restart: () => void;
};
const preferenceKey = 'layerwise.reading-theme';
type Theme = 'journal' | 'playbook';
const pad = (n: number) => String(n).padStart(2, '0');

function Prediction({
  chapter,
  predictions,
}: {
  chapter: number;
  predictions: ReaderProps['predictions'];
}) {
  const [answer, choose] = useState<number | null>(null);
  const question = predictions[chapter];
  if (!question) return null;
  const [title, choices, correct, why] = question;
  return (
    <aside className="predict">
      <div className="over">
        <Sparkles /> Predict first <small>Optional</small>
      </div>
      <strong>{title}</strong>
      <div className="answers">
        {choices.map((choice, index) => (
          <button
            key={choice}
            aria-pressed={answer === index}
            className={
              answer !== null && correct === index
                ? 'good'
                : answer === index
                  ? 'wrong'
                  : ''
            }
            onClick={() => choose(index)}
          >
            <span>
              {answer !== null && correct === index ? (
                <Check />
              ) : (
                String.fromCharCode(65 + index)
              )}
            </span>
            {choice}
          </button>
        ))}
      </div>
      {answer !== null && (
        <div className="explain" aria-live="polite">
          <b>
            {answer === correct ? 'That’s right. ' : 'Here’s what happens. '}
          </b>
          {why}
        </div>
      )}
    </aside>
  );
}

const defaultTheme = (): Theme => 'journal';
function readTheme(): Theme {
  try {
    return (localStorage.getItem(preferenceKey) ??
      localStorage.getItem('layerwise.clip.theme')) === 'playbook'
      ? 'playbook'
      : 'journal';
  } catch {
    return defaultTheme();
  }
}
function subscribeToTheme(notify: () => void) {
  window.addEventListener('storage', notify);
  return () => window.removeEventListener('storage', notify);
}

export function useStoredReaderTheme() {
  return useSyncExternalStore(subscribeToTheme, readTheme, defaultTheme);
}
// Keep the same part of a tall chapter in view when typography and artwork change.
export function useReaderTheme(reader: RefObject<HTMLDivElement | null>) {
  const preference = useStoredReaderTheme();
  const [choice, setChoice] = useState<Theme>();
  const theme = choice ?? preference;
  const position = useRef<{ element: HTMLElement; top: number } | null>(null);
  useLayoutEffect(() => {
    const saved = position.current;
    if (saved && reader.current) {
      const view = reader.current;
      const restore = () =>
        view.scrollBy(0, saved.element.getBoundingClientRect().top - saved.top);
      restore();
      const at = view.scrollTop;
      void document.fonts.ready.then(() => {
        if (view.scrollTop === at) restore();
      });
    }
    position.current = null;
  }, [reader, theme]);
  function selectTheme(next: Theme) {
    if (next === theme) return;
    const current =
      reader.current?.querySelector<HTMLElement>('[data-current]');
    if (current) {
      const figure = current.querySelector<HTMLElement>('.work');
      const element =
        figure &&
        current.getBoundingClientRect().top < 0 &&
        figure.getBoundingClientRect().top < 100
          ? figure
          : current;
      position.current = { element, top: element.getBoundingClientRect().top };
    }
    setChoice(next);
    try {
      localStorage.setItem(preferenceKey, next);
    } catch {
      /* The in-memory selection still works. */
    }
  }
  return { theme, selectTheme };
}

export function ThemePicker({
  theme,
  selectTheme,
}: {
  theme: Theme;
  selectTheme: (next: Theme) => void;
}) {
  return (
    <fieldset className="theme-picker" aria-label="Reading theme">
      <button
        aria-label="Journal"
        title="Journal · Paprika"
        aria-pressed={theme === 'journal'}
        onClick={() => selectTheme('journal')}
      >
        <BookOpen />
        <span>Journal</span>
      </button>
      <button
        aria-label="Playbook"
        title="Playbook · Blueberry"
        aria-pressed={theme === 'playbook'}
        onClick={() => selectTheme('playbook')}
      >
        <Gamepad2 />
        <span>Playbook</span>
      </button>
    </fieldset>
  );
}

export default function LessonReader({
  title,
  stepIds,
  pages,
  playbookTitles,
  more,
  predictions,
  opening,
  figure,
  note,
  calculationLinks,
  inspectorAt,
  calculations,
  restart,
}: ReaderProps) {
  const reader = useRef<HTMLDivElement>(null);
  const { theme, selectTheme } = useReaderTheme(reader);
  const [chapter, mark] = useState(0);
  const [menu, open] = useState(false);
  const [inspector, inspect] = useState<number | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menu) return;
    function dismiss(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        open(false);
        trigger.current?.focus();
      }
    }
    function focus(e: FocusEvent) {
      if (e.target instanceof Element && !e.target.closest('header'))
        open(false);
    }
    document.addEventListener('keydown', dismiss);
    document.addEventListener('focusin', focus);
    return () => {
      document.removeEventListener('keydown', dismiss);
      document.removeEventListener('focusin', focus);
    };
  }, [menu]);
  const play = theme === 'playbook';

  const go = useCallback(
    (index: number) => {
      const section = document.getElementById('chapter-' + (index + 1));
      if (!section) return;
      open(false);
      mark(index);
      replaceLessonStep(stepIds, index);
      section.scrollIntoView({ block: 'start' });
      section.querySelector('h2')?.focus({ preventScroll: true });
    },
    [stepIds],
  );
  useLessonLink(stepIds, go);
  useEffect(() => {
    if (!calculationLinks) return;
    const openCalculation = () => {
      const slug = window.location.hash.slice(1);
      if (stepIds.includes(slug)) return;
      const step = calculationLinks.findIndex((link) => link.slug === slug);
      if (step < 0) return;
      go(calculationLinks[step].chapter);
      inspect(step);
    };
    openCalculation();
    window.addEventListener('hashchange', openCalculation);
    return () => window.removeEventListener('hashchange', openCalculation);
  }, [calculationLinks, stepIds, go]);
  // Hydration can swap in Playbook and its display font after the initial hash jump.
  useEffect(() => {
    const view = reader.current!;
    const slug = window.location.hash.slice(1);
    const target = stepIds.indexOf(slug);
    if (target < 0) return;
    const section =
      view.querySelectorAll<HTMLElement>('[data-chapter]')[target];
    const frame = requestAnimationFrame(() => {
      const top = view.scrollTop;
      void document.fonts.ready.then(() => {
        if (
          section.isConnected &&
          view.scrollTop === top &&
          window.location.hash === '#' + slug
        )
          section.scrollIntoView({ block: 'start' });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [stepIds]);
  useEffect(() => {
    const view = reader.current!;
    const sections = Array.from(
      view.querySelectorAll<HTMLElement>('[data-chapter]'),
    );
    let frame = 0;
    function sync() {
      frame = 0;
      const bottom =
        view.scrollTop + view.clientHeight >= view.scrollHeight - 2;
      const last = sections.findLastIndex(
        (section) =>
          section.getBoundingClientRect().top < view.clientHeight * 0.42,
      );
      const active = bottom ? sections.length - 1 : Math.max(last, 0);
      if (active !== chapter) {
        mark(active);
        replaceLessonStep(stepIds, active);
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(sync);
    }
    view.addEventListener('scroll', schedule);
    function resize() {
      sections[chapter]?.scrollIntoView({ block: 'start' });
    }
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(frame);
      view.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', resize);
    };
  }, [chapter, stepIds]);

  return (
    <>
      <div className={'lesson-reader ' + theme}>
        <div ref={reader} className="reader">
          <header>
            <div className="reader-brand">
              {/* eslint-disable-next-line nextjs/no-html-link-for-pages */}
              <a className="logo" href="/" aria-label="Layerwise · All lessons">
                <Layers />
                layerwise
              </a>
              <h1>{title}</h1>
            </div>
            <div className="chapbar">
              {pages.map(([label], i) => (
                <button
                  key={label}
                  title={label}
                  aria-label={'Chapter ' + (i + 1) + ' · ' + label}
                  data-state={
                    i === chapter ? 'here' : i < chapter ? 'past' : 'next'
                  }
                  aria-current={chapter === i ? 'step' : undefined}
                  onClick={() => go(i)}
                >
                  <span>{play ? i + 1 : null}</span>
                </button>
              ))}
            </div>
            <div className="tools">
              <ThemePicker theme={theme} selectTheme={selectTheme} />
              <button
                ref={trigger}
                className="openmenu"
                aria-expanded={menu}
                aria-label="Chapters"
                onClick={() => open(!menu)}
              >
                <b>
                  {pad(chapter + 1)} / {pad(pages.length)}
                </b>
                <span>Chapters</span>
                {menu ? <X /> : <Menu />}
              </button>
            </div>
            {menu && (
              <>
                <button
                  className="shade"
                  tabIndex={-1}
                  aria-label="Dismiss menu"
                  onClick={() => open(false)}
                />
                <nav aria-label="Chapters">
                  {pages.map(([label], i) => (
                    <button
                      key={label}
                      aria-current={chapter === i ? 'step' : undefined}
                      onClick={() => go(i)}
                    >
                      <span>{pad(i + 1)}</span>
                      {label}
                      {predictions[i] && <Sparkles />}
                      <ChevronRight />
                    </button>
                  ))}
                  {/* eslint-disable-next-line nextjs/no-html-link-for-pages */}
                  <a href="/">
                    <ArrowLeft size={17} />
                    All lessons
                  </a>
                </nav>
              </>
            )}
          </header>
          <main>
            {pages.map(
              ([label, title, lead, body, prompt, lab, caption], i) => (
                <section
                  key={label}
                  data-chapter={stepIds[i]}
                  data-current={chapter === i || undefined}
                  id={'chapter-' + (i + 1)}
                >
                  {i === 0 ? (
                    opening(play, () => go(1))
                  ) : (
                    <>
                      <article>
                        <div className="over chapter">
                          <span>{pad(i + 1)}</span>
                          {label}
                        </div>
                        <h2 tabIndex={-1}>
                          {play ? playbookTitles[i] : title}
                        </h2>
                        <p className="lead">{lead}</p>
                        <p>{body}</p>
                        <Prediction predictions={predictions} chapter={i} />
                        <div className="tip">
                          <MoveRight />
                          {prompt}
                        </div>
                      </article>
                      <div className="work">
                        <div className="panel">
                          <div className="panelhead">
                            <div className="over">{lab}</div>
                            {!play && <small>Fig. {pad(i + 1)}</small>}
                          </div>
                          <div className="figure">
                            {figure(
                              i,
                              chapter === i && inspector === null,
                              inspect,
                            )}
                          </div>
                        </div>
                        <div className="caption">{caption}</div>
                      </div>
                      <div className="under">
                        <div className="buttons">
                          <button
                            className="back"
                            aria-label="Previous chapter"
                            onClick={() => go(i - 1)}
                          >
                            <ArrowLeft />
                          </button>
                          <button
                            className="continue"
                            onClick={() => {
                              if (i === pages.length - 1) {
                                go(0);
                                restart();
                              } else go(i + 1);
                            }}
                          >
                            {i === pages.length - 1 ? 'Start over' : more[i]}
                            {i === pages.length - 1 ? (
                              <RotateCcw />
                            ) : (
                              <ArrowRight />
                            )}
                          </button>
                        </div>
                        {note(i)}
                        {inspectorAt[i] != null && (
                          <button
                            className="inspect"
                            aria-haspopup="dialog"
                            onClick={() => inspect(inspectorAt[i])}
                          >
                            Explore the calculations <ChevronRight />
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </section>
              ),
            )}
          </main>
        </div>
      </div>
      {inspector !== null &&
        calculations(inspector, () => inspect(null), theme)}
    </>
  );
}
