import { Equation } from '../../components/equation';
import { useState, useEffect, type ReactNode } from 'react';
import {
  ArrowRight,
  RotateCcw,
  Play,
  Pause,
  Shuffle,
  LockKeyhole,
  Plus,
} from 'lucide-react';
import { Picture, Garden, Buddy } from './illustrations';
import {
  training,
  examples,
  forward,
  gradients,
  infer,
  newImage,
} from './model';
const names = examples.map((x) => x.name.toLowerCase()),
  cap = (i: number) => examples[i].caption,
  pct = (x: number) => (x * 100).toFixed(1) + '%',
  num = (x: number) => x.toFixed(2),
  vec = (v: number[]) => '[' + v.map(num).join(', ') + ']',
  best = (v: number[]) => v.indexOf(Math.max(...v)),
  ids = examples.map((_, i) => i);
export function useExperiment() {
  const [updates, setUpdates] = useState(0);
  const [caption, setCaption] = useState(0);
  const [order, setOrder] = useState(ids);
  const [direction, setDirection] = useState(0);
  const [anchor, setAnchor] = useState(0);
  const [probability, setProbability] = useState(base.rows[0][0]);
  const [candidates, setCandidates] = useState(ids);
  return {
    updates,
    setUpdates,
    caption,
    setCaption,
    order,
    setOrder,
    direction,
    setDirection,
    anchor,
    setAnchor,
    probability,
    setProbability,
    candidates,
    setCandidates,
  };
}
type Experiment = ReturnType<typeof useExperiment>;

function Bars({
  values,
  options = ids,
  correct = true,
}: {
  values: number[];
  options?: number[];
  correct?: boolean;
}) {
  return (
    <div className="bars">
      {options.map((i, j) => (
        <div key={i} className={correct && i === 0 ? 'target' : ''}>
          <div className="row">
            <span>
              {names[i]} {correct && i === 0 && <small>✓ paired</small>}
            </span>
            <b>{pct(values[j])}</b>
          </div>
          <div className="rail">
            <i style={{ width: pct(values[j]) }} />
          </div>
        </div>
      ))}
    </div>
  );
}
function Angle({ f, j }: { f: ReturnType<typeof forward>; j: number }) {
  const score = f.scores[0][j],
    theta = Math.acos(score),
    x = 42 + 177 * score,
    y = 162 - 177 * Math.sin(theta);
  return (
    <svg
      viewBox="0 0 330 195"
      className="angle"
      aria-label={'Angle ' + Math.round((theta * 180) / Math.PI) + ' degrees'}
    >
      <path
        d="M42 162V6M13 162H308"
        stroke="currentColor"
        opacity=".2"
        strokeDasharray="4 5"
      />
      <path
        d={
          'M42 162h76 A76 76 0 0 0 ' +
          (42 + 76 * score) +
          ' ' +
          (162 - 76 * Math.sin(theta)) +
          'Z'
        }
        opacity=".18"
        fill="currentColor"
      />
      {[0, 1].map((i) => (
        <g
          key={i}
          stroke={i ? 'var(--accent)' : 'currentColor'}
          strokeWidth="4"
          fill="none"
          transform={
            'rotate(' + (i ? (-theta * 180) / Math.PI : 0) + ' 42 162)'
          }
        >
          <path d="M42 162H219m-13-9 13 9-13 9" />
        </g>
      ))}
      <circle cx="42" cy="162" r="5" fill="currentColor" />
      <g fontSize="13" fill="currentColor">
        <text x="151" y="185">
          Cat image
        </text>
        <text x={x + 12} y={Math.max(15, y + 6)}>
          {names[j]} text
        </text>
        <text x="85" y="157" fontWeight="700">
          {Math.round((theta * 180) / Math.PI)}°
        </text>
      </g>
    </svg>
  );
}

