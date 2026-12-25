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
import { Prediction } from '../../components/prediction';
import { predictions } from './predictions';
import { implementation } from './implementation';
import type { SystemLesson } from './types';

import { modern, type ModernSlug } from '../../lib/modern-catalog';
import { compute, type ComputeSlug } from '../../lib/compute-catalog';
import { training, type TrainingSlug } from '../../lib/training-catalog';
import { robotics, type RoboticsSlug } from '../../lib/robotics-catalog';
import { retrieval, type RetrievalSlug } from '../../lib/retrieval-catalog';
import { safety, type SafetySlug } from '../../lib/safety-catalog';
type Slug =
  | RetrievalSlug
  | SafetySlug
  | RoboticsSlug
  | TrainingSlug
  | SystemSlug
  | ModernSlug
  | ComputeSlug;
const pad = (n: number) => String(n).padStart(2, '0');

function lessonModule(load: () => Promise<{ default: SystemLesson }>) {
  return lazy(async () => {
    const { default: lesson } = await load();
    return {
      default: function Loaded({ slug }: { slug: Slug }) {
        return <Reader slug={slug} lesson={lesson} />;
      },
    };
  });
}

const modules = {
  vectors: lessonModule(() => import('../retrieval/representation/vectors')),
  contrastive: lessonModule(
    () => import('../retrieval/representation/contrastive'),
  ),
  lexical: lessonModule(() => import('../retrieval/ranking/lexical')),
  graph: lessonModule(() => import('../retrieval/indexes/graph')),
  partitions: lessonModule(() => import('../retrieval/indexes/partitions')),
  ranking: lessonModule(() => import('../retrieval/ranking/ranking')),
  evidence: lessonModule(() => import('../retrieval/delivery/evidence')),
  measures: lessonModule(() => import('../retrieval/delivery/measures')),
  lab: lessonModule(() => import('../retrieval/delivery/lab')),
  alignment: lessonModule(() => import('../safety/incentives/alignment')),
  gaming: lessonModule(() => import('../safety/incentives/gaming')),
  generalisation: lessonModule(
    () => import('../safety/evidence/generalisation'),
  ),
  readouts: lessonModule(() => import('../safety/mechanisms/readouts')),
  circuits: lessonModule(() => import('../safety/mechanisms/circuits')),
  evaluations: lessonModule(() => import('../safety/evidence/evaluations')),
  'ai-control': lessonModule(() => import('../safety/oversight/control')),
  agents: lessonModule(() => import('../safety/oversight/agents')),
  kinematics: lessonModule(() => import('../robotics/motion/kinematics')),
  control: lessonModule(() => import('../robotics/motion/control')),
  localisation: lessonModule(() => import('../robotics/motion/localisation')),
  imitation: lessonModule(() => import('../robotics/learning/imitation')),
  reinforcement: lessonModule(
    () => import('../robotics/learning/reinforcement'),
  ),
  generation: lessonModule(() => import('../robotics/actions/generation')),
  vla: lessonModule(() => import('../robotics/actions/vla')),
  'world-models': lessonModule(() => import('../robotics/aisle/world-models')),
  planning: lessonModule(() => import('../robotics/aisle/planning')),
  'robot-evaluation': lessonModule(
    () => import('../robotics/aisle/robot-evaluation'),
  ),
  sandbox: lessonModule(() => import('../robotics/aisle/sandbox')),
  inference: lessonModule(() => import('./inference')),
  batching: lessonModule(() => import('./batching')),
  paging: lessonModule(() => import('./paging')),
  chunking: lessonModule(() => import('./chunking')),
  speculation: lessonModule(() => import('./speculation')),
  gpu: lessonModule(() => import('./gpu')),
  flash: lessonModule(() => import('./flash')),
  distributed: lessonModule(() => import('./distributed')),
  tiering: lessonModule(() => import('./tiering')),
  position: lessonModule(() => import('../modern/position')),
  context: lessonModule(() => import('../modern/context')),
  cache: lessonModule(() => import('../modern/cache')),
  reach: lessonModule(() => import('../modern/reach')),
  state: lessonModule(() => import('../modern/state')),
  block: lessonModule(() => import('../modern/block')),
  experts: lessonModule(() => import('../modern/experts')),
  depth: lessonModule(() => import('../modern/depth')),
  layout: lessonModule(() => import('../compute/layout/layout')),
  execution: lessonModule(() => import('../compute/layout/execution')),
  gemm: lessonModule(() => import('../compute/gemm/gemm')),
  precision: lessonModule(() => import('../compute/precision/precision')),
  quantization: lessonModule(() => import('../compute/precision/quantization')),
  cooperation: lessonModule(() => import('../compute/cooperation/cooperation')),
  overlap: lessonModule(() => import('../compute/cooperation/overlap')),
  tuning: lessonModule(() => import('../compute/gemm/tuning')),
  gradients: lessonModule(() => import('../training/gradients/gradients')),
  optimizers: lessonModule(() => import('../training/gradients/optimizers')),
  memory: lessonModule(() => import('../training/memory/memory')),
  sharding: lessonModule(() => import('../training/memory/sharding')),
  finetuning: lessonModule(() => import('../training/adaptation/finetuning')),
  preferences: lessonModule(() => import('../training/adaptation/preferences')),
  policy: lessonModule(() => import('../training/policy/policy')),
  relative: lessonModule(() => import('../training/policy/relative')),
  evaluation: lessonModule(() => import('../training/policy/evaluation')),
} satisfies Record<Slug, unknown>;

