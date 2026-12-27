import { Choice, Range } from '../../controls';
import { layout, MiB, pageSize, shapes } from './roofline';
import { capacity, type Load, type Settings } from './server';

export const device: Settings = {
  width: 8,
  admission: 'FIFO',
  budget: 256,
  prefill: 'Chunked',
  pool: 512,
  allocation: 'Grow',
  reuse: false,
  model: 'Compact',
  tflops: 80,
  bandwidth: 1,
  weights: 2,
};
const single: Load = {
  seed: 42,
  count: 1,
  rate: 40,
  prompt: 512,
  output: 16,
  shared: 0,
  arrivals: 'Together',
  varied: false,
};
const busy: Load = {
  ...single,
  count: 32,
  rate: 120,
  output: 32,
  varied: true,
  arrivals: 'Random',
};

export const examples = [
  {
    label: 'One reply',
    title: 'Which upgrade ',
    em: 'helps?',
    story:
      'The GPU reads your prompt and predicts the first token (prefill). Then it adds one token at a time (decode). Which phase benefits more from faster arithmetic?',
    task: 'Which upgrade would you choose for the first call? Jump to Decode. Does the same upgrade win?',
    load: single,
    baseline: device,
    current: device,
  },
  {
    label: 'Rush hour',
    title: 'How many ',
    em: 'at once?',
    story:
      'A single request has to read a whole set of weights. A batch can share that read. The catch is that other replies may have to wait while a long prompt runs.',
    task: 'Compare eight slots with one. Save eight as the baseline, then lower Tokens per call under Batching. Can you shorten the longest gap without losing throughput?',
    load: busy,
    baseline: { ...device, width: 1 },
    current: device,
  },
  {
    label: 'Shared prompts',
    title: 'What can we ',
    em: 'reuse?',
    story:
      'Everyone sends the same opening instructions. A server can keep the keys and values (KV) for those tokens in memory and let later requests share them.',
    task: 'Turn off prefix reuse and jump to Eviction. Under Model and KV memory, try Reserve. How much work did it save?',
    load: { ...busy, rate: 80, shared: 224, arrivals: 'Steady' } as Load,
    baseline: { ...device, pool: 64 },
    current: { ...device, pool: 64, reuse: true },
  },
];

export function Prefix({
  settings,
  update,
}: {
  settings: Settings;
  update: (s: Partial<Settings>) => void;
}) {
  return (
    <Choice
      label="Prefix reuse"
      options={['Off', 'On']}
      value={settings.reuse ? 'On' : 'Off'}
      onChange={(v) => update({ reuse: v === 'On' })}
    />
  );
}