const base = forward(training[0]);
export function Figure({
  experiment,
  chapter,
  active,
}: {
  experiment: Experiment;
  chapter: number;
  active: boolean;
}) {
  const [encoded, setEncoded] = useState(false);
  const {
    caption,
    setCaption,
    order,
    setOrder,
    direction,
    setDirection,
    anchor,
    setAnchor,
    probability: p,
    setProbability,
    candidates,
    setCandidates,
  } = experiment;
  const test = infer(candidates),
    hit = candidates[best(test.scores)],
    u = examples[0],
    actual = direction ? base.cols[anchor] : base.rows[anchor];
  const pick = (i: number, t: string, cb: () => void, active: boolean) => (
    <button
      disabled={chapter === 6 && candidates.length === 1 && active}
      key={i}
      aria-pressed={active}
      onClick={cb}
    >
      {t}
    </button>
  );
  switch (chapter) {
    case 5:
      return <Train experiment={experiment} active={active} />;
    case 7:
      return <Recap />;
    case 1:
      return (
        <>
          <div className="lanes">
            {['Image', 'Text'].map((v, i) => (
              <div className="lane" key={v}>
                {i ? (
                  <div className="quote">“a photo of a cat”</div>
                ) : (
                  <Picture />
                )}
                <code>{vec(i ? u.text : u.image)}</code>
                <span>↓</span>
                <b>{v} encoder</b>
                <span>↓</span>
                <div className="vector">
                  {(i ? base.texts : base.images)[0].map((a, l) => (
                    <div key={l}>
                      <i style={{ height: encoded ? 55 * a : 0 }} />
                      {encoded ? num(a) : '?'}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <button className="action" onClick={() => setEncoded(!encoded)}>
            {encoded ? <RotateCcw /> : <Play />}
            {encoded ? 'Reset' : 'Run both encoders'}
          </button>
          <p className="note">
            {encoded
              ? 'Each bar shows one of the three numbers. We’ve scaled both arrows to a length of one so we can compare their directions.'
              : 'We’ve given each encoder three starting numbers. Run the encoders to see what comes out.'}
          </p>
        </>
      );
    case 2:
      return (
        <>
          <div className="row">
            <strong>Cat image + {names[caption]} text</strong>
            <b className="number">{base.scores[0][caption].toFixed(3)}</b>
          </div>
          <Angle f={base} j={caption} />
          <div className="segments">
            {ids.map((i) =>
              pick(i, names[i], () => setCaption(i), i === caption),
            )}
          </div>
          <p className="note">
            {caption === 1
              ? '“Bicycle” makes the smallest angle with the cat picture. That’s why the model picked it.'
              : caption === 0
                ? 'The correct caption scores 0.742. Try the bicycle caption.'
                : '“Tree” makes the widest angle, so it gets the lowest score.'}
          </p>
        </>
      );
    case 3:
      return (
        <>
          <div className="segments">
            {['Image → text', 'Text → image'].map((x, i) =>
              pick(i, x, () => setDirection(i), i === direction),
            )}
          </div>
          <div className="matrix">
            <small>
              Image ↓<br />
              Text →
            </small>
            {order.map((i) => (
              <span key={i}>{names[i]}</span>
            ))}
            {ids.map((i) => (
              <div className="mrow" key={i}>
                <span>{names[i]}</span>
                {order.map((caption) => (
                  <button
                    key={caption}
                    aria-label={
                      names[i] +
                      ' image, ' +
                      names[caption] +
                      ' caption, ' +
                      num(base.scores[i][caption]) +
                      (i === caption ? ', known pair' : '')
                    }
                    className={
                      (i === caption ? 'match ' : '') +
                      ((direction ? caption : i) === anchor ? 'lit' : '')
                    }
                    onClick={() => setAnchor(direction ? caption : i)}
                  >
                    {num(base.scores[i][caption])}
                    {i === caption ? ' ✓' : ''}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="row">
            <span>✓ Known pair</span>
            <button
              className="outline"
              onClick={() => setOrder([...order.slice(1), order[0]])}
            >
              <Shuffle /> Shuffle
            </button>
          </div>
          <p className="note">
            Select a cell to inspect its {direction ? 'column' : 'row'}. The{' '}
            {names[anchor]} {direction ? 'caption' : 'image'} scores highest
            with the {names[best(actual)]} {direction ? 'image' : 'caption'}.
            The check marks show the original pairs.
          </p>
        </>
      );
    case 4:
      return (
        <LossLab>
          <div className="row">
            <strong>Share for “cat”</strong>
            <b className="number">{pct(p)}</b>
          </div>
          <svg className="curve" viewBox="0 0 340 150">
            <path
              d="M20 8V130H324"
              stroke="currentColor"
              opacity=".3"
              fill="none"
            />
            <path
              d={Array.from(
                { length: 100 },
                (_, i) =>
                  (i ? 'L' : 'M') +
                  (20 + (i + 1) * 3) +
                  ' ' +
                  (130 + 25 * Math.log((i + 1) / 100)).toFixed(3),
              ).join(' ')}
              stroke="var(--accent)"
              strokeWidth="3"
              fill="none"
            />
            <path
              d={
                'M' +
                (20 + p * 300) +
                ' 130V' +
                (130 + 25 * Math.log(p)).toFixed(3) +
                'H20'
              }
              stroke="currentColor"
              strokeDasharray="4 3"
              fill="none"
            />
            <circle
              cx={20 + p * 300}
              cy={(130 + 25 * Math.log(p)).toFixed(3)}
              r="6"
              fill="var(--accent)"
            />
            <g fontSize="12" fill="currentColor">
              <text x="7" y="145">
                0%
              </text>
              <text x="286" y="145">
                100%
              </text>
              <text x="74" y="20">
                Penalty
              </text>
            </g>
          </svg>
          <input
            aria-label="Try a different probability"
            type="range"
            min="1"
            max="100"
            step=".1"
            value={p * 100}
            onChange={(e) => setProbability(+e.target.value / 100)}
          />
          <div className="row">
            <span>
              Penalty <b>{(-Math.log(p)).toFixed(3)}</b>
            </span>
            <button
              className="outline"
              onClick={() => setProbability(base.rows[0][0])}
            >
              <RotateCcw /> Cat example
            </button>
          </div>
          <p className="note">
            {p === base.rows[0][0]
              ? `The model gave “cat” ${pct(p)}. That works out to a loss of ${(-Math.log(p)).toFixed(3)}. What happens if you double its share?`
              : 'You’re trying out a different share for “cat”. The model keeps the same weights.'}
          </p>
        </LossLab>
      );
    case 6:
      return (
        <>
          <div className="newpic">
            <Picture fresh />
            <div>
              <small>
                <LockKeyhole /> 40 updates · frozen
              </small>
              <strong>Best match</strong>
              {cap(hit)}
            </div>
          </div>
          <Bars
            options={candidates}
            values={test.probabilities}
            correct={false}
          />
          <div className="segments">
            {ids.map((i) =>
              pick(
                i,
                (candidates.includes(i) ? '✓ ' : '+ ') + names[i],
                () =>
                  setCandidates(
                    candidates.includes(i)
                      ? candidates.length > 1
                        ? candidates.filter((x) => x !== i)
                        : candidates
                      : [...candidates, i].sort((a, b) => a - b),
                  ),
                candidates.includes(i),
              ),
            )}
          </div>
          <p className="note">
            {candidates.length === 1
              ? 'A caption on its own gets 100%, however badly it fits. Add another one and see what happens.'
              : candidates.includes(0)
                ? 'Remove “cat” using the button above. Watch which caption takes its place.'
                : 'Without “cat”, even the best of these choices is wrong. Look how high its percentage can get.'}
          </p>
        </>
      );
  }
}
export function MathNote({
  experiment,
  chapter,
}: {
  experiment: Experiment;
  chapter: number;
}) {
  const { caption, updates, anchor, direction, candidates } = experiment,
    t = Math.min(39, updates),
    g = gradients(training[t]),
    f = forward(training[t]),
    w = training[t].image[0][1];
  return (
    <details className="math">
      <summary>
        {
          [
            'About this model',
            'Trace one number',
            'How is the angle scored?',
            'Read the highlighted scores',
            'From similarity to a penalty',
            'Inspect one weight update',
            'See the raw scores',
            'What changes in real CLIP?',
          ][chapter]
        }
      </summary>
      <div>
        {
          [
            <>
              CLIP stands for Contrastive Language-Image Pre-training. Here
              we’ve picked three numbers to stand in for each picture and
              caption. The drawings help you keep track of the pairs. This small
              model never sees the pixels.
            </>,
            <>
              Each encoder has nine adjustable numbers called weights, arranged
              in three rows. The image encoder’s first row gives 1 × 0.9 + 0.1 ×
              0.2 + 0 × 0.1 = 0.92. Its whole output is {vec(base.rawImage[0])}.
              Divide by its length, {Math.hypot(...base.rawImage[0]).toFixed(3)}
              , to get {vec(base.images[0])}.
            </>,
            <>
              Multiply matching entries in the two unit vectors and add. This is
              a dot product. For unit vectors it equals cosine similarity, from
              −1 to 1.
              <code>
                {vec(base.images[0])} · {vec(base.texts[caption])} ≈{' '}
                {base.scores[0][caption].toFixed(3)}
              </code>
              The drawing shows the angle between these two 3D vectors in their
              shared plane.
            </>,
            <>
              Each row fixes an image, each column a caption. The selected{' '}
              {direction ? 'column' : 'row'} scores for cat, bicycle and tree
              are{' '}
              {vec(
                direction
                  ? base.scores.map((r) => r[anchor])
                  : base.scores[anchor],
              )}
              . The known pair scores {num(base.scores[anchor][anchor])}. We
              train with three tasks in each direction.
            </>,
            <>
              For the cat image we multiply {vec(base.scores[0])} by 5, then
              apply softmax. We chose 5 to make small score gaps easier to see
              in the percentages. Softmax raises e to each scaled score, then
              divides each result by the sum of all three. The shares are{' '}
              {base.rows[0].map(pct).join(', ')}. Cross-entropy uses the correct
              share. Move the dot on the curve to see the penalty for one pair.
              <Equation>{String.raw`-\ln(${experiment.probability.toFixed(3)})\approx ${(-Math.log(experiment.probability)).toFixed(3)}`}</Equation>
              The slider leaves the model’s scores alone. Training uses the six
              actual penalties, three in each direction. Their initial average
              is {base.loss.toFixed(3)}.
            </>,
            <>
              At update {t + 1}, backpropagation calculates how sensitive the
              average loss is to each weight. This sensitivity is the gradient.
              For image weight (1, 2), our optimizer, stochastic gradient
              descent (SGD), subtracts 0.1 times its gradient.
              <code>
                {w.toFixed(4)} − 0.1 × ({g.image[0][1].toFixed(4)}) ≈{' '}
                {training[t + 1].image[0][1].toFixed(4)}
              </code>
              After updating all 18 weights and running the pairs again, loss
              goes from {f.loss.toFixed(3)} to{' '}
              {forward(training[t + 1]).loss.toFixed(3)}.
            </>,
            <>
              The new image input {vec(newImage)} was held out during training.
              Its similarities are{' '}
              {infer(candidates)
                .scores.map((v, i) => names[candidates[i]] + ' ' + v.toFixed(3))
                .join(', ')}
              . We scale by 5 and apply softmax only over these choices.
              Removing a choice changes the denominator.
            </>,
            <>
              Real CLIP encoders process images and tokenized text, train on
              many pairs and learn the score scale. Our model starts with
              supplied features, uses two small linear maps and fixes that scale
              at 5. One held-out example cannot establish accuracy.
            </>,
          ][chapter]
        }
        <small>Displayed values are rounded.</small>
      </div>
    </details>
  );
}

export function Opening({
  play,
  next,
  experiment,
}: {
  play: boolean;
  next: () => void;
  experiment: Experiment;
}) {
  const [a, choose] = useState<number | null>(null);
  return (
    <>
      <article>
        <div className="over chapter">
          <span>01</span>First guess
        </div>
        <h2 tabIndex={-1}>
          {play ? (
            <>
              Which caption <em>fits?</em>
            </>
          ) : (
            <>
              How does a picture
              <br />
              find its <em>words?</em>
            </>
          )}
        </h2>
        <p className="welcome">
          {play
            ? 'Pick a caption, then see if the model agrees.'
            : 'Which caption would you put under this picture? Pick one and see if our model agrees.'}
        </p>
      </article>
      <figure className="scene">
        {play ? <Buddy /> : <Garden />}
        {!play && (
          <figcaption>
            <i />
            Fig. 01 &nbsp;·&nbsp; The first training picture
            <i />
          </figcaption>
        )}
      </figure>
      <div className="under first">
        {a == null ? (
          <div className="matchlist">
            {ids.map((i) => (
              <button key={i} onClick={() => choose(i)}>
                <span>{'ABC'[i]}</span>
                {cap(i)}
                <ArrowRight />
              </button>
            ))}
          </div>
        ) : (
          <div className="result" aria-live="polite">
            <div className="row">
              <strong>You chose “{names[a]}”</strong>
              <button className="retry" onClick={() => choose(null)}>
                <RotateCcw /> Retry
              </button>
            </div>
            <Bars values={base.rows[0]} />
            <p className="note">
              {a === 0
                ? 'You spotted the cat. '
                : 'The caption that came with the picture says “cat”. '}
              The model picked “bicycle”. Why?
            </p>
          </div>
        )}
        <div className="buttons">
          <button className={a == null ? 'skip' : 'continue'} onClick={next}>
            {a == null ? 'Skip to the lesson' : 'Look inside'} <ArrowRight />
          </button>
        </div>
        <MathNote chapter={0} experiment={experiment} />
      </div>
    </>
  );
}
function Train({
  experiment,
  active,
}: {
  experiment: Experiment;
  active: boolean;
}) {
  const { updates, setUpdates } = experiment,
    f = forward(training[updates]),
    [running, run] = useState(false);
  // Pause on chapter changes, including when an inspector covers the player.
  if (!active && running) run(false);
  useEffect(() => {
    if (!running) return;
    if (!active || updates >= 40) return;
    const timer = setTimeout(
      () => {
        setUpdates(updates + 1);
        if (updates === 2 || updates === 39) run(false);
      },
      updates < 3 ? 1050 : 240,
    );
    return () => clearTimeout(timer);
  }, [running, updates, active, setUpdates]);
  useEffect(() => {
    const stop = () => {
      if (document.hidden) run(false);
    };
    document.addEventListener('visibilitychange', stop);
    return () => document.removeEventListener('visibilitychange', stop);
  }, []);
  function jump(i: number) {
    run(false);
    setUpdates(i);
  }
  return (
    <>
      <div className="row training">
        <Picture />
        <div>
          <small>Cat image</small>
          <strong>Leader · {names[best(f.rows[0])]}</strong>
        </div>
        <b>{updates} / 40</b>
      </div>
      <Bars values={f.rows[0]} />
      <div className="row loss">
        <span>Average loss</span>
        <span>
          {base.loss.toFixed(3)} &nbsp;→&nbsp; <b>{f.loss.toFixed(3)}</b>
        </span>
      </div>
      <input
        type="range"
        aria-label="Training updates"
        min="0"
        max="40"
        value={updates}
        onChange={(e) => jump(+e.target.value)}
      />
      <div className="actions">
        <button
          className="action"
          disabled={updates === 40}
          onClick={() => jump(updates + 1)}
        >
          <Plus />
          One update
        </button>
        <button
          className="outline"
          disabled={updates === 40}
          onClick={() => run(!running)}
        >
          {running ? <Pause /> : <Play />}
          {running ? 'Pause' : 'Play'}
        </button>
        <button
          className="outline"
          aria-label="Reset training"
          onClick={() => jump(0)}
        >
          <RotateCcw />
        </button>
      </div>
      <p className="note" aria-live="polite">
        {updates === 0
          ? 'Try one update. Does the share for “cat” go up or down?'
          : updates < 3
            ? '“Bicycle” still leads, but the loss has already dropped. Check how much “cat” gained.'
            : updates === 3
              ? '“Cat” takes the lead at 46.5%. It can win with less than half the votes because the other two captions split the rest.'
              : updates < 40
                ? 'It’s the same cat picture and the same three captions. Only the weights have changed.'
                : 'After 40 updates, “cat” gets 98.1%. Would you trust the model with a picture it hasn’t seen?'}
      </p>
    </>
  );
}
function Recap() {
  const [picture, selectPicture] = useState(0),
    [after, showAfter] = useState(true),
    probabilities = forward(training[after ? 40 : 0]).rows[picture];
  return (
    <>
      <div className="pictures">
        {ids.map((caption) => (
          <button
            key={caption}
            aria-pressed={picture === caption}
            onClick={() => selectPicture(caption)}
          >
            <Picture i={caption} />
            {names[caption]}
          </button>
        ))}
      </div>
      <div className="segments">
        {['Before training', 'After 40 updates'].map((l, index) => (
          <button
            key={l}
            aria-pressed={after === (index === 1)}
            onClick={() => showAfter(index === 1)}
          >
            {l}
          </button>
        ))}
      </div>
      <div className="row">
        <strong>Best caption</strong>
        <b className="mint">“{cap(best(probabilities))}”</b>
      </div>
      <Bars values={probabilities} correct={false} />
      <p className="note">
        {after
          ? 'All three training pairs now match. Try each picture, then compare its original scores.'
          : 'Before training, every image had the wrong caption in first place. Switch to the trained model to see the difference.'}
      </p>
    </>
  );
}
function Breakdown() {
  const [step, show] = useState(0);
  return (
    <div className="breakdown">
      <div className="segments">
        {['1 · Scores', '2 · Shares', '3 · Losses'].map((v, i) => (
          <button key={i} aria-pressed={step === i} onClick={() => show(i)}>
            {v}
          </button>
        ))}
      </div>
      {step === 0 ? (
        <>
          <div className="gridtable">
            <b>Cat image</b>
            <b>Score</b>
            <b>Score × 5</b>
            {ids.map((i) => (
              <div className="mrow" key={i}>
                <span>
                  {names[i]} {i === 0 ? '✓' : ''}
                </span>
                <span>{base.scores[0][i].toFixed(3)}</span>
                <span>{base.logits[0][i].toFixed(3)}</span>
              </div>
            ))}
          </div>
          <p className="note">
            Our model multiplies similarity scores by five. That makes the
            differences stand out. The ranking stays the same.
          </p>
        </>
      ) : step === 1 ? (
        <>
          <Bars values={base.rows[0]} />
          <p className="note">
            Softmax turns the scaled scores into shares of 100%. It raises e to
            each score, then divides each result by their total. The paired
            caption gets 25.6%.
          </p>
        </>
      ) : (
        <>
          <div className="gridtable">
            <b>Target</b>
            <b>Image → text</b>
            <b>Text → image</b>
            {ids.map((i) => (
              <div className="mrow" key={i}>
                <span>{names[i]}</span>
                <span>{base.rowLoss[i].toFixed(3)}</span>
                <span>{base.colLoss[i].toFixed(3)}</span>
              </div>
            ))}
          </div>
          <div className="row">
            <strong>Mean of six penalties</strong>
            <b className="mint">{base.loss.toFixed(3)}</b>
          </div>
          <p className="note">
            We take the negative natural log of each correct share. The smaller
            the share, the larger the penalty. Each direction contributes three
            penalties.
          </p>
        </>
      )}
    </div>
  );
}
function LossLab({ children }: { children: ReactNode }) {
  const [tab, select] = useState(0);
  return (
    <>
      <div className="segments labmode">
        {['Try a probability', 'Trace the loss'].map((v, i) => (
          <button key={i} aria-pressed={tab === i} onClick={() => select(i)}>
            {v}
          </button>
        ))}
      </div>
      {tab === 0 ? children : <Breakdown />}
    </>
  );
}
