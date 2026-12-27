'use client';
import { useState } from 'react';
import { Range, Playback, Choice } from '../controls';
import type { SystemLesson } from '../types';
import type { Question } from '../../../components/prediction';
import {
  admission,
  append,
  capacity,
  newcomer,
  prompt,
  sharing,
  width,
} from './model';

function Memory({
  pool,
  active,
}: {
  pool: string[];
  active?: ReturnType<typeof append>['address'];
}) {
  return (
    <div className="paging-memory">
      {pool.map((owner, i) => {
        const current = active?.physical === i;
        return (
          <div
            key={i}
            className="paging-location"
            data-state={!owner ? 'free' : owner === newcomer ? 'new' : 'live'}
            data-current={current}
          >
            <span>P{i}</span>
            <strong>{owner || '–'}</strong>
            {active !== undefined && (
              <div>
                {Array.from({ length: width }, (_, j) => (
                  <i
                    key={j}
                    data-used={
                      Boolean(owner) && (!current || j <= active.offset)
                    }
                    data-hot={current && j === active.offset}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Holes() {
  const [frame, seek] = useState(0);
  const [count, setCount] = useState(3);
  const { free, longest, contiguous, paged } = admission(frame, count);
  return (
    <div className="sys-stack">
      <Range
        min={1}
        max={5}
        label="Blocks requested by F"
        value={count}
        onChange={setCount}
      />
      <div className="sys-caption">
        Each box is one physical block. Letters identify requests. A dash marks
        a free block.
      </div>
      {(
        [
          ['Contiguous', contiguous],
          ['Paged', paged],
        ] as const
      ).map(([name, run]) => (
        <div key={name}>
          <div className="paging-key">
            <strong>{name}</strong>
            <span>
              {frame === 3 ? (run.admitted ? 'F fits' : 'F waits') : 'Before F'}
            </span>
          </div>
          <Memory pool={run.slots} />
        </div>
      ))}
      <Playback frame={frame} onChange={seek} max={3} delay={1600} />
      <div className="sys-result">
        <strong>
          {
            [
              'Five requests are active.',
              'B finishes.',
              'D finishes.',
              'F arrives.',
            ][frame]
          }
        </strong>{' '}
        {frame === 3 ? 'Before allocation, ' : ''}
        {free} free {free === 1 ? 'block' : 'blocks'} in total. Longest run of
        free blocks · {longest}.
        {frame === 3 && (
          <p>
            {contiguous.admitted
              ? 'Both policies find room in a single gap.'
              : paged.admitted
                ? 'Only paging can join the gaps. There is enough space, just no single stretch big enough.'
                : 'Even paging runs out of space. Neither policy allocates a partial request.'}
          </p>
        )}
      </div>
    </div>
  );
}

function Table() {
  const [frame, seek] = useState(0);
  const { tokens, finished, table, pool, address, tail } = append(frame);
  return (
    <div className="sys-stack">
      <div>
        <div className="paging-key">
          <strong>F’s block table</strong>
          <span>
            {tokens} cached · {tail} unused {tail === 1 ? 'slot' : 'slots'}
          </span>
        </div>
        <div className="paging-table">
          {Array.from({ length: capacity / width }, (_, i) => (
            <div key={i} data-active={address?.logical === i}>
              <span>Logical {i}</span>
              <b>{table[i] === undefined ? '–' : 'P' + table[i]}</b>
            </div>
          ))}
        </div>
      </div>
      <div>
        <div className="paging-key">
          <strong>GPU memory</strong>
          <span>Two slots per block</span>
        </div>
        <Memory pool={pool} active={address} />
      </div>
      <Playback frame={frame} max={capacity + 1} onChange={seek} delay={1550} />
      <div className="sys-result">
        {address ? (
          <>
            <strong>
              {tokens} stored · index {tokens - 1} → logical {address.logical} →
              P{address.physical}, slot {address.offset}
            </strong>
            <p>
              {tokens - 1} = {address.logical} × {width} + {address.offset}.
              Skip {address.logical} complete{' '}
              {address.logical === 1 ? 'block' : 'blocks'}, then use the
              remainder as the slot. The table maps logical block{' '}
              {address.logical} to P{address.physical}.
            </p>
            <p>
              {address.offset === 0
                ? 'Take the first free block. Its second slot is reserved for F.'
                : 'Fill the second slot in the same block. No allocation needed.'}
            </p>
          </>
        ) : finished ? (
          <>
            <strong>F finishes.</strong> Its table clears. All four blocks can
            serve new requests.
          </>
        ) : (
          <>
            <strong>F starts empty.</strong> Watch the small slots fill as we
            store one token at a time. Counting starts at zero.
          </>
        )}
      </div>
    </div>
  );
}

const edits = ['cat', 'warm', 'rug'] as const;
function Sharing() {
  const [word, edit] = useState<(typeof edits)[number]>('warm');
  const [size, setSize] = useState('2');
  const [ended, end] = useState(false);
  const block = Number(size);
  const { other, first, second, refs, used, common, shared, saved } = sharing(
    word,
    block,
    ended,
  );
  return (
    <div className="sys-stack">
      <Choice
        label="Replace one word in B"
        options={edits}
        value={word}
        onChange={edit}
      />
      <Choice
        label="Tokens per block"
        options={['1', '2', '4']}
        value={size}
        onChange={setSize}
      />
      <div className="sys-caption">
        P numbers identify physical blocks. The ×2 marks two readers of the same
        block. Once a word changes, even matching words that follow have a
        different history. Only the unbroken beginning counts.
      </div>
      {(
        [
          ['A', first, prompt],
          ['B', second, other],
        ] as const
      ).map(([name, ids, words]) => (
        <div key={name}>
          <div className="paging-key">
            <strong>Request {name}</strong>
            {name === 'A' && ended && <span>Released · previous layout</span>}
          </div>
          <div
            className="paging-prefix"
            style={{ gridTemplateColumns: 'repeat(' + 4 / block + ', 1fr)' }}
            data-ended={name === 'A' && ended}
          >
            {ids.map((id, i) => (
              <div key={id} data-shared={refs[id] === 2}>
                <div>
                  {words.slice(i * block, (i + 1) * block).map((w, j) => (
                    <span
                      key={j}
                      data-edit={i * block + j === common && name === 'B'}
                    >
                      {w}
                    </span>
                  ))}
                </div>
                <small>
                  P{id} {refs[id] === 2 ? '×2' : !refs[id] ? 'free' : ''}
                </small>
              </div>
            ))}
          </div>
        </div>
      ))}
      <button onClick={() => end(!ended)}>
        {ended ? 'Bring A back' : 'Finish A'}
      </button>
      <div className="sys-result">
        <strong>
          {used} blocks in use · {saved * block} slots saved
        </strong>
        <p>
          {common} matching {common === 1 ? 'token fills' : 'tokens fill'}{' '}
          {shared} whole {shared === 1 ? 'block' : 'blocks'} of size {block},
          with {common % block} left over. B reused {shared} × {block} ={' '}
          {shared * block} {shared * block === 1 ? 'token' : 'tokens'} of work.{' '}
          {ended
            ? 'Only B remains. It keeps its blocks, but we no longer save space compared with storing one request.'
            : common % block
              ? 'A partially matching block stays private.'
              : 'Every matching prefix token belongs to a full block.'}
        </p>
      </div>
    </div>
  );
}

export const transfer: Question = [
  'Two prompts match for seven tokens and differ at token eight. With four slots per block and sharing of complete matching blocks only, how many blocks can they share?',
  ['One', 'Two'],
  0,
  'The first four tokens fill one shared block. The next three match too, but token eight makes their second blocks different. Some allocators can copy a partial block before it changes.',
];

const lesson: SystemLesson = {
  chapters: [
    {
      id: 'holes',
      label: 'External fragmentation',
      title: (
        <>
          Why can’t this request use the <em>free space?</em>
        </>
      ),
      intro: (
        <>
          <p>
            We’ve been counting how much memory each reply needs. Now look at
            where that memory sits. Five requests, A through E, have stored keys
            and values in eight blocks of GPU memory.
          </p>
          <p>
            When B and D finish, they leave gaps. Request F needs three blocks.
            A <b>contiguous</b> allocator has to find three neighbors. A{' '}
            <b>paged</b> allocator can use separate gaps.
          </p>
        </>
      ),
      tryThis:
        'Play until F arrives. Count the free blocks, then find the largest request each allocator can accept.',
      Lab: Holes,
      takeaway:
        'Free space can be scattered into pieces too small for a single allocation. Paging avoids this external fragmentation, but the server now needs a way to find F’s tokens in order.',
      caption: 'The two allocators start with the same eight blocks.',
      explain: 'Why not move the blocks together?',
      next: 'Follow F’s tokens',
      deeper: (
        <>
          <p>
            Both allocators start with eight blocks of two token slots. Each
            chooses the lowest available addresses that fit the entire request.
            No data moves. A contiguous allocator could compact memory, paying
            to copy live data.
          </p>
          <p>
            Real sequences grow unpredictably. Reserving a maximum length up
            front may tie up unused capacity. Paging can allocate on demand,
            though a sequence may still run out of space later.
          </p>
        </>
      ),
    },
    {
      id: 'table',
      label: 'Block tables',
      title: (
        <>
          How do we find the <em>next token?</em>
        </>
      ),
      intro: (
        <>
          <p>
            Go back to the gaps B and D left. Instead of reserving space up
            front, let F grow one token at a time. Every two tokens belong to
            one <b>logical block</b>, numbered in the order F produced them.
          </p>
          <p>
            The labels P0 through P7 are actual places in GPU memory, called{' '}
            <b>physical blocks</b>. F’s block table records which one holds each
            logical block. PagedAttention follows that table when it reads the
            keys and values.
          </p>
        </>
      ),
      tryThis:
        'Step until four tokens are cached. P2 is full and P3 belongs to C. Where will the fifth token go?',
      Lab: Table,
      takeaway:
        'The first token in a fresh block leaves one slot that only F can use. That unused space inside an allocation is internal fragmentation. Finish F to return all its blocks.',
      caption:
        'One simulated GPU block holds two tokens’ worth of keys and values.',
      explain: 'How do I turn a token number into an address?',
      next: 'Share a block',
      deeper: (
        <>
          <p>
            Divide the zero-based token index by two. The whole part is the
            logical block number and the remainder is the slot. The fifth token
            has index 4 and the sixth has index 5. Both use logical block 2,
            which the table maps to P5. The fifth uses slot 0 and the sixth uses
            slot 1.
          </p>
          <p>
            Here one slot represents a token’s KV across all layers. We track
            locations, omitting tensor layout and parallel reads. Smaller blocks
            limit tail waste but lengthen the table and can add lookup overhead.
            With no retained cache or shared references, release makes each
            block immediately available.
          </p>
        </>
      ),
    },
    {
      id: 'sharing',
      label: 'Shared prefixes',
      title: (
        <>
          Can two prompts use the <em>same block?</em>
        </>
      ),
      intro: (
        <>
          <p>
            If a table tells us where to read, two tables can point to the same
            place. Suppose two readers send the same sentence with one word
            changed.
          </p>
          <p>
            We can share the start of their prompts, called the <b>prefix</b>.
            With the same model and settings, each word there has the same keys
            and values because it only sees itself and earlier words.
          </p>
          <p>
            In this example, B reuses complete matching blocks from A. Each word
            counts as one token.
          </p>
        </>
      ),
      tryThis:
        'Change “rug” in B, then change “cat” instead. Which blocks still match? Finish A and see what B keeps.',
      Lab: Sharing,
      takeaway:
        'Even if the words match again after the edit, their earlier context has changed. B must process that part of the prompt itself. Shared blocks stay in memory as long as either reader needs them.',
      caption:
        'Here a block can have two readers. We free it when the last reader finishes.',
      explain: 'When is it safe to reuse a prefix?',
      deeper: (
        <>
          <p>
            Each block’s reference count tracks active owners. This model frees
            an unreferenced block immediately. An engine can also retain it for
            future hits until another request needs space.
          </p>
          <p>
            vLLM identifies complete blocks using the parent prefix, token IDs
            and relevant context such as adapters or isolation salts. Full
            shared blocks here are immutable. If two sequences instead share a
            partial block, a writer may need a private copy before appending.
            That is copy-on-write.
          </p>
          <p>
            Slots saved compares live allocations against separate copies. Reuse
            skips prefix computation during prefill. Later decode steps still
            attend to the cached tokens.
          </p>
        </>
      ),
    },
  ],
  sources: [
    ['Kwon et al. · PagedAttention', 'https://arxiv.org/abs/2309.06180'],
    ['vLLM · How blocks are shared', 'https://vllm.ai/blog/2023-06-20-vllm'],
    [
      'vLLM · Automatic prefix caching',
      'https://docs.vllm.ai/en/latest/design/prefix_caching/',
    ],
  ],
};
export default lesson;
