'use client';
import { useState } from 'react';
import type { Story, SystemLesson } from '../types';
import type { Question } from '../../../components/prediction';
import { Range, Playback, Choice } from '../controls';
import { trace, traces, costs, price, paths } from './model';

function Requests({ sequence, frame }: { sequence: string; frame?: number }) {
  return (
    <div className="tiering-requests">
      {Array.from(sequence, (id, i) => (
        <div
          key={i}
          aria-current={frame === i + 1 ? 'step' : undefined}
          data-past={frame !== undefined && i < frame}
        >
          {id}
        </div>
      ))}
    </div>
  );
}

function Eviction() {
  const [slots, setSlots] = useState(2);
  const [frame, seek] = useState(0);
  const events = trace(traces.Returning, slots);
  const now = events[frame - 1];
  const hits = now?.hits ?? 0;
  return (
    <div className="sys-stack">
      <Range
        label="GPU capacity"
        value={slots}
        min={1}
        max={4}
        unit={slots === 1 ? ' prefix' : ' prefixes'}
        onChange={setSlots}
      />
      <div>
        <div className="sys-caption">
          Incoming questions · same letter, same document
        </div>
        <Requests sequence={traces.Returning} frame={frame} />
      </div>
      <div>
        <div className="tiering-label">
          <span>Most recent</span>
          <span>Oldest</span>
        </div>
        <div className="tiering-cache">
          {Array.from({ length: slots }, (_, i) => (
            <div key={i} data-full={Boolean(now?.cache[i])}>
              <b>{now?.cache[i] || '–'}</b>
              <small>
                {!now?.cache[i]
                  ? 'empty'
                  : i === slots - 1
                    ? 'next out'
                    : i === 0
                      ? 'newest'
                      : 'saved'}
              </small>
            </div>
          ))}
        </div>
      </div>
      <Playback
        key={slots}
        frame={frame}
        max={events.length}
        onChange={seek}
        delay={1600}
      />
      <div className="sys-result">
        <strong>
          {hits} GPU {hits === 1 ? 'hit' : 'hits'} · {frame - hits}{' '}
          {frame - hits === 1 ? 'miss' : 'misses'}
        </strong>
        <p>
          {!now
            ? 'Start with an empty cache. Which document will be evicted first?'
            : now.hit
              ? now.prefix +
                ' is already here. Skip its prefill and mark it as most recent.'
              : now.evicted
                ? now.prefix +
                  ' needs space. Evict ' +
                  now.evicted +
                  ' and build ' +
                  now.prefix +
                  ' on the GPU.'
                : 'Build ' + now.prefix + ' in an empty slot.'}
        </p>
      </div>
    </div>
  );
}
const ms = (value: number) => value.toFixed(2) + ' ms';

