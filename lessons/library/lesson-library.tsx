'use client';
/* eslint-disable nextjs/no-html-link-for-pages */
import { useRef, useState } from 'react';
import { ArrowDown, Layers, Search } from 'lucide-react';
import { ThemePicker, useReaderTheme } from '../../components/lesson-reader';
import TrackArt from './track-art';
import { retrieval } from '../../lib/retrieval-catalog';
import { safety } from '../../lib/safety-catalog';
import { robotics } from '../../lib/robotics-catalog';
import { training } from '../../lib/training-catalog';
import { compute } from '../../lib/compute-catalog';
import { modern } from '../../lib/modern-catalog';
import { systems } from '../../lib/systems-catalog';
import { lessons } from '../../lib/lesson-catalog';
import LessonList from './lesson-list';

const tracks = {
  models: {
    id: 'models',
    title: 'Inside AI models',
    description: 'Follow an image or a word from input to prediction.',
    count: lessons.length,
  },
  modern: {
    id: 'modern',
    title: 'Modern LLMs',
    description: 'Explore memory, attention and expert routing.',
    count: modern.length,
  },
  systems: {
    id: 'systems',
    title: 'Inference systems',
    description: 'Schedule requests and trace each reply.',
    count: systems.length,
  },
  compute: {
    id: 'compute',
    title: 'GPU programming',
    description: 'Map tensors to memory and tune a kernel.',
    count: compute.length,
  },
  training: {
    id: 'training',
    title: 'Training and alignment',
    description: 'Turn errors and feedback into weight updates.',
    count: training.length,
  },
  robotics: {
    id: 'robotics',
    title: 'Robotics & Embodied AI',
    description: 'Move a robot and plan with a world model.',
    count: robotics.length,
  },
  safety: {
    id: 'safety',
    title: 'AI Safety & Interpretability',
    description: 'Test rewards, trace decisions and audit agents.',
    count: safety.length,
  },
  retrieval: {
    id: 'retrieval',
    title: 'Search and retrieval',
    description: 'Find and rank the evidence for an answer.',
    count: retrieval.length,
  },
} as const;

