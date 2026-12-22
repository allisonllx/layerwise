import { Cat, Bike, TreePine, ArrowRight } from 'lucide-react';
import type { CSSProperties } from 'react';
import { examples, type forward } from './model';
const icons = [Cat, Bike, TreePine];
const vector = (values: number[]) => `[${values.map(v => v.toFixed(2)).join(', ')}]`;

export default function EncodePair({ selected, progress, result, onSelect }: {
  selected: number; progress: number; result: ReturnType<typeof forward>; onSelect: (index: number) => void;
}) {
  const example = examples[selected];
  const Icon = icons[selected];
  const overview = Math.max(0, Math.min(1, (progress - 0.75) / 0.25));
  const phase = progress < 0.2 ? 0 : progress < 0.48 ? 1 : progress < 0.75 ? 2 : 3;
  return <div className="clip-encode-journey" style={{ '--batch-reveal': overview } as CSSProperties}>
    <label className="clip-follow-picker">Follow a pair
      <select value={selected} onChange={e => onSelect(Number(e.target.value))}>
        {examples.map((ex, i) => <option key={ex.name} value={i}>{ex.name} + caption</option>)}
      </select>
    </label>
    <p className="clip-encode-cue">{[
      'One picture and its caption start with different supplied numbers.',
      'Each encoder transforms its own input into three numbers—a vector.',
      'Normalize both vectors to length 1, so we can compare their direction.',
      'Repeat for the other pairs. Next, compare every image with every caption.',
    ][phase]}</p>
    <div className={`clip-focus-pair clip-color-${selected}`}>
      <div className="clip-focus-heading"><Icon size={26} aria-hidden="true"/><strong>{example.name} + “{example.caption}”</strong><small>FOLLOWED PAIR</small></div>
      <div className="clip-focus-details" style={{ gridTemplateRows: `${1-overview}fr`, opacity: 1-overview }} aria-hidden={overview === 1}>
        <div>
          {(['image', 'text'] as const).map(side => <div className={`clip-encode-lane ${side}`} key={side}>
            <div><span>{side === 'image' ? 'Picture' : 'Caption'} · supplied features</span><code>{vector(example[side])}</code></div>
            <ArrowRight size={18} aria-hidden="true"/>
            <div className={phase >= 1 ? 'revealed' : 'pending'}><span>{side === 'image' ? 'Image' : 'Text'} encoder · {side === 'image' ? 'Wᵢ' : 'Wₜ'}</span><code>{phase >= 1 ? vector(side === 'image' ? result.rawImage[selected] : result.rawText[selected]) : '[ · , · , · ]'}</code></div>
            <ArrowRight size={18} aria-hidden="true"/>
            <div className={phase >= 2 ? 'revealed' : 'pending'}><span>Normalize → length 1</span><code>{phase >= 2 ? vector(side === 'image' ? result.images[selected] : result.texts[selected]) : '[ · , · , · ]'}</code></div>
          </div>)}
        </div>
      </div>
      <div className="clip-pair-result" style={{ gridTemplateRows: `${overview}fr`, opacity: overview }} aria-hidden={overview === 0}>
        <div><span>Image <code>{vector(result.images[selected])}</code></span><span>Text <code>{vector(result.texts[selected])}</code></span></div>
      </div>
    </div>
    <div className="clip-batch-rest" style={{ gridTemplateRows: `${overview}fr`, opacity: overview }} aria-hidden={overview === 0}>
      <div>{examples.map((ex,i) => i === selected ? null : <div className={`clip-batch-pair clip-color-${i}`} key={ex.name}>
        <strong>{ex.name} + “{ex.caption}”</strong>
        <div><span>Image <code>{vector(result.images[i])}</code></span><span>Text <code>{vector(result.texts[i])}</code></span></div>
      </div>)}</div>
    </div>
    <p className="clip-encode-footnote">{phase >= 2 ? 'Same format, not identical values. The next step measures how closely the image and text vectors align.' : 'Read both rows from left to right. They follow the same stages, using different encoders.'}</p>
  </div>;
}
