/* eslint-disable nextjs/no-html-link-for-pages */
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';

// Compact visual index. Each sketch represents a lesson in the index.
const sketches: Record<string, string[]> = {
  alignment: ['m..m..m..', '.m..m..m.', '..m..m..m', 'ggggggggg'],
  gaming: ['m.......g', '..m...g..', '....p....', '..g...m..'],
  generalisation: ['mmm..ggg.', 'm.m..g.g.', 'mmm..ggg.', '....p....'],
  readouts: ['mggp..m..', 'mgpp.g.g.', 'mpgp..p..'],
  circuits: ['m...g...p', '.m.g.g.p.', '..g...g..', '.p.....m.'],
  evaluations: ['mmmm.ggg.', 'mmmm.ggg.', 'ggg..pppp', 'ggg..pppp'],
  'ai-control': ['gggg..p..', 'mmmm..p.m', 'ggmm..p.g', 'gggg..p..'],
  agents: ['..mmmmm..', '.g.....m.', '.g.....p.', '..ggppp..'],
  kinematics: ['....g....', '..gg.mm..', '.m.....p.', '.m.......', 'mmm......'],
  control: ['..mg.....', '.m..gg.pp', 'm.....p..'],
  localisation: ['......p..', 'm.g..g.m.', '..mmmg...', '...gg....'],
  imitation: ['.ggggggg.', 'm.......m', '.ppppppp.'],
  reinforcement: ['...gg..p.', 'mm......g', '..mmm..p.'],
  generation: ['..mmm.g..', '.m...g..g', 'm...p...m', '.m.....m.', '..mmmmm..'],
  vla: ['mmm..g...', '....g.mm.', 'ppp..g...'],
  'world-models': ['mmm.g.ppp', 'm.m...p.p', 'mmm.g.ppp'],
  planning: ['..gggg..p', '.g....gg.', 'm...pp...', '.m....mm.', '..mmmm...'],
  'robot-evaluation': ['ggggggg..', 'mmmmm....', 'ppp......'],
  sandbox: ['mm..ggg..', '....g....', 'ppp.g...m', '..pp....m', '....mmmmm'],
  layout: ['mmmgggppp', '.........', 'mgp.mgp..', 'mgp......'],
  execution: ['mgpmgpmgp', '.m..g..p.', 'mmmgggppp'],
  gemm: ['ppp..mgg.', 'mmm..mgg.', 'ppp..mgg.'],
  precision: ['mmmm.gggg', 'mmmm.gggg', 'pppp.gggg', 'pppp.gggg'],
  quantization: ['mmmmggggp', 'mm..gg..p', 'm...g...p'],
  cooperation: ['mgmgmgmg.', '.p.p.p.p.', '..m...m..', '....g....'],
  overlap: ['gggmmm...', '...gggmmm'],
  tuning: ['mm.gggg.p', 'mm.gggg.p', '...gggg.p', '...gggg.p'],
  gradients: ['m.......g', '.m.....g.', '..mm.gg..', '....p....'],
  optimizers: ['m.......g', '..m...g..', '...mgp...', '....m....'],
  memory: ['mgggmgggm', 'm...m...m', '..ppp....'],
  sharding: ['mmmgggppp', '.........', 'mmm.ggg.p'],
  finetuning: ['mmmm.gg..', 'mmmm.gg..', 'mmmm...pp'],
  preferences: ['..mmm....', '.......p.', '..gggggg.'],
  policy: ['..mmmm...', '.g....p..', '..ggpp...'],
  relative: ['..m...m..', 'g.m.g.m.g', '..m...m..'],
  evaluation: ['mmmg.....', 'mmggg....', 'mgggggg..'],
  vectors: ['.m....p..', '..m...g..', '...m..m..', '....m....'],
  contrastive: ['mggg.....', 'gmgg.....', 'ggmg.....', 'gggm.....'],
  lexical: ['m..ggg...', 'm..pppppp', 'm..gg....'],
  graph: ['.g...g...', '..m....p.', 'm..mm...m', '.g...g...'],
  partitions: ['mm...gg.g', 'm.m...gg.', '..ppp....', '...p.....'],
  ranking: ['mmgg...g.', 'ggmm..m..', 'ppgg...p.'],
  evidence: ['mmgggg...', '..ggggppp', '...mmm...'],
  measures: ['..m......', '..m..p...', '..m..p..g'],
  lab: ['mgg...ppp', '..mg..pp.', '...gggp..'],
  'neural-network': [
    '....g....',
    'm.......p',
    '....g....',
    'm.......p',
    '....g....',
  ],
  rnn: ['.g..g..g.', '.mppmppm.', '.g..g..g.'],
  vit: ['mm.gg...p', 'mm.gg...p', '.........', 'gg.mm...p', 'gg.mm...p'],
  autoencoder: [
    'm.......m',
    'm.g...g.m',
    'm.g.p.g.m',
    'm.g...g.m',
    'm.......m',
  ],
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
  position: ['...g..g..', '..g....g.', '.mm...pp.', '..g....g.', '...g..g..'],
  context: ['m.m.m.m.m', 'g..g..g..', 'p...p...p'],
  cache: ['mmggppmmm', '.m.g.p.m.', '..gg..mm.'],
  reach: ['m........', 'mm.......', 'mmm......', 'g.mmm....', 'g...mmm..'],
  state: ['gg.mgg.pp', 'gg.mgg.pp', '...mgg...'],
  block: ['mg.gg..pm', '.mg..g.pm', 'mg.gg..pm'],
  experts: ['...mmm...', '.g..g..g.', 'pp.gg.mm.'],
  depth: ['mm.gg.pp.', '.mggg.pp.', '..m..g.p.', '...mmm...'],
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
  id:
    | 'retrieval'
    | 'systems'
    | 'models'
    | 'modern'
    | 'compute'
    | 'training'
    | 'robotics'
    | 'safety';
  heading: string;
  items: Entry[];
}) {
  return (
    <section id={id} className="library-list" aria-labelledby={id + '-heading'}>
      <span className="library-kicker">
        Track{' '}
        {id === 'retrieval'
          ? '08'
          : id === 'safety'
            ? '07'
            : id === 'robotics'
              ? '06'
              : id === 'training'
                ? '05'
                : id === 'compute'
                  ? '04'
                  : id === 'systems'
                    ? '03'
                    : id === 'modern'
                      ? '02'
                      : '01'}
      </span>
      <h3 id={id + '-heading'}>{heading}</h3>
      <p>
        {id === 'retrieval' ? (
          <>
            Search a fictional harbour guide. Follow a question from its first
            word to the evidence for an answer. The vectors and relevance
            judgements are illustrative.{' '}
            <a href="/retrieval/lab#trace">Open the retrieval lab</a>
          </>
        ) : id === 'safety' ? (
          <>
            Follow a book request from the reward an assistant earns to the
            checks on its final action. Review{' '}
            <a href="/training/evaluation#audit">held-out tests</a> or the{' '}
            <a href="/transformer#residual">residual stream</a> as you go.
          </>
        ) : id === 'robotics' ? (
          <>
            Help a library robot return a book. Start at the gripper, steer past
            a trolley and test the delivery in a new aisle.{' '}
            <a href="/robotics/sandbox">Try the embodied AI sandbox</a>
          </>
        ) : id === 'training' ? (
          <>
            Follow an error from a token prediction to a weight update. Then use
            examples, preferences and rewards to steer the same choice.{' '}
            <a href="/training/policy#rollout">Trace one training step</a>
          </>
        ) : id === 'compute' ? (
          <>
            Start with an array and work up to a GPU kernel. All experiments run
            in your browser using illustrative hardware limits.{' '}
            <a href="/compute/tuning#lab">Open the kernel lab</a>
          </>
        ) : id === 'systems' ? (
          <>
            Start with a single reply and work up to serving many people across
            GPUs. All timings are illustrative.{' '}
            <a href="/transformer#attention">Review attention</a> ·{' '}
            <a href="/systems/sandbox">Try the server sandbox</a>
          </>
        ) : id === 'modern' ? (
          <>
            Start with{' '}
            <a href="/transformer#attention">Transformer attention</a>, then
            explore how new designs change the work a model does for each token.
          </>
        ) : (
          <>
            New here? <a href="/neural-network#story">Start with two pixels</a>{' '}
            and train your first network. Follow those pixels into a CNN, then
            see how models remember a sequence, connect pictures with words and
            generate images.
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
