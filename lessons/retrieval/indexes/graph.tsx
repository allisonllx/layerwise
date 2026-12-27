import type { Question } from '../../../components/prediction';
import type { Story } from '../../systems/types';
import { useState } from 'react';
import {
  Choice,
  Lab,
  Playback,
  Range,
  Result,
  fmt,
  lesson,
} from '../../modern/ui';
import { docs, queries, distance, exact } from '../corpus';
import { QueryPicker } from '../ui';
import {
  build,
  graphSearch,
  overlap,
  upper,
  searchLayers,
  type Layers,
} from './model';

const positions: Record<string, number[]> = {
  B: [38, 142],
  C: [79, 98],
  A: [137, 101],
  L: [75, 202],
  H: [172, 203],
  D: [137, 240],
  E: [111, 171],
  F: [259, 101],
  G: [209, 102],
  K: [305, 135],
  I: [291, 200],
  J: [226, 163],
};

function LayerView({
  layers,
  id,
  layer,
  kept = [],
}: {
  layers: Layers;
  id: string;
  layer?: number;
  kept?: string[];
}) {
  return (
    <svg
      viewBox="0 0 342 259"
      className="ann-map"
      aria-label={
        'Graph for ' +
        Object.keys(layers[0]).length +
        ' entries. Highlighted links leave ' +
        id +
        '.'
      }
    >
      <path d="M6 65H336" stroke="var(--line)" strokeDasharray="4 4" />
      {[1, 0].map((level) => {
        const edges = layers[level],
          focus = layer === undefined || level === layer;
        const xy = (key: string) =>
          level
            ? [
                [85, 46],
                [142, 18],
                [252, 18],
                [309, 46],
              ][upper.indexOf(key)]
            : positions[key];
        const lines = Object.keys(edges).flatMap((a) =>
          edges[a].map((b) => ({ a, b })),
        );
        return (
          <g key={level}>
            <text x="2" y={level ? 37 : 90}>
              {level ? 'Upper' : 'Base'}
            </text>
            {lines
              .filter(({ a, b }) => a < b || !edges[b].includes(a))
              .map(({ a, b }) => {
                const [x1, y1] = xy(a),
                  [x2, y2] = xy(b);
                return (
                  <line
                    key={a + b}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="var(--muted)"
                    opacity=".36"
                    strokeWidth="1.6"
                  />
                );
              })}
            {focus &&
              edges[id]?.map((b) => {
                const [x, y] = xy(id),
                  [u, v] = xy(b),
                  length = Math.hypot(u - x, v - y);
                return (
                  <g
                    key={b}
                    transform={
                      'translate(' +
                      x +
                      ' ' +
                      y +
                      ') rotate(' +
                      (Math.atan2(v - y, u - x) * 180) / Math.PI +
                      ')'
                    }
                  >
                    <path
                      d={'M0 0H' + (length - 17)}
                      stroke="var(--accent)"
                      strokeWidth="3"
                    />
                    <path
                      transform={'translate(' + (length - 17) + ' 0)'}
                      d="M0 0l-9 -5v10Z"
                      fill="var(--accent)"
                    />
                  </g>
                );
              })}
            {Object.keys(edges).map((key) => {
              const [x, y] = xy(key),
                active = focus && key === id;
              const hot = focus && kept.includes(key);
              return (
                <g key={key} transform={'translate(' + x + ' ' + y + ')'}>
                  <title>{`${key} · ${docs.find((d) => d.id === key)?.title} · links to ${edges[key].join(', ') || 'none'}`}</title>
                  <circle
                    r="15"
                    fill={
                      active
                        ? 'var(--accent)'
                        : hot
                          ? 'var(--mint)'
                          : 'var(--paper)'
                    }
                    stroke={
                      active
                        ? 'var(--accent)'
                        : hot
                          ? 'var(--teal)'
                          : 'var(--muted)'
                    }
                    strokeWidth={hot ? 3 : 1.3}
                  />
                  <text
                    y="6"
                    textAnchor="middle"
                    style={{ fill: active ? 'var(--on)' : 'var(--ink)' }}
                  >
                    {key}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

function Construction() {
  const [m, choose] = useState('2'),
    [frame, seek] = useState(1);
  const row = build(Number(m))[frame];
  const links = row.layers[0][row.added];
  return (
    <Lab>
      <Choice
        label="New links per layer · M"
        options={['1', '2', '3']}
        value={m}
        onChange={choose}
      />
      <p className="sys-caption">
        Each letter is one passage. The arrows follow the closest entries found
        during insertion. Each arrow costs one stored link. When A joins B we
        measure their distance once but store two directions, A → B and B → A.
        Arrow lengths here aren’t distances.
      </p>
      <LayerView layers={row.layers} id={row.added} />
      <Playback frame={frame} max={docs.length - 1} onChange={seek} />
      <Result>
        Insert <strong>{row.added}</strong> ·{' '}
        {docs.find((d) => d.id === row.added)?.title}
        <br />
        {links.length
          ? 'Base links to ' + links.join(', ')
          : 'First entry. No links yet.'}
        {row.layers[1][row.added]?.length
          ? ' · upper links to ' + row.layers[1][row.added].join(', ')
          : ''}
        <br />
        {row.links} stored links · {row.checks}{' '}
        {row.checks === 1 ? 'distance' : 'distances'} checked during insertion
        so far
      </Result>
    </Lab>
  );
}

function Traversal() {
  const [index, choose] = useState(2),
    [width, adjust] = useState(3),
    [step, seek] = useState(0);
  const q = queries[index].vector,
    r = graphSearch(q, width),
    target = exact(q);
  const current = r.visits[step],
    done = step === r.visits.length - 1;
  const gap = (id: string) =>
    fmt(distance(q, docs.find((d) => d.id === id)!.vector));
  const scores = current.best.map((id) => id + ' ' + gap(id));
  const limit = current.layer ? 1 : width;
  const queue = current.pending;
  const top = current.best.slice(0, 3);
  return (
    <Lab>
      <QueryPicker
        index={index}
        onChange={(i) => {
          choose(i);
          seek(0);
        }}
      />
      <Range
        label="Base search breadth · ef"
        min={3}
        max={12}
        value={width}
        onChange={(w) => {
          adjust(w);
          seek(0);
        }}
      />
      <LayerView
        layers={searchLayers}
        id={current.expanded}
        layer={current.layer}
        kept={current.best}
      />
      <div className="ann-step">
        <b>
          {current.layer ? 'Upper' : 'Base'} · follow arrows from{' '}
          {current.expanded}
        </b>
        <p>
          Keep up to {limit} · {scores.join(' · ')}
        </p>
        <p>Waiting to explore · {queue.join(' → ') || 'empty'}</p>
        {current.decisions.length > 0 && (
          <p>
            New neighbours ·{' '}
            {current.decisions
              .map(
                ({ id, distance, admitted, costliest }) =>
                  id +
                  ' at ' +
                  fmt(distance) +
                  (admitted ? ' queued' : ' skipped') +
                  (costliest
                    ? ' (cutoff ' + gap(costliest) + ' for ' + costliest + ')'
                    : ''),
              )
              .join(' · ')}
            . Smaller distance is better.
          </p>
        )}
        {done && queue.length > 0 && (
          <p>
            Stop. Even {queue[0]} ({gap(queue[0])}) is farther than the last
            kept entry ({gap(current.best[current.best.length - 1])}).
          </p>
        )}
      </div>
      <Playback
        key={index + '-' + width}
        frame={step}
        max={r.visits.length - 1}
        onChange={seek}
      />
      <Result>
        {current.checked} of {docs.length} vectors scored ·{' '}
        {done ? 'finished' : 'in progress'}
        <br />
        {done ? 'Returned' : 'Leading'} {top.join(' ')} · exact{' '}
        {target.slice(0, 3).join(' ')}
        <br />
        {done ? (
          <strong>Top-three overlap · {overlap(top, target)} / 3</strong>
        ) : r.visits[step + 1].layer === current.layer ? (
          'Next to expand · ' + r.visits[step + 1].expanded
        ) : (
          'Drop to the base at ' + r.visits[step + 1].expanded
        )}
      </Result>
      <details className="sys-investigate">
        <summary>Why keep or skip these neighbours?</summary>
        <p>
          Check each neighbour once on this layer. A new entry joins the queue
          only when it earns a place on the shortlist.
        </p>
        {current.decisions.length ? (
          current.decisions.map(({ id, distance, costliest, admitted }) => (
            <p key={id} className="ann-decision">
              <b>
                {id} · {fmt(distance)} · {admitted ? 'queue' : 'skip'}
              </b>
              {costliest
                ? 'Compared with ' +
                  costliest +
                  ' at ' +
                  gap(costliest) +
                  (admitted
                    ? ' · replaces ' + costliest
                    : ' · shortlist unchanged')
                : 'Free slot'}
            </p>
          ))
        ) : (
          <p>
            All outgoing neighbours have already been checked on this layer.
          </p>
        )}
        <p>
          Queued entries can lose their slot later. The search checks the
          nearest pending distance before it takes another step.
        </p>
      </details>
    </Lab>
  );
}

export const story: Story = {
  title: (
    <>
      Can a useful route start with <em>a detour?</em>
    </>
  ),
  setup:
    'You’re looking for the closest guide entry. You can only discover a new entry by following a link. From B the next stop is C. C is farther from the question than B. Do you visit it anyway?',
  options: ['Stop at the closer entry', 'Follow C’s link too'],
  responses: [
    'You saved a visit but missed K. C wasn’t a better answer. It was the only path to one in this little graph.',
    'C leads to K. That extra visit rescued the best answer. Keeping every detour open, though, could take us through the whole guide.',
  ],
  Visual: ({ choice }) => (
    <div className="guide-choice">
      <small>Three invented stops · smaller distance wins</small>
      <div>
        <b>B · distance 2</b>
        <p>Only link → C</p>
      </div>
      <div data-selected={choice === 1}>
        <b>C · distance 3</b>
        <p>
          {choice === null ? 'Where might its link lead?' : 'Only link → K'}
        </p>
      </div>
      {choice !== null && (
        <div data-selected={choice === 1}>
          <b>K · distance 1</b>
          <p>{choice === 0 ? 'Missed' : 'Found'}</p>
        </div>
      )}
    </div>
  ),
};
export const transfer: Question = [
  'A search queue has one unexpanded entry left. It’s farther than every entry on the full shortlist. Does that prove its unseen neighbours are farther too?',
  ['Yes', 'No'],
  1,
  'The algorithm can stop here, but a detour like C could still hide a shortcut. Compare the result with a full scan to measure this risk.',
];
export default lesson(
  [
    {
      id: 'construction',
      label: 'Graph construction',
      title: (
        <>
          Can each guide entry <em>point to the next?</em>
        </>
      ),
      intro:
        'Searching every vector works for twelve entries. At a million, we might prefer directions. A hierarchical navigable small world graph (HNSW) saves links between neighbours. Every entry joins the base. A few also join an upper layer for longer jumps.',
      tryThis:
        'Step forward as the guide grows. At the last entry, compare one and three new links. How much work and storage did the extra routes cost?',
      Lab: Construction,
      caption:
        'Letters identify entries. Arrows show outgoing links from the new entry. Faint lines show other connections without direction. Positions are fixed for readability.',
      takeaway:
        'Each new entry first searches the existing graph. We pay for distances at build time so that a later query can follow links instead of checking every vector.',
      explain: 'How are links chosen and removed?',
      deeper: (
        <>
          <p>
            Each insertion starts at B. Search greedily on layers above the new
            entry, then keep up to four candidates per remaining layer. Link to
            the M nearest found on each. Add reverse links too. If a list
            exceeds M outgoing links upstairs or 2M at the base, keep its
            closest neighbours. A connection can become one-way.
          </p>
          <p>
            We fix the order and promote every third insertion so replays agree.
            Standard HNSW samples heights randomly. We use the paper’s simple
            neighbour selection. More advanced selection tries to preserve links
            in different directions. The counter sums distinct entries scored
            per insertion, excluding distances for pruning. Each outgoing link
            counts once.
          </p>
        </>
      ),
    },
    {
      id: 'traversal',
      label: 'Graph search',
      title: (
        <>
          What if the next step <em>looks worse?</em>
        </>
      ),
      intro:
        'Start at B, then follow the arrows to find neighbours. Keep two lists. One holds the closest entries so far. The other is a queue of promising places to explore, nearest first. Upstairs the shortlist has one slot. At the base, a wider shortlist can save a useful detour.',
      tryThis:
        'For “night bus”, step twice to J. Open the decisions below. Why does I miss the cut? Try breadth 4 and follow I to K.',
      Lab: Traversal,
      caption:
        'Use the graph built with M = 2. Green outlines mark other kept entries. Compare distances to the query, not lengths on the map. The exact top three are shown for comparison.',
      takeaway:
        'The fourth slot lets I lead us to K. A wider search can recover missed neighbours, but it spends more comparisons. Next we’ll skip work by ruling out entire groups of entries.',
      explain: 'When can the search stop?',
      deeper: (
        <>
          <p>
            Keep two lists. The shortlist holds the best ef entries found so
            far. Newly admitted entries also enter a nearest-first queue for
            expansion. Stop once the queue empties or its closest entry is
            farther than the worst retained distance. Entries already expanded
            on a layer need no second expansion there. A previously queued entry
            can outlive its place on the shortlist.
          </p>
          <p>
            This is approximate nearest-neighbour search. The stopping rule
            cannot rule out unseen shortcuts. We cache query distances across
            layers and compare the final three IDs with a full scan, breaking
            ties alphabetically. That overlap measures agreement with the vector
            index, independent of human relevance. The full scan is a separate
            check.
          </p>
        </>
      ),
    },
  ],
  <p>
    Faiss exposes M and separate breadth settings for index construction and
    query search. Libraries may keep additional layers, select more diverse
    neighbours or repeat distance calculations. The counters here describe this
    implementation and exclude queue management, cache misses and elapsed time.
  </p>,
  [
    ['Malkov and Yashunin · HNSW, algorithms 1–3 and 5', '1603.09320'],
    [
      'Faiss · IndexHNSW',
      'https://github.com/facebookresearch/faiss/wiki/Faiss-indexes',
    ],
    [
      'hnswlib · Algorithm parameters',
      'https://github.com/nmslib/hnswlib/blob/master/ALGO_PARAMS.md',
    ],
  ],
);
