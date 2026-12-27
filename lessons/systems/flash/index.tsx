import { Equation } from '../../../components/equation';
import { useState } from 'react';
import Link from 'next/link';
import { Choice, Playback, Range } from '../controls';
import type { Story, SystemLesson } from '../types';
import type { Question } from '../../../components/prediction';
import { traffic, stream, reference, tilePlan } from './model';

const size = (bytes: number) =>
  bytes >= 1048576
    ? Number((bytes / 1048576).toFixed(2)) + ' MiB'
    : bytes / 1024 + ' KiB';

function Matrix() {
  const [tokens, setTokens] = useState('2048');
  const n = Number(tokens);
  const { vector, matrix } = traffic(n, 64);
  return (
    <div className="sys-stack">
      <Choice
        label="Tokens in the prompt"
        options={['512', '1024', '2048', '4096']}
        value={tokens}
        onChange={setTokens}
      />
      <div className="flash-arrays">
        <div className="flash-shapes" aria-hidden="true">
          <span style={{ height: (n / 4096) * 100 + '%' }} />
          <i>→</i>
          <b style={{ width: (n / 4096) * 100 + '%' }} />
        </div>
        <div className="flash-summary">
          <span>
            Queries
            <br />
            <b>{n} × 64</b>
            <br />
            {size(vector)}
          </span>
          <span>
            Scores
            <br />
            <b>
              {n} × {n}
            </b>
            <br />
            {size(matrix)}
          </span>
        </div>
      </div>
      <p className="sys-result">
        One score matrix takes <b>{matrix / vector}×</b> the space of one input.
        A separate probability matrix costs another {size(matrix)}.
      </p>
      <div className="sys-caption">
        One unmasked attention head · 64 numbers per query, key or value · two
        bytes per number. The narrow input is widened for visibility.
      </div>
    </div>
  );
}

