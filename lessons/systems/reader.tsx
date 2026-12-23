'use client';
/* eslint-disable nextjs/no-html-link-for-pages */
import {
  lazy,
  Suspense,
  useRef,
  useState,
  useLayoutEffect,
  useMemo,
} from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Layers,
  MoveRight,
  RotateCcw,
} from 'lucide-react';
import { systems, type SystemSlug } from '../../lib/systems-catalog';
import { replaceLessonStep, useLessonLink } from '../../lib/use-lesson-link';
import { ThemePicker, useReaderTheme } from '../../components/lesson-reader';
import { implementation } from './implementation';
import type { SystemLesson } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

function lessonModule(load: () => Promise<{ default: SystemLesson }>) {
  return lazy(async () => {
    const { default: lesson } = await load();
    return {
      default: function Loaded({ slug }: { slug: SystemSlug }) {
        return <Reader slug={slug} lesson={lesson} />;
      },
    };
  });
}

const modules = {
  inference: lessonModule(() => import('./inference')),
  batching: lessonModule(() => import('./batching')),
  paging: lessonModule(() => import('./paging')),
  chunking: lessonModule(() => import('./chunking')),
  speculation: lessonModule(() => import('./speculation')),
  gpu: lessonModule(() => import('./gpu')),
  flash: lessonModule(() => import('./flash')),
  distributed: lessonModule(() => import('./distributed')),
  tiering: lessonModule(() => import('./tiering')),
} satisfies Record<SystemSlug, unknown>;

export default function SystemReader({ slug }: { slug: SystemSlug }) {
  const Lesson = modules[slug];
  return (
    <Suspense fallback={<p>Opening lesson…</p>}>
      <Lesson slug={slug} />
    </Suspense>
  );
}

function Reader({ slug, lesson }: { slug: SystemSlug; lesson: SystemLesson }) {
  const reader = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { theme, selectTheme } = useReaderTheme(reader);
  const [index, setIndex] = useState(0);
  const { chapters, sources } = lesson;
  const ids = useMemo(() => chapters.map((ch) => ch.id), [chapters]);
  useLessonLink(ids, setIndex);
  function go(i: number) {
    replaceLessonStep(ids, i);
    setIndex(i);
  }
  useLayoutEffect(() => {
    reader.current?.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [index]);
  const position = systems.findIndex((item) => item.id === slug);
  const { title } = systems[position];
  const next = systems[position + 1];
  const chapter = chapters[index];
  const code = implementation[slug];
  const experiment =
    slug === 'paging' || slug === 'tiering'
      ? 'memory'
      : slug === 'batching'
        ? 'rush'
        : 'stall';
  const last = index === chapters.length - 1;
  return (
    <div className={'lesson-reader systems ' + theme}>
      <div ref={reader} className="reader">
        <header>
          <div className="reader-brand">
            <a className="logo" href="/" aria-label="Layerwise · All lessons">
              <Layers />
              layerwise
            </a>
            <h1>{title}</h1>
          </div>
          <div className="chapbar">
            {chapters.map(({ label, id }, i) => (
              <button
                key={id}
                title={label}
                aria-label={'Chapter ' + (i + 1) + ' · ' + label}
                aria-current={index === i ? 'step' : undefined}
                data-state={index === i ? 'here' : i < index ? 'past' : 'next'}
                onClick={() => go(i)}
              >
                <span>{theme === 'playbook' ? i + 1 : null}</span>
              </button>
            ))}
          </div>
          <div className="tools">
            <ThemePicker theme={theme} selectTheme={selectTheme} />
            <label className="sys-picker">
              <span>Chapters</span>
              <span>
                {pad(index + 1)} / {pad(chapters.length)}
              </span>
              ⌄
              <select
                aria-label="Chapters"
                value={index}
                onChange={(e) => go(Number(e.target.value))}
              >
                {chapters.map(({ label, id }, i) => (
                  <option key={id} value={i}>
                    {pad(i + 1)} · {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </header>
        <main>
          <div className="sys-index">
            <a href="/#systems">
              <ArrowLeft size={16} />
              Inference systems
            </a>
            <span>
              {pad(position + 1)} / {pad(systems.length)}　{title}
            </span>
          </div>
          <section
            className="sys-page"
            data-current
            data-chapter={chapter.id}
            key={chapter.id}
          >
            <article>
              <div className="over chapter">
                <span>
                  {pad(index + 1)} / {pad(chapters.length)}
                </span>
                {chapter.label}
              </div>
              <h2 ref={heading} tabIndex={-1}>
                {chapter.title}
              </h2>
              {typeof chapter.intro === 'string' ? (
                <p className="lead">{chapter.intro}</p>
              ) : (
                chapter.intro
              )}
              <div className="tip">
                <MoveRight />
                {chapter.tryThis}
              </div>
            </article>
            <div className="work">
              <div className="panel">
                <div className="panelhead">
                  <div className="over">{chapter.label}</div>
                  <small>Fig. {pad(index + 1)}</small>
                </div>
                <div className="sys-lab">
                  <chapter.Lab />
                </div>
              </div>
              <div className="caption">{chapter.caption}</div>
            </div>
            <div className="under">
              <p className="sys-takeaway">{chapter.takeaway}</p>
              <div className="buttons">
                {index > 0 && (
                  <button
                    className="back"
                    aria-label="Previous chapter"
                    onClick={() => go(index - 1)}
                  >
                    <ArrowLeft />
                  </button>
                )}
                {last ? (
                  <a
                    className="continue"
                    href={next ? '/systems/' + next.id : '/systems/sandbox'}
                  >
                    {next ? 'Next · ' + next.title : 'Try the server sandbox'}{' '}
                    <ArrowRight size={18} />
                  </a>
                ) : (
                  <button className="continue" onClick={() => go(index + 1)}>
                    {chapter.next ?? chapters[index + 1].label}
                    <ArrowRight />
                  </button>
                )}
              </div>
              <div className="sys-notes">
                <details>
                  <summary>{chapter.explain}</summary>
                  <div>{chapter.deeper}</div>
                </details>
                <details>
                  <summary>Read the code · {code.title}</summary>
                  <div>
                    <a href={code.url} target="_blank" rel="noreferrer">
                      {code.source} ↗
                    </a>
                    <p>{code.trace}</p>
                    <p>{code.difference}</p>
                  </div>
                </details>
                <details>
                  <summary>Sources and further reading</summary>
                  <div>
                    {sources.map(([name, url]) => (
                      <a key={url} href={url} target="_blank" rel="noreferrer">
                        {name} ↗
                      </a>
                    ))}
                  </div>
                </details>
                {last &&
                  next &&
                  ['batching', 'inference', 'paging', 'chunking'].includes(
                    slug,
                  ) && (
                    <a
                      className="sys-experiment"
                      href={'/systems/sandbox#' + experiment}
                    >
                      Server sandbox ·{' '}
                      {experiment === 'memory'
                        ? 'Make the queue fit in memory'
                        : experiment === 'rush'
                          ? 'Replay a rush of requests'
                          : 'Trace a pause in a reply'}{' '}
                      →
                    </a>
                  )}
                {last && (
                  <button className="inspect" onClick={() => go(0)}>
                    Restart lesson <RotateCcw />
                  </button>
                )}
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