export function Controls({
  settings: s,
  load,
  update,
  change,
  floor,
}: {
  settings: Settings;
  load: Load;
  update: (s: Partial<Settings>) => void;
  change: (l: Partial<Load>) => void;
  floor: number;
}) {
  const { kvBytes, parameters, weightBytes } = layout(s);
  const shape = shapes[s.model];
  const maxShared =
    Math.floor(((load.varied ? load.prompt / 2 : load.prompt) - 1) / pageSize) *
    pageSize;
  return (
    <>
      <Range
        label="Compute"
        value={s.tflops}
        min={10}
        max={320}
        step={10}
        unit=" TFLOP/s"
        onChange={(tflops) => update({ tflops })}
      />
      <Range
        label="Memory bandwidth"
        value={s.bandwidth}
        min={0.25}
        max={4}
        step={0.25}
        unit=" TB/s"
        onChange={(bandwidth) => update({ bandwidth })}
      />
      <p className="sys-caption">
        These are assumed rates for arithmetic and data transfer. All times are
        estimates for one GPU.
      </p>
      <details>
        <summary>Model and KV memory</summary>
        <div className="sys-stack">
          <Choice
            label="Example decoder"
            options={['Compact', 'Large']}
            value={s.model}
            onChange={(model) => update({ model })}
          />
          <p className="sys-caption">
            {(parameters / 1e9).toFixed(2)}B matrix parameters · {shape.layers}{' '}
            layers · width {shape.d} · MLP {shape.ff} · {shape.heads} query
            heads and {shape.kv} KV heads.
            <br />
            One token stores {shape.layers} layers × {shape.kv} heads ×{' '}
            {shape.d / shape.heads} numbers × 2 vectors (key and value) × 2
            bytes = {kvBytes / 1024} KiB.
          </p>
          <Choice
            label="Weight storage"
            options={['16 bit', '8 bit']}
            value={s.weights === 2 ? '16 bit' : '8 bit'}
            onChange={(v) => update({ weights: v === '8 bit' ? 1 : 2 })}
          />
          <p className="sys-caption">
            Only weight bytes change. Activations and KV stay at 16 bits. We
            ignore conversion overhead and any change in quality.
          </p>
          <Range
            label="KV pool"
            value={s.pool}
            min={floor}
            max={512}
            step={16}
            unit=" MiB"
            onChange={(pool) => update({ pool })}
          />
          <p className="sys-caption">
            {(weightBytes / MiB).toFixed(1)} MiB of weights plus {s.pool} MiB
            for {capacity(s)} blocks of {pageSize} tokens each. Assume the GPU
            has room for both and for temporary data. The pool must fit one full
            request.
          </p>
          <Choice
            label="Block allocation"
            options={['Grow', 'Reserve']}
            value={s.allocation}
            onChange={(allocation) => update({ allocation })}
          />
          <p className="sys-caption">
            {s.allocation === 'Grow'
              ? 'Add blocks as context grows. If space runs out, pause the newest request and discard its KV. It will rebuild that context when it returns.'
              : 'Set aside enough space for the entire reply on admission. This assumes the server knows the reply length in advance.'}
          </p>
        </div>
      </details>
      <details>
        <summary>Batching and scheduling</summary>
        <div className="sys-stack">
          <Range
            label="Batch slots"
            min={1}
            max={16}
            value={s.width}
            onChange={(width) => update({ width })}
          />
          <Choice
            label="Admission"
            options={['Static', 'FIFO', 'Backfill']}
            value={s.admission}
            onChange={(admission) => update({ admission })}
          />
          <p className="sys-caption">
            {
              {
                Static:
                  'Close the batch until all its requests finish or leave.',
                FIFO: 'Refill in arrival order. Stop at the first request that cannot fit.',
                Backfill:
                  'Look past a request that cannot fit. Large jobs may wait longer.',
              }[s.admission]
            }
          </p>
          <Choice
            label="Prefill"
            options={['Whole', 'Chunked']}
            value={s.prefill}
            onChange={(prefill) => update({ prefill })}
          />
          {s.prefill === 'Chunked' ? (
            <>
              <Range
                label="Tokens per call"
                min={64}
                max={1024}
                step={64}
                value={s.budget}
                onChange={(budget) => update({ budget })}
              />
              <p className="sys-caption">
                Give each ready decoder one token first. Use what’s left to read
                prompts in order.
              </p>
            </>
          ) : (
            <p className="sys-caption">
              A whole prompt takes a call to itself. Ready decoders wait.
            </p>
          )}
        </div>
      </details>
      <details>
        <summary>Workload for both runs</summary>
        <div className="sys-stack">
          <Range
            label="Requests"
            value={load.count}
            min={1}
            max={64}
            onChange={(count) => change({ count })}
          />
          {load.count > 1 && (
            <>
              <Choice
                label="Arrivals"
                value={load.arrivals}
                options={['Together', 'Steady', 'Random']}
                onChange={(arrivals) => change({ arrivals })}
              />
              {load.arrivals !== 'Together' && (
                <>
                  <Range
                    label="Arrival rate"
                    value={load.rate}
                    min={5}
                    max={300}
                    step={5}
                    unit=" req/s"
                    onChange={(rate) => change({ rate })}
                  />
                  <p className="sys-caption">
                    {load.arrivals === 'Random'
                      ? 'Exponential gaps with a mean of '
                      : 'Equal gaps of '}
                    {(1000 / load.rate).toFixed(2)} ms between arrivals.
                  </p>
                </>
              )}
            </>
          )}
          <Choice
            label="Lengths"
            options={['Fixed', 'Varied']}
            value={load.varied ? 'Varied' : 'Fixed'}
            onChange={(v) => change({ varied: v === 'Varied' })}
          />
          {load.varied && (
            <p className="sys-caption">
              Each length is drawn uniformly from half the limit (rounded up)
              through the limit.
            </p>
          )}
          <Range
            label={load.varied ? 'Prompt limit' : 'Prompt tokens'}
            min={64}
            max={1024}
            step={64}
            value={load.prompt}
            onChange={(prompt) => change({ prompt })}
          />
          <Range
            label={load.varied ? 'Reply limit' : 'Reply tokens'}
            min={1}
            max={64}
            value={load.output}
            onChange={(output) => change({ output })}
          />
          {load.count > 1 && (
            <>
              <Range
                label="Identical opening tokens"
                min={0}
                max={maxShared}
                step={pageSize}
                value={load.shared}
                onChange={(shared) => change({ shared })}
              />
              <p className="sys-caption">
                Included in every prompt. Only full blocks can be shared. Leave
                at least one token for the first prediction.
              </p>
            </>
          )}
          {(load.varied || (load.count > 1 && load.arrivals === 'Random')) && (
            <Range
              label="Random seed"
              min={1}
              max={1000}
              value={load.seed}
              onChange={(seed) => change({ seed })}
            />
          )}
        </div>
      </details>
    </>
  );
}
