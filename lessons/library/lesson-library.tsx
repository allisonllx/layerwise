'use client';
/* eslint-disable nextjs/no-html-link-for-pages */
import { useRef, useState } from 'react';
import { ArrowDown, Layers, Search } from 'lucide-react';
import { ThemePicker, useReaderTheme } from '../../components/lesson-reader';
import TrackArt from './track-art';
import { systems } from '../../lib/systems-catalog';
import { lessons } from '../../lib/lesson-catalog';
import LessonList from './lesson-list';

const tracks = {
  models: {
    id: 'models',
    title: 'Models and methods',
    description:
      'Trace how a model reads a sentence, spots edges in a photo or turns noise into an image.',
    count: lessons.length,
  },
  systems: {
    id: 'systems',
    title: 'Inference systems',
    description:
      'Queue up requests, change how GPUs share the work and see who gets a faster reply.',
    count: systems.length,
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
      l.title,
      l.question,
      l.kind,
      l.description,
      ...l.concepts.map((c) => c.name),
    ]
      .join(' ')
      .toLowerCase()
      .includes(q),
  );
  const matchingSystems = systems.filter((item) =>
    [
      tracks.systems.title,
      item.keywords,
      item.title,
      item.question,
      item.description,
      ...item.concepts.map(([name]) => name),
    ]
      .join(' ')
      .toLowerCase()
      .includes(q),
  );
  const sandboxMatch =
    q &&
    ['inference server sandbox', 'workload', 'request simulator'].some((term) =>
      term.includes(q),
    );
  const total = lessons.length + systems.length;
  const count = visible.length + matchingSystems.length;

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