export default function SystemReader({ slug }: { slug: Slug }) {
  const Lesson = modules[slug];
  return (
    <Suspense fallback={<p>Opening lesson…</p>}>
      <Lesson slug={slug} />
    </Suspense>
  );
}

function Reader({ slug, lesson }: { slug: Slug; lesson: SystemLesson }) {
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
  const isModern = modern.some((item) => item.id === slug);
  const isCompute = compute.some((item) => item.id === slug);
  const isTraining = training.some((item) => item.id === slug);
  const isRobotics = robotics.some((item) => item.id === slug);
  const isRetrieval = retrieval.some((item) => item.id === slug);
  const isSafety = safety.some((item) => item.id === slug);
  const catalog = isRetrieval
    ? retrieval
    : isSafety
      ? safety
      : isRobotics
        ? robotics
        : isTraining
          ? training
          : isCompute
            ? compute
            : isModern
              ? modern
              : systems;
  const track = isRetrieval
    ? 'retrieval'
    : isSafety
      ? 'safety'
      : isRobotics
        ? 'robotics'
        : isTraining
          ? 'training'
          : isCompute
            ? 'compute'
            : isModern
              ? 'modern'
              : 'systems';
  const root = '/' + track + '/';
  const position = catalog.findIndex((item) => item.id === slug);
  const { title } = catalog[position];
  const next = catalog[position + 1];
  const chapter = chapters[index];
  const question = predictions[slug + '/' + chapter.id];
  const code =
    slug in implementation ? implementation[slug as SystemSlug] : null;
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
            <a href={'/#' + track}>
              <ArrowLeft size={16} />
              {isRetrieval
                ? 'Search and retrieval'
                : isSafety
                  ? 'AI Safety & Interpretability'
                  : isRobotics
                    ? 'Robotics & Embodied AI'
                    : isTraining
                      ? 'Training and alignment'
                      : isCompute
                        ? 'GPU programming'
                        : isModern
                          ? 'Modern LLMs'
                          : 'Inference systems'}
            </a>
            <span>
              {pad(position + 1)} / {pad(catalog.length)}　{title}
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
              {isRetrieval ||
              isSafety ||
              isRobotics ||
              isTraining ||
              isCompute ||
              typeof chapter.intro === 'string' ? (
                <p className="lead">{chapter.intro}</p>
              ) : (
                chapter.intro
              )}
              {question && <Prediction question={question} />}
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
                    href={
                      next
                        ? root + next.id
                        : isRetrieval
                          ? '/#retrieval'
                          : isSafety
                            ? '/#safety'
                            : isRobotics
                              ? '/#robotics'
                              : isTraining
                                ? '/#training'
                                : isCompute
                                  ? '/#compute'
                                  : isModern
                                    ? '/systems/inference'
                                    : '/systems/sandbox'
                    }
                  >
                    {next
                      ? 'Next · ' + next.title
                      : isRetrieval
                        ? 'Back to search and retrieval'
                        : isSafety
                          ? 'Back to AI safety'
                          : isRobotics
                            ? 'Back to robotics'
                            : isTraining
                              ? 'Back to training'
                              : isCompute
                                ? 'Back to GPU programming'
                                : isModern
                                  ? 'Next · Inference systems'
                                  : 'Try the server sandbox'}{' '}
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
                {code ? (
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
                ) : (
                  <details>
                    <summary>Where is this used?</summary>
                    <div>{lesson.practice}</div>
                  </details>
                )}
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
                {slug === 'evaluation' && last && (
                  <a className="sys-experiment" href="/safety/alignment">
                    Explore AI safety · Set a reward for the library desk →
                  </a>
                )}
                {slug === 'gpu' && last && (
                  <a className="sys-experiment" href="/compute/tuning#lab">
                    Compare tiles in the kernel lab →
                  </a>
                )}
                {slug === 'flash' && last && (
                  <a
                    className="sys-experiment"
                    href="/compute/cooperation#fusion"
                  >
                    Count the cost of writing an intermediate tensor →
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