function Bar({
  name,
  pieces,
  max,
}: {
  name: string;
  pieces: [string, number][];
  max: number;
}) {
  const total = pieces.reduce((sum, [, v]) => sum + v, 0);
  return (
    <div className="tiering-bar">
      <div className="tiering-label">
        <strong>{name}</strong>
        <b>{ms(total)}</b>
      </div>
      <div className="tiering-track" aria-hidden="true">
        {pieces.map(([kind, value]) => (
          <i
            key={kind}
            data-kind={kind}
            style={{ width: (100 * value) / max + '%' }}
          />
        ))}
      </div>
    </div>
  );
}
function LinkSpeed({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <Range
      label="GPU ↔ host link"
      value={value}
      min={2}
      max={32}
      step={2}
      onChange={onChange}
      unit=" GiB/s"
    />
  );
}
function Transfer() {
  const [bandwidth, adjust] = useState(16);
  const [length, resize] = useState('512');
  const { host, storage, rebuild, mib } = costs(Number(length), bandwidth);
  const max = Math.max(rebuild, host + storage);
  return (
    <div className="sys-stack">
      <Choice
        label="Tokens in the matching prefix"
        options={['16', '128', '512', '2048']}
        value={length}
        onChange={resize}
      />
      <LinkSpeed value={bandwidth} onChange={adjust} />
      <div>
        <b>{mib} MiB of KV</b> · one-way time to GPU
        <p className="sys-caption">
          Rebuilding costs 20 ms per 512 tokens here. For a fetch, 1 GiB is
          1,024 MiB. Divide {mib} MiB by {bandwidth} × 1,024 MiB/s, convert
          seconds to milliseconds and add 0.2 ms to start the transfer.
        </p>
      </div>
      <Bar name="Recompute" pieces={[['build', rebuild]]} max={max} />
      <Bar name="Host → GPU" pieces={[['host', host]]} max={max} />
      <Bar
        name="Storage → host → GPU"
        pieces={[
          ['disk', storage],
          ['host', host],
        ]}
        max={max}
      />
      <div className="sys-caption">
        <b className="tiering-disk">Storage → host</b> {ms(storage)} ·{' '}
        <b className="tiering-host">Host → GPU</b> {ms(host)}
      </div>
      <div className="sys-result">
        {host >= rebuild
          ? 'Rebuild on the GPU. Even the shorter transfer takes at least as long.'
          : host + storage >= rebuild
            ? 'Fetch from host memory if available. With a copy only on storage, rebuilding is at least as fast.'
            : 'Either copy saves time. The host copy avoids the slower storage hop.'}
      </div>
      <details>
        <summary>Compare startup and time in transit</summary>
        <p>
          {length} × 128 KiB = {mib} MiB. Divide by 1,024 to get GiB. Divide
          again by the link’s GiB per second, then multiply by 1,000 for
          milliseconds.
        </p>
        <p>
          <b>Host</b> · 0.2 + 1,000 × {mib} ÷ 1,024 ÷ {bandwidth} ≈ {ms(host)}.
        </p>
        <p>
          <b>Storage</b> adds 1 + 1,000 × {mib} ÷ 1,024 ÷ 4 ≈ {ms(storage)}{' '}
          before the host transfer.
        </p>
        <p>
          <b>Recompute</b> · 20 × {length} ÷ 512 ≈ {ms(rebuild)}. This assumes
          prefill time grows in proportion to prefix length.
        </p>
      </details>
    </div>
  );
}