function Online() {
  const [last, setLast] = useState(4);
  const [tile, setTile] = useState('2');
  const [frame, seek] = useState(0);
  const scores = [1, 0, 2, -1, 0, last],
    values = [2, 4, 1, 3, 8, 9];
  const steps = stream(scores, values, Number(tile));
  const step = steps[frame];
  const previous = steps[frame - 1];
  const carriedMass = (previous?.mass ?? 0) * step.scale;
  const carriedSum = (previous?.sum ?? 0) * step.scale;
  const dense = reference(scores, values);
  return (
    <div className="sys-stack">
      <Choice
        label="Keys per tile"
        options={['1', '2', '3']}
        value={tile}
        onChange={(v) => {
          setTile(v);
          seek(0);
        }}
      />
      <Range
        label="Final score"
        min={-2}
        max={10}
        value={last}
        onChange={setLast}
      />
      <div>
        <div className="flash-tiles">
          <span>
            Score
            <br />
            Value
          </span>
          {scores.map((score, i) => (
            <span
              key={i}
              data-state={
                i < step.start ? 'done' : i < step.end ? 'current' : 'next'
              }
            >
              {score}
              <br />
              {values[i]}
            </span>
          ))}
        </div>
        <div className="sys-caption">
          Boxed columns just entered. The running totals cover columns 1–
          {step.end}.
        </div>
      </div>
      <Playback
        key={tile + ':' + last}
        frame={frame}
        max={steps.length - 1}
        onChange={seek}
        delay={2000}
      />
      <div>
        <b>
          {frame === 0
            ? 'Start with maximum ' + step.max
            : 'Maximum ' + step.oldMax + ' → ' + step.max}
        </b>
        <p>
          {frame === 0
            ? 'Start both totals at zero.'
            : step.max > step.oldMax
              ? 'First multiply both old totals by ' +
                step.scale.toPrecision(3) +
                '.'
              : 'Keep both old totals unchanged.'}{' '}
          Add this tile’s contributions.
        </p>
        <table className="flash-sums">
          <thead>
            <tr>
              <th>Totals</th>
              <th>Carried</th>
              <th>+ Tile</th>
              <th>= Now</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>Weights</th>
              <td>{carriedMass.toFixed(3)}</td>
              <td>{(step.mass - carriedMass).toFixed(3)}</td>
              <td>{step.mass.toFixed(3)}</td>
            </tr>
            <tr>
              <th>Weighted values</th>
              <td>{carriedSum.toFixed(3)}</td>
              <td>{(step.sum - carriedSum).toFixed(3)}</td>
              <td>{step.sum.toFixed(3)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="sys-result">
        <div>Weighted sum ÷ weight sum</div>
        <b>
          {step.sum.toFixed(3)} ÷ {step.mass.toFixed(3)} ≈{' '}
          {step.result.toFixed(3)}
        </b>
        <div>Full row at once ≈ {dense.toFixed(3)}</div>
      </div>
      <details>
        <summary>Inspect this tile</summary>
        {frame > 0 && (
          <p>
            Carry over the previous weight total {previous.mass.toFixed(3)} and
            weighted sum {previous.sum.toFixed(3)}. Multiply each by{' '}
            <Equation
              inline
            >{String.raw`e^{${step.oldMax}-${step.max}} \approx ${step.scale.toPrecision(3)}`}</Equation>
            .
          </p>
        )}
        <p>
          For each new column, subtract the running maximum from its score and
          exponentiate. Multiply that weight by the value underneath it.
        </p>
        {scores.slice(step.start, step.end).map((s, j) => {
          const weight = Math.exp(s - step.max);
          return (
            <div key={j}>
              <b>Column {step.start + j + 1}</b> ·{' '}
              <Equation
                inline
              >{String.raw`e^{${s}-${step.max}} \approx ${weight.toPrecision(3)}`}</Equation>
              <br />
              Weighted value ≈ {weight.toPrecision(3)} ×{' '}
              {values[step.start + j]} ≈{' '}
              {(weight * values[step.start + j]).toPrecision(3)}
            </div>
          );
        })}
      </details>
    </div>
  );
}

const queryRows = ['16', '32', '64', '128'];
const keyWidths = [16, 32, 64];

function TilePlanner({
  tokens,
  tile,
  setTile,
  keys,
  setKeys,
  budget,
  setBudget,
  plan,
}: {
  tokens: number;
  tile: string;
  setTile: (value: string) => void;
  keys: number;
  setKeys: (value: number) => void;
  budget: string;
  setBudget: (value: string) => void;
  plan: ReturnType<typeof tilePlan>;
}) {
  const margin = Math.abs(plan.bytes / 1024 - Number(budget));

  return (
    <details className="sys-investigate">
      <summary>Can the tile with the fewest reads fit?</summary>
      <div className="sys-stack flash-plan">
        <p>
          Give one group of queries a fixed amount of fast memory. At{' '}
          <b>64 KiB</b>, try 128 queries with 64 keys at a time. Can you keep
          all 128 queries by changing only the key count?
        </p>
        <Choice
          label="Space per group (KiB)"
          options={['32', '48', '64', '96']}
          value={budget}
          onChange={setBudget}
        />
        <table>
          <caption>Choose a tile · space needed in KiB</caption>
          <thead>
            <tr>
              <th scope="col">Queries</th>
              {keyWidths.map((n) => (
                <th key={n} scope="col">
                  {n} keys
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {queryRows.map((row) => (
              <tr key={row}>
                <th scope="row">{row}</th>
                {keyWidths.map((n) => {
                  const { bytes, fits } = tilePlan(
                    tokens,
                    Number(row),
                    n,
                    Number(budget),
                  );
                  const status = fits ? 'Fits' : 'Over';
                  return (
                    <td key={n}>
                      <button
                        aria-pressed={row === tile && n === keys}
                        aria-label={
                          row +
                          ' queries, ' +
                          n +
                          ' keys, ' +
                          size(bytes) +
                          ', ' +
                          status
                        }
                        data-fits={fits}
                        onClick={() => {
                          setTile(row);
                          setKeys(n);
                        }}
                      >
                        {bytes / 1024}
                        <span>{status}</span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="sys-result" aria-live="polite">
          <b>
            {tile} × {keys} · {margin} KiB {plan.fits ? 'free' : 'over budget'}
          </b>
          <p>
            {plan.fits
              ? 'This layout needs '
              : 'If it fit, this layout would need '}
            {plan.groups} groups × {plan.updates} updates per group for {tokens}{' '}
            tokens. Total global traffic would be {size(plan.fused)}.
          </p>
        </div>
        <p>
          Move across a row. Narrower tiles take more online softmax updates,
          but each group still reads every key and value once. Move down a
          column to share those reads across more queries.
        </p>
        <details>
          <summary>What takes up {size(plan.bytes)}?</summary>
          <div className="sys-stack">
            <dl>
              <dt>Queries</dt>
              <dd>{size(plan.queries)}</dd>
              <dt>Keys and values</dt>
              <dd>{size(plan.keyValues)}</dd>
              <dt>Scores, then weights</dt>
              <dd>{size(plan.scores)}</dd>
              <dt>Running totals</dt>
              <dd>{size(plan.totals)}</dd>
            </dl>
            <p>
              Each query, key and value has 64 channels at two bytes each. Each
              query also keeps 64 weighted sums, a maximum and a weight sum at
              four bytes each. Here scores use four bytes on chip for
              arithmetic, up from two bytes in the stored square. Each weight
              reuses that space.
            </p>
          </div>
        </details>
        <p className="sys-caption">
          This teaching model gives all four buffers one pool of memory. Real
          kernels have separate register and shared memory limits, may stage
          extra tiles and can run several groups at once. Check
          <Link href="/systems/gpu#occupancy" prefetch={false}>
            {' '}
            GPU occupancy
          </Link>{' '}
          before assuming the largest tile that fits will run fastest.
        </p>
      </div>
    </details>
  );
}

function Traffic() {
  const [tile, setTile] = useState('64');
  const [tokens, setTokens] = useState('1024');
  const [keys, setKeys] = useState(64);
  const [budget, setBudget] = useState('64');
  const plan = tilePlan(Number(tokens), Number(tile), keys, Number(budget));
  const { fused, baseline, groups, matrix, vector } = traffic(
    Number(tokens),
    Number(tile),
  );
  const high = Math.max(fused, baseline);
  function bar(
    title: string,
    total: number,
    fixed: number,
    explanation: string,
  ) {
    return (
      <div>
        <b>
          {title} · {size(total)}
        </b>
        <div className="flash-bar" aria-hidden="true">
          <span style={{ width: (100 * fixed) / high + '%' }} />
          <span style={{ width: (100 * (total - fixed)) / high + '%' }} />
        </div>
        <div className="sys-caption">{explanation}</div>
      </div>
    );
  }
  return (
    <div className="sys-stack">
      <Choice
        label="Prompt length"
        options={['512', '1024', '2048', '4096']}
        value={tokens}
        onChange={setTokens}
      />
      <Choice
        label="Query rows kept on chip"
        options={queryRows}
        value={tile}
        onChange={setTile}
      />
      {bar(
        'Separate kernels',
        baseline,
        4 * vector,
        size(4 * vector) +
          ' inputs and output + ' +
          size(4 * matrix) +
          ' intermediate traffic',
      )}
      {bar(
        'Fused attention',
        fused,
        2 * vector,
        size(2 * vector) +
          ' queries and output + ' +
          groups +
          ' passes over ' +
          size(2 * vector) +
          ' of keys and values',
      )}
      <p className="sys-result">
        {plan.fits ? (
          'The fused loop requests '
        ) : (
          <>
            This {tile} × {keys} tile needs {size(plan.bytes)}, beyond the{' '}
            {budget} KiB budget. If it fit, the loop would request{' '}
          </>
        )}
        <b>
          {size(Math.abs(fused - baseline))}{' '}
          {fused > baseline ? 'more' : 'less'}
        </b>{' '}
        from global memory in this model.
      </p>
      <div className="sys-caption">
        Estimated reads and writes for one full head. {tokens} queries ÷ {tile}{' '}
        rows = {groups} passes over the keys and values. Cache hits can reduce
        off-chip traffic. No timings are measured.
      </div>
      <TilePlanner
        tokens={Number(tokens)}
        tile={tile}
        setTile={setTile}
        keys={keys}
        setKeys={setKeys}
        budget={budget}
        setBudget={setBudget}
        plan={plan}
      />
    </div>
  );
}

export const story: Story = {
  title: (
    <>
      Twice the words. <em>Twice the space?</em>
    </>
  ),
  setup:
    'Six words each compare themselves with all six words, including themselves. We store one score per comparison. If a second sentence brings us to twelve words, how large is the table?',
  options: ['Twice as large', 'Four times as large'],
  responses: [
    'The new words need rows. They also need columns, because the original six can now compare themselves with the new six. Those two changes multiply.',
    'Yes. We doubled both sides of the square. But what if we only need the weighted answer from each row? Could we skip storing this whole table?',
  ],
  Visual: ({ choice }) => (
    <div className="serve-square">
      {Array.from({ length: 144 }, (_, i) => {
        const row = Math.floor(i / 12),
          col = i % 12;
        return (
          <i
            key={i}
            data-zone={
              row < 6 && col < 6
                ? 'old'
                : choice === null
                  ? 'hidden'
                  : row >= 6 && col >= 6
                    ? 'new'
                    : 'cross'
            }
          />
        );
      })}
      <b>6 × 6 = 36{choice !== null && ' → 12 × 12 = 144'}</b>
      <span>
        {choice === null
          ? 'Each square is one comparison.'
          : 'Green · original. Gold · new with new. Red · across sentences.'}
      </span>
    </div>
  ),
};

export const transfer: Question = [
  'A new tile raises the running maximum by 2. What happens to the contribution of all earlier tiles?',
  ['Scale only the numerator', 'Scale both totals by e⁻²', 'Discard them'],
  1,
  'Subtracting two more from every old score multiplies every old weight by the same factor. Both the weighted values and the sum of weights shrink together. The previous mixture alone would be unchanged.',
];

const lesson: SystemLesson = {
  chapters: [
    {
      id: 'matrix',
      label: 'Attention matrices',
      title: (
        <>
          Where do all those <em>scores</em> go?
        </>
      ),
      intro: (
        <>
          <p>
            Zoom in on a single attention head, one way for a token to gather
            clues from others. Here each token can see every other token. A
            causal language model would hide future tokens.
          </p>
          <p>
            Compare one token’s <b>query</b> with every token’s <b>key</b> and
            you get a row of scores. A query describes what to look for. A key
            advertises a match. Stack those rows to make a square. Softmax turns
            each row into weights that add up to one. We use them to mix the
            corresponding <b>values</b>.
          </p>
          <p>
            If separate GPU programs handle these steps, one program can write
            the entire square to global memory just so the next one can read it
            back.
          </p>
        </>
      ),
      tryThis:
        'Double the prompt from 2,048 to 4,096 tokens. How much bigger is the input? What about the score matrix?',
      Lab: Matrix,
      takeaway:
        'Twice as many queries meet twice as many keys, so the score matrix takes four times the space. But we only need to keep the final mixture for each query. Could we work out that mixture a few scores at a time?',
      caption:
        'The diagram compares array sizes for one unmasked attention head.',
      explain: 'What does each row contain?',
      next: 'Work through one row',
      deeper: (
        <>
          <p>
            Q, K and V are query, key and value arrays with N rows and 64
            columns. Scores are QKᵀ ÷ √64. Multiplying the row-wise softmax by V
            yields an N × 64 result. The two square arrays can reuse storage if
            softmax overwrites scores.
          </p>
          <p>
            We use full attention to expose scaling. Causal prefill masks future
            positions and can skip whole tiles. Single-token decode has just one
            query row and a different bottleneck.
          </p>
        </>
      ),
    },
    {
      id: 'online',
      label: 'Online softmax',
      title: (
        <>
          What if the biggest score <em>comes last?</em>
        </>
      ),
      intro: (
        <>
          <p>
            Take a row of six scores and read two at a time. Each pair is a{' '}
            <b>tile</b>. We can’t make the weights add up to one yet because we
            haven’t seen the whole row.
          </p>
          <p>
            Imagine giving the first value twice the weight of the second.
            Weights of 2 and 1 produce the same average as 4 and 2. Scaling them
            together is harmless.
          </p>
          <p>
            Now start with scores 1 and 0. Subtract the maximum of 1 and raise{' '}
            <i>e</i> (about 2.718) to each result. Subtracting one divides both
            weights by <i>e</i>. The raw weights are{' '}
            <Equation inline>{String.raw`e^0=1`}</Equation> and{' '}
            <Equation inline>{String.raw`e^{-1}\approx0.368`}</Equation>. The
            higher score gets more say.
          </p>
          <p>
            Their values are 2 and 4. To mix them, keep the weighted sum on top
            and the total weight below. Dividing makes the shares add to one.
            <Equation>{String.raw`\frac{1\cdot2 + e^{-1}\cdot4}{1+e^{-1}}\approx 2.538`}</Equation>
          </p>
          <p>
            For numerical stability we measure scores relative to the largest
            one so far. When a bigger score arrives, all previous weights shrink
            by the same factor. For example, going from 1 to 2 subtracts one
            more from both old scores. Multiply both totals by 0.368 before
            adding the next pair.
          </p>
        </>
      ),
      tryThis:
        'Step to the last tile. Change the final score to 10, then −2. Compare the running result with “Full row at once”.',
      Lab: Online,
      takeaway:
        'This is online softmax. Carry the maximum and both totals into the next tile and you can let go of every score you’ve already read.',
      caption:
        'The calculation keeps full precision. Only the displayed numbers are rounded.',
      explain: 'Why does rescaling both totals work?',
      next: 'Count the memory reads',
      deeper: (
        <>
          <p>
            Let the maximum rise from <i>m</i> to <i>M</i>. Divide the new raw
            weight for an old score <i>s</i> by its original weight.
            <Equation>{String.raw`\frac{e^{s-M}}{e^{s-m}}=e^{m-M}`}</Equation>
            The score cancels. Every old term gets the same multiplier. With a
            jump from 2 to 4, both old totals shrink to about 13.5% before the
            new additions.
          </p>
          <p>
            The demo shows one value channel and rounds only the display. A real
            head keeps a vector of weighted sums, shares one denominator across
            channels and can divide just once at the end. The result is
            mathematically equivalent to ordinary softmax, subject to
            floating-point differences.
          </p>
        </>
      ),
    },
    {
      id: 'traffic',
      label: 'Tiling and traffic',
      title: (
        <>
          How many rows should we <em>keep on chip?</em>
        </>
      ),
      intro: (
        <>
          <p>
            We just kept three running quantities for one row. FlashAttention
            does this for a group of queries at once, using fast registers and
            shared memory. One GPU program scores each tile, updates the mixture
            and writes out the finished rows.
          </p>
          <p>
            That saves a trip to global memory for the big square. But each new
            group of queries needs the keys and values again. Smaller groups
            mean more reads.
          </p>
        </>
      ),
      tryThis:
        'Keep the prompt at 1,024 tokens. Shrink the group from 64 rows to 16. Which version now requests more bytes?',
      Lab: Traffic,
      takeaway:
        'Larger groups share more reads but leave less on-chip space for other work. FlashAttention still evaluates every query and key pair in this example. Its advantage comes from changing where the intermediate results live.',
      caption:
        'These counts estimate bytes requested. Cache hits can reduce actual transfers.',
      explain: 'Which reads and writes do the bars count?',
      deeper: (
        <>
          <p>
            Let X be one input array in bytes and S the square score array. A
            favorable baseline reads Q, K, V once and writes the output once. It
            writes and reads scores, then writes and reads probabilities. Total
            4X + 4S.
          </p>
          <p>
            Our query-major loop reads Q and writes the result once, then counts
            a K and V read for each query group G. Total 2X + 2GX. This
            simplified count ignores caches, extra passes, register spills and
            launch costs. Implementations such as Triton’s fused attention tune
            both tile dimensions and the work assigned to warps.
          </p>
        </>
      ),
    },
  ],
  sources: [
    ['Dao et al. · FlashAttention', 'https://arxiv.org/abs/2205.14135'],
    ['Dao · FlashAttention-2', 'https://arxiv.org/abs/2307.08691'],
    [
      'Milakov and Gimelshein · Online normalizer',
      'https://arxiv.org/abs/1805.02867',
    ],
    [
      'Triton · Fused attention kernel',
      'https://triton-lang.org/main/getting-started/tutorials/06-fused-attention.html',
    ],
  ],
};
export default lesson;
