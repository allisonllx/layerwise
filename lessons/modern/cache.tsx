/* eslint-disable nextjs/no-html-link-for-pages */
import { useState } from 'react';
import { Lab, Range, Choice, Result, Bars, lesson, fmt, vec } from './ui';
import { kv, seq, latentScores } from './model';
function Groups() {
  const [mode, choose] = useState('MHA'),
    [n, set] = useState(4),
    [d, size] = useState('128'),
    [groups, pick] = useState('2');
  const g = mode === 'MHA' ? 8 : mode === 'MQA' ? 1 : Number(groups),
    r = kv(8, g, 1024 * n, Number(d), 32, 128, 64);
  const x = (i: number, count: number) =>
    24 + 44 * ((8 / count) * (i + 0.5) - 0.5);
  return (
    <Lab>
      <Choice
        label="Sharing pattern"
        options={['MHA', 'GQA', 'MQA']}
        value={mode}
        onChange={choose}
      />
      {mode === 'GQA' && (
        <Choice
          label="KV heads"
          options={['2', '4']}
          value={groups}
          onChange={pick}
        />
      )}
      <svg
        className="ml-wires"
        viewBox="0 0 356 135"
        aria-label={
          'Each of ' +
          g +
          ' key and value heads serves ' +
          8 / g +
          ' query heads'
        }
      >
        {r.mapping.map((j, i) => (
          <g key={i}>
            <path
              d={'M' + x(i, 8) + ' 29L' + x(j, g) + ' 105'}
              stroke={j % 2 ? 'var(--accent)' : 'var(--teal)'}
              strokeWidth="2"
            />
            <rect
              x={x(i, 8) - 18}
              y="2"
              width="36"
              height="28"
              fill="var(--wash)"
              rx="6"
            />
            <text x={x(i, 8)} y="21" textAnchor="middle">
              Q{i}
            </text>
          </g>
        ))}
        {seq(g).map((j) => (
          <g key={j}>
            <rect
              x={x(j, g) - 21}
              y="100"
              width="42"
              height="30"
              rx="6"
              fill={j % 2 ? 'var(--pale)' : 'var(--mint)'}
            />
            <text x={x(j, g)} y="120" textAnchor="middle">
              KV{j}
            </text>
          </g>
        ))}
      </svg>
      <div className="ml-pair">
        <Choice
          label="Head width"
          options={['64', '128']}
          value={d}
          onChange={size}
        />
        <Range
          label="Tokens × 1,024"
          min={1}
          max={16}
          value={n}
          onChange={set}
        />
      </div>
      <Bars
        names={['Full · MiB', mode + ' · MiB']}
        values={[r.mha / 2 ** 20, r.grouped / 2 ** 20]}
      />
      <Result>
        Each K and V tensor is [1, {g}, {n * 1024}, {d}]. Each query still
        scores {n * 1024} keys at the last position. Store{' '}
        <strong>{fmt((100 * g) / 8)}%</strong> of the original KV bytes.
      </Result>
    </Lab>
  );
}
function Latent() {
  const [rank, set] = useState(128),
    [x, edit] = useState(2),
    [y, change] = useState(-1);
  const up = [
      [1, 2],
      [0, -1],
      [1, 0],
    ],
    q = [1, y, 2],
    c = [x, 1],
    r = latentScores(q, up, c);
  const cache = kv(8, 2, 4096, 128, 32, rank, 64);
  return (
    <Lab>
      <strong>One head · three key coordinates from two numbers</strong>
      <div className="ml-pair">
        <Range label="Latent x" value={x} onChange={edit} min={-3} max={3} />
        <Range label="Query y" value={y} onChange={change} min={-3} max={3} />
      </div>
      <div>
        Expand key　{vec(q)} · {vec(r.key)} = <b>{r.expanded}</b>
        <br />
        Fold into query　{vec(r.absorbed)} · {vec(c)} = <b>{r.compressed}</b>
      </div>
      <p className="sys-caption">
        Key projection rows [1, 2], [0, −1], [1, 0]. Scores omit the separate
        position term and scaling.
      </p>
      <Range
        label="Larger example · latent width"
        value={rank}
        min={64}
        max={640}
        step={64}
        onChange={set}
      />
      <Bars
        names={['MHA · MiB', 'GQA · MiB', 'MLA · MiB']}
        values={[cache.mha, cache.grouped, cache.mla].map((v) => v / 2 ** 20)}
      />
      <Result>
        Cache {rank} latent numbers + 64 rotary key coordinates per token.
        That’s <strong>{cache.mla / 2 ** 20} MiB</strong> for 4,096 tokens
        across 32 layers.
      </Result>
    </Lab>
  );
}
export default lesson(
  [
    {
      id: 'groups',
      label: 'Sharing heads',
      title: (
        <>
          Eight questions. <em>How many keys?</em>
        </>
      ),
      intro:
        'As a model writes, it saves a key and a value for each token so it can look back without recomputing them. This growing store is the KV cache. In multi-head attention (MHA), every head has its own query, keys and values. Can heads ask different questions while sharing the same store?',
      tryThis:
        'Switch from MHA to grouped-query attention (GQA), then multi-query attention (MQA). Count which wires merge.',
      Lab: Groups,
      caption:
        'One sequence, 32 layers, 16-bit keys and values. Shapes follow batch, heads, tokens, width.',
      takeaway:
        'GQA shares within groups. MQA shares across every query head. Both shrink storage while leaving eight sets of attention scores.',
      explain: 'What changes in the tensors?',
      deeper: (
        <p>
          With H query heads, G KV heads and width d, prefill Q has shape
          [B,H,T,d]. K and V each have [B,G,T,d]. Logically broadcasting groups
          gives scores [B,H,T,T]. Decode uses one query row per head. KV bytes =
          2 × B × layers × T × G × d × bytes per element. Physical memory
          traffic also depends on how kernels reuse data.
        </p>
      ),
    },
    {
      id: 'latent',
      label: 'Latent attention',
      title: (
        <>
          Can we store the <em>ingredients?</em>
        </>
      ),
      intro:
        'Instead of sharing entire keys, could we share the ingredients? Multi-Head Latent Attention (MLA) learns a compact vector c per token. Each head could reconstruct its own content key Uc. Or we can move U to the query side and compare directly against c.',
      tryThis:
        'Change the vectors. Do the two scores ever disagree? Then find a latent width where the cache exceeds two-head GQA.',
      Lab: Latent,
      caption:
        'The storage comparison uses eight heads of width 128, two GQA groups and two bytes per scalar. It assumes compressed decoding.',
      takeaway:
        'The two calculations are identical for the same learned projection. Compressing a different trained model into that space could lose information.',
      explain: 'What happens to values and position?',
      deeper: (
        <p>
          qᵀ(Uc) = (Uᵀq)ᵀc. Values share the same latent. Linearity lets a head
          sum weighted latents before applying its value projection. A
          position-dependent rotation on Uc would complicate absorption, so
          DeepSeek adds a separate rotary score and stores a shared rotary key.
          Smaller caches can trade against more projection or attention work.
        </p>
      ),
    },
  ],
  <p>
    MQA and GQA are deployed design choices. Larger Llama 2 variants use GQA.
    DeepSeek-V2 and V3 use MLA. Compare the storage estimates with the{' '}
    <a href="/systems/inference#memory">inference cache experiment</a> and the{' '}
    <a href="/systems/sandbox#hardware">server sandbox</a>, which models GQA.
  </p>,
  [
    ['Multi-query attention', '1911.02150'],
    ['Grouped-query attention', '2305.13245'],
    ['Llama 2', '2307.09288'],
    ['DeepSeek-V2 · MLA', '2405.04434'],
    ['DeepSeek-V3', '2412.19437'],
  ],
);