export default function LessonLibrary() {
  const library = useRef<HTMLDivElement>(null);
  const { theme, selectTheme } = useReaderTheme(library);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const visible = lessons.filter((l) =>
    [
      tracks.models.title,
      'models and methods',
      l.title,
      l.id,
      l.title.replace(/^Inside (a |an )?/, '') + 's',
      l.question,
      l.kind,
      l.description,
      ...l.concepts.map((c) => c.name),
    ]
      .join(' ')
      .toLowerCase()
      .includes(q),
  );
  const matches = (
    item:
      | (typeof retrieval)[number]
      | (typeof safety)[number]
      | (typeof systems)[number]
      | (typeof modern)[number]
      | (typeof compute)[number]
      | (typeof training)[number]
      | (typeof robotics)[number],
    track: string,
  ) =>
    [
      track,
      item.keywords,
      item.title,
      item.question,
      item.description,
      ...item.concepts.map(([name]) => name),
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  const matchingSystems = systems.filter((item) =>
    matches(item, tracks.systems.title),
  );
  const matchingModern = modern.filter((item) =>
    matches(item, tracks.modern.title),
  );
  const matchingCompute = compute.filter((item) =>
    matches(item, tracks.compute.title),
  );
  const matchingTraining = training.filter((item) =>
    matches(item, tracks.training.title),
  );
  const matchingRobotics = robotics.filter((item) =>
    matches(item, tracks.robotics.title),
  );
  const matchingRetrieval = retrieval.filter((item) =>
    matches(item, tracks.retrieval.title),
  );
  const matchingSafety = safety.filter((item) =>
    matches(item, tracks.safety.title),
  );
  const sandboxMatch =
    q &&
    ['inference server sandbox', 'workload', 'request simulator'].some((term) =>
      term.includes(q),
    );
  const total =
    retrieval.length +
    safety.length +
    lessons.length +
    systems.length +
    modern.length +
    compute.length +
    training.length +
    robotics.length;
  const count =
    matchingRetrieval.length +
    matchingSafety.length +
    visible.length +
    matchingSystems.length +
    matchingModern.length +
    matchingCompute.length +
    matchingTraining.length +
    matchingRobotics.length;

  return (
    <div ref={library} className={'reader-palette lesson-library ' + theme}>
      <div className={'lesson-reader ' + theme}>
        <header>
          <div className="reader-brand">
            <a className="logo" href="/">
              <Layers />
              layerwise
            </a>
          </div>
          <div className="tools">
            <a className="library-browse" href="#lessons">
              All lessons <ArrowDown size={15} />
            </a>
            <ThemePicker theme={theme} selectTheme={selectTheme} />
          </div>
        </header>
      </div>
      <main className="library-wrap">
        <section className="library-intro" aria-labelledby="library-title">
          <span className="library-kicker">{total} interactive lessons</span>
          <h1 id="library-title">
            How AI works, <em>layer by layer.</em>
          </h1>
          <nav className="library-tracks" aria-label="Learning tracks">
            {Object.values(tracks).map(({ id, title, description, count }) => (
              <a key={id} href={'#' + id} onClick={() => setQuery('')}>
                <TrackArt track={id} />
                <h2>{title}</h2>
                <p>{description}</p>
                <span>
                  Explore {count} lessons <ArrowDown size={17} />
                </span>
              </a>
            ))}
          </nav>
        </section>
        <section id="lessons" aria-labelledby="library-heading">
          <div className="library-heading">
            <h2 id="library-heading">All lessons</h2>
            <label className="library-search">
              <Search size={18} />
              <span className="sr-only">Search lessons or concepts</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find a lesson or concept…"
              />
            </label>
          </div>
          <p className={q ? 'library-count' : 'sr-only'} aria-live="polite">
            {count} of {total} lessons
          </p>
          {visible.length > 0 && (
            <LessonList
              id="models"
              heading={tracks.models.title}
              items={visible.map((item) => ({
                ...item,
                number: lessons.indexOf(item) + 1,
                concepts: item.concepts.map(
                  ({ name, step }) => [name, step] as const,
                ),
                note: item.steps + ' steps · ' + item.scope,
                extra: 'Helpful first · ' + item.prerequisites.join(', '),
              }))}
            />
          )}
          {matchingModern.length > 0 && (
            <LessonList
              id="modern"
              heading={tracks.modern.title}
              items={matchingModern.map((item) => ({
                ...item,
                href: '/modern/' + item.id,
                number: modern.indexOf(item) + 1,
                note: item.concepts.length + ' chapters',
              }))}
            />
          )}
          {matchingSystems.length > 0 && (
            <LessonList
              id="systems"
              heading={tracks.systems.title}
              items={matchingSystems.map((item) => ({
                ...item,
                href: '/systems/' + item.id,
                number: systems.indexOf(item) + 1,
                note: item.concepts.length + ' chapters',
              }))}
            />
          )}
          {matchingCompute.length > 0 && (
            <LessonList
              id="compute"
              heading={tracks.compute.title}
              items={matchingCompute.map((item) => ({
                ...item,
                href: '/compute/' + item.id,
                number: compute.indexOf(item) + 1,
                note: item.concepts.length + ' chapters',
              }))}
            />
          )}
          {matchingTraining.length > 0 && (
            <LessonList
              id="training"
              heading={tracks.training.title}
              items={matchingTraining.map((item) => ({
                ...item,
                href: '/training/' + item.id,
                number: training.indexOf(item) + 1,
                note: item.concepts.length + ' chapters',
              }))}
            />
          )}
          {matchingRobotics.length > 0 && (
            <LessonList
              id="robotics"
              heading={tracks.robotics.title}
              items={matchingRobotics.map((item) => ({
                ...item,
                href: '/robotics/' + item.id,
                number: robotics.indexOf(item) + 1,
                note:
                  item.id === 'sandbox'
                    ? 'Open experiment'
                    : item.concepts.length + ' chapters',
              }))}
            />
          )}
          {matchingSafety.length > 0 && (
            <LessonList
              id="safety"
              heading={tracks.safety.title}
              items={matchingSafety.map((item) => ({
                ...item,
                href: '/safety/' + item.id,
                number: safety.indexOf(item) + 1,
                note: item.concepts.length + ' chapters',
              }))}
            />
          )}
          {matchingRetrieval.length > 0 && (
            <LessonList
              id="retrieval"
              heading={tracks.retrieval.title}
              items={matchingRetrieval.map((item) => ({
                ...item,
                href: '/retrieval/' + item.id,
                number: retrieval.indexOf(item) + 1,
                note: item.concepts.length + ' chapters',
              }))}
            />
          )}
          {sandboxMatch && !matchingSystems.length && (
            <p className="library-empty">
              <a href="/systems/sandbox">
                Server sandbox · Try a custom workload →
              </a>
            </p>
          )}
          {!count && !sandboxMatch && (
            <div className="library-empty">
              <p>No lessons match “{query}”.</p>
              <button onClick={() => setQuery('')}>Show all lessons</button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
