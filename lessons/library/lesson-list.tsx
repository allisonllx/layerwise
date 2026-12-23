/* eslint-disable nextjs/no-html-link-for-pages */
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';

// Compact visual index. Each sketch represents a lesson in the index.
const sketches: Record<string, string[]> = {
  transformer: [
    'm........',
    'gm.......',
    'ggm......',
    'gggm.....',
    'ggggm....',
  ],
  cnn: ['.mmm...gg', '.mpm...gg', '.mmm.....'],
  clip: ['mp.....mg', 'pm.....gm', '...mmm...', '...mgm...', '...mmm...'],
  diffusion: ['mg.pg..m.', 'g.m...m.m', '.g.p...m.', 'pm....m.m', 'm.gp...m.'],
  mamba: ['mm.gg.pp.', '.m..g..p.', '.mmmmmmm.'],
  inference: ['mmmmm....', '.....g...', '......g..', '.......g.', '........g'],
  batching: ['mmmggggpp', 'ggppmmmmm', 'ppppgggmm'],
  paging: ['mm.gg.pp.', 'gg.pp.mm.', 'mm.gg.mm.'],
  chunking: ['ggmggmggm', '..m..m..m', '..m..m..m'],
  speculation: ['mmmmgg...', '...mmmggg', '......mmm'],
  gpu: ['mmm.mmm..', 'mmm.mmm..', 'ggg.ppp..', 'ggg.ppp..'],
  flash: ['mm.gg.pp.', 'mm.gg.pp.', '.........', 'pp.mm.gg.', 'pp.mm.gg.'],
  distributed: ['mmggpp...', '..mmggpp.', '....mmggp'],
  tiering: ['...mmm...', '.ggggggg.', 'ppppppppp'],
};

function Sketch({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 108 60" width="108" height="60" aria-hidden="true">
      {sketches[id].map((row, y) =>
        Array.from(row, (cell, x) =>
          cell === '.' ? null : (
            <rect
              key={x}
              x={x * 12 + 1}
              y={y * 12 + 1 + (5 - sketches[id].length) * 6}
              width="9"
              height="9"
              rx="1.5"
              fill={
                cell === 'm'
                  ? 'var(--cyan)'
                  : cell === 'g'
                    ? 'var(--gold)'
                    : 'var(--purple)'
              }
              opacity={1 - y * 0.105}
            />
          ),
        ),
      )}
    </svg>
  );
}

interface Entry {
  id: string;
  title: string;
  question: string;
  description: string;
  href: string;
  number: number;
  note: string;
  extra?: ReactNode;
  concepts: readonly (readonly [string, string])[];
}
export default function LessonList({
  id,
  heading,
  items,
}: {
  id: 'systems' | 'models';
  heading: string;
  items: Entry[];
}) {
  return (
    <section id={id} className="library-list" aria-labelledby={id + '-heading'}>
      <span className="library-kicker">
        Track {id === 'systems' ? '02' : '01'}
      </span>
      <h3 id={id + '-heading'}>{heading}</h3>
      <p>
        {id === 'systems' ? (
          <>
            Start with a single reply and work up to serving many people across
            GPUs. All timings are illustrative.{' '}
            <a href="/transformer#attention">Review attention</a> ·{' '}
            <a href="/systems/sandbox">Try the server sandbox</a>
          </>
        ) : (
          <>
            Follow a word, an image or a memory through a model. Choose any
            lesson or jump straight to a concept.
          </>
        )}
      </p>
      {items.map((item) => (
        <article key={item.id}>
          <div className="library-mark">
            <span>{String(item.number).padStart(2, '0')}</span>
            <Sketch id={item.id} />
          </div>
          <div className="library-main">
            <h4>
              <a className="library-start" href={item.href}>
                {item.title} <ArrowRight size={20} />
              </a>
            </h4>
            <p>{item.question}</p>
            <div className="library-concepts">
              {item.concepts.map(([name, step]) => (
                <a
                  key={step}
                  href={item.href + '#' + step}
                  aria-label={name + ' in ' + item.title}
                >
                  {name}
                </a>
              ))}
            </div>
          </div>
          <div className="library-description">
            <p>{item.description}</p>
            <small>{item.note}</small>
            {item.extra && <small>{item.extra}</small>}
          </div>
        </article>
      ))}
    </section>
  );
}