function Offload() {
  const [work, setWork] = useState<keyof typeof traces>('Returning');
  const [bandwidth, adjust] = useState(16);
  const sequence = traces[work];
  const events = trace(sequence, 2);
  const runs = paths.map((path) => price(events, path, bandwidth));
  const max = Math.max(...runs.map((run) => run.total));
  const [discard, host] = runs;
  return (
    <div className="sys-stack">
      <Choice
        label="Documents"
        options={['Returning', 'Unique']}
        value={work}
        onChange={setWork}
      />
      <Requests sequence={sequence} />
      <LinkSpeed value={bandwidth} onChange={adjust} />
      <div className="sys-caption">
        Total prefix time · two GPU slots · 64 MiB per document
      </div>
      {runs.map((run, i) => (
        <div key={paths[i]}>
          <Bar
            name={paths[i]}
            pieces={[
              ['build', run.compute],
              ['host', run.read],
              ['disk', run.write],
            ]}
            max={max}
          />
          <div className="tiering-counts">
            <span>{run.builds} builds</span>
            <span className="tiering-host">{run.reads} reads</span>
            <span className="tiering-disk">{run.writes} writes</span>
          </div>
        </div>
      ))}
      <div className="sys-result">
        <strong>
          {host.total < discard.total
            ? 'Host saves ' + ms(discard.total - host.total)
            : 'Discard saves ' + ms(host.total - discard.total)}{' '}
          {host.total < discard.total ? 'over discard' : 'over host'}.
        </strong>
        <p>
          {!host.reads
            ? 'Nothing returns. Every write adds time without avoiding a build.'
            : host.total < discard.total
              ? 'Avoiding ' + host.reads + ' builds covers all the transfers.'
              : 'Read and write costs together consume the benefit of reuse.'}
        </p>
      </div>
      <details>
        <summary>Which questions paid for a transfer?</summary>
        <p>
          Follow the Host policy in order. Each read or write takes{' '}
          {ms(host.transfer)}. Building a missing prefix takes 20 ms. A GPU hit
          adds no prefix work.
        </p>
        <table className="tiering-ledger">
          <thead>
            <tr>
              <th>Ask</th>
              <th>Save</th>
              <th>Serve</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody>
            {host.ledger.map(({ prefix, evicted, write, action, cost }, i) => (
              <tr key={i}>
                <th>
                  {i + 1} · {prefix}
                </th>
                <td>{write ? evicted : evicted ? evicted + '*' : '—'}</td>
                <td>{action}</td>
                <td>{ms(cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          {host.ledger.some((e) => e.evicted && !e.write) &&
            'An asterisk marks an eviction with a copy already saved. No second write is needed. '}{' '}
          {host.writes} writes + {host.reads} reads cost{' '}
          {ms(host.write + host.read)}. Add {ms(host.compute)} for builds to
          reach {ms(host.total)}. Times are rounded after summing.
        </p>
      </details>
    </div>
  );
}
export const story: Story = {
  title: (
    <>
      Which file will <em>come back?</em>
    </>
  ),
  setup:
    'A help desk just answered questions about A, B, then A again. There’s space to keep work for two documents. Someone asks about C. Which document would you drop?',
  options: ['A, the first one we loaded', 'B, the one unused for longest'],
  responses: [
    'That frees a slot, but the next reader asks about A and we must start over. Keeping the most recently used document would have worked this time.',
    'This time the next reader asks about A, so you can reuse it. If they’d asked about B, the same rule would have cost us a fresh read.',
  ],
  Visual: ({ choice }) => (
    <div className="serve-letter">
      <small>Questions in arrival order</small>
      <b>
        A → B → A → <em>C</em> → {choice === null ? '?' : 'A'}
      </b>
      <small>Two slots just after C arrives</small>
      <div className="serve-slots">
        <span>{choice === null ? '?' : choice === 0 ? 'B' : 'A'}</span>
        <span>C</span>
      </div>
      {choice !== null && (
        <strong>{choice === 0 ? 'Rebuild A' : 'Reuse A'}</strong>
      )}
    </div>
  ),
};

export const transfer: Question = [
  'Writing A to the host costs 4 ms. Reading it back costs another 4 ms. Rebuilding it costs 7 ms. If it returns just once and transfers cannot overlap, should we save it?',
  ['Yes, a read is faster', 'No, discard it'],
  1,
  'A read saves 3 ms against a rebuild, but we spent 4 ms on the write. The original question matters again. How often will the file return before we throw the copy away?',
];

const lesson: SystemLesson = {
  chapters: [
    {
      id: 'eviction',
      label: 'LRU eviction',
      title: (
        <>
          Which document should the GPU <em>forget?</em>
        </>
      ),
      intro: (
        <>
          <p>
            Moving a cache costs time. So does rebuilding it. Imagine a help
            desk where every prompt starts with a document and ends with a
            question. We’d like to keep the document’s keys and values on the
            GPU for the next person.
          </p>
          <p>
            That shared opening is a <b>prefix</b>. A cache hit lets us skip
            reading the document again, though the new question still needs
            work.
          </p>
          <p>
            There’s room for two documents. Whenever someone uses one, move it
            to the front. If a new one needs space, remove the{' '}
            <b>least recently used</b> document, or LRU.
          </p>
        </>
      ),
      tryThis:
        'Step through A, B, A. Before you let C in, predict which document will go. Replay with three slots.',
      Lab: Eviction,
      takeaway:
        'Using A again makes B the oldest entry. With two slots, two other distinct documents can push A out before it’s needed again. We could save a copy elsewhere.',
      caption:
        'Letters identify documents. Each document occupies one slot in this example.',
      explain: 'What happens to a document that’s still in use?',
      next: 'Fetch a saved copy',
      deeper: (
        <>
          <p>
            The cache starts empty. Requests run one at a time, each with a
            separate workspace for its question and answer. We retain only
            equal-sized, independent document prefixes. Every one is idle
            between questions. A real engine has to protect blocks still in use.
          </p>
          <p>
            vLLM can keep complete KV blocks available for reuse in a free
            queue. When the allocator needs space, it can evict cached blocks
            from the least recently used end. Our whole-document model ignores
            partially matching prefixes and block sharing.
          </p>
        </>
      ),
    },
    {
      id: 'transfer',
      label: 'Transfer costs',
      title: (
        <>
          Is it quicker to <em>read it again?</em>
        </>
      ),
      intro: (
        <>
          <p>
            Someone asks about a document we just removed from the GPU. We kept
            a copy of its keys and values. Should we fetch that copy or have the
            model process the document again?
          </p>
          <p>
            A copy in <b>host memory</b>, the computer’s main RAM, needs one
            trip to the GPU. A copy on storage, such as an SSD, goes through RAM
            first in this example.
          </p>
          <p>
            Each trip takes a little time to start. After that, the transfer
            time depends on how many bytes we send and how fast the link is.
          </p>
        </>
      ),
      tryThis:
        'Set the link to 4 GiB/s. Compare fetching from the host with rebuilding, first for 16 tokens and then for 512.',
      Lab: Transfer,
      takeaway:
        'For a short document, we can sometimes rebuild the cache before the transfer finishes. For a long one, bandwidth matters more. We’ve also assumed someone already paid to save the copy.',
      caption:
        'This estimate assumes the copy is already available outside the GPU.',
      explain: 'How do I turn a token count into transfer time?',
      next: 'Include the cost of saving',
      deeper: (
        <>
          <p>
            Each token needs 32 layers × 2 tensors (key and value) × 8 KV heads
            × 128 numbers × 2 bytes = 128 KiB. Thus 512 tokens need 64 MiB. A
            GiB is 1,024 MiB (2³⁰ bytes). The handoff lesson uses decimal GB
            (10⁹ bytes).
          </p>
          <p>
            At 16 GiB/s the host hop takes 0.2 ms + 1,000 × (64 / 1,024) / 16 ms
            ≈ 4.11 ms. Storage adds 1 ms setup and a 4 GiB/s transfer before the
            host hop. The bars share a scale within each scenario.
          </p>
          <p>
            We assume 20 ms of prefill per 512 tokens, scaling linearly for this
            example. Real prefill depends on batching, sequence length,
            attention cost and hardware. Times are illustrative, rounded after
            calculation. We exclude queueing, overlap and the new question’s own
            processing.
          </p>
        </>
      ),
    },
    {
      id: 'offload',
      label: 'Offload policy',
      title: (
        <>
          What if nobody asks about <em>that document</em> again?
        </>
      ),
      intro: (
        <>
          <p>
            Go back to the help desk with two GPU slots. This time, count every
            transfer across the whole day’s questions, including the cost of
            saving a document when it leaves the GPU.
          </p>
          <p>
            Compare three policies on the same questions. Discard throws the
            entry away. Host and Storage each save it once, a practice called{' '}
            <b>offloading</b>. When a document returns, we fetch the copy if it
            exists. Otherwise we rebuild it.
          </p>
        </>
      ),
      tryThis:
        'Find a link speed where saving copies pays off. Keep the speed the same and switch to Unique.',
      Lab: Offload,
      takeaway:
        'Fast transfers help only when someone uses the copy. To decide what to keep, compare the work you actually avoid with the time you spend writing and reading those entries.',
      caption:
        'These totals include the simulated cost of writing each saved copy.',
      explain: 'When does offloading pay for itself?',
      deeper: (
        <>
          <p>
            Each document is 512 tokens. Each build costs 20 ms. We add all
            reads and writes to those builds, using the same transfer costs in
            both directions. A storage read or write includes both hops. GPU
            hits add zero prefix time. The remaining GPU entries are left in
            place at the end.
          </p>
          <p>
            With returning documents, A and B account for three reads. Each
            document is written once, including D which never returns. The host
            policy wins when seven transfers cost less than three builds.
          </p>
          <p>
            Backing space here is ample and transfers serialize. SGLang’s
            HiCache can overlap work, prefetch from storage and limit waiting.
            When backing space is tight, saving everything may also evict useful
            copies.
          </p>
        </>
      ),
    },
  ],
  sources: [
    [
      'vLLM · Prefix cache eviction',
      'https://docs.vllm.ai/en/latest/design/prefix_caching/',
    ],
    [
      'SGLang · HiCache tiers and prefetch policies',
      'https://docs.sglang.io/docs/advanced_features/hicache_best_practices',
    ],
  ],
};
export default lesson;
