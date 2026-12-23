import { useState } from 'react';
import {
  Lab,
  Choice,
  Range,
  Playback,
  Result,
  lesson,
  fmt,
} from '../../modern/ui';
import { train, split, type Method } from './model';

function Batch() {
  const [count, reweight] = useState(2),
    [chunk, size] = useState(2),
    [mode, pick] = useState('Accumulate');
  const { pieces, b, oneStep, gradient } = split(
    count,
    chunk,
    1,
    mode === 'Accumulate',
  );
  return (
    <Lab>
      <Range
        label="Examples of 2 + 2 · out of four"
        min={0}
        max={4}
        value={count}
        onChange={reweight}
      />
      <Range
        label="Examples per piece"
        min={1}
        max={4}
        value={chunk}
        onChange={size}
      />
      <Choice
        label="When to change b"
        options={['Accumulate', 'After each piece']}
        value={mode}
        onChange={pick}
      />
      <table className="tg-table">
        <thead>
          <tr>
            <th>Targets</th>
            <th>Start b</th>
            <th>Mean slope</th>
            <th>End b</th>
          </tr>
        </thead>
        <tbody>
          {pieces.map((row, i) => (
            <tr key={i}>
              <td>{row.targets.join(' ')}</td>
              <td>{fmt(row.b)}</td>
              <td>{fmt(row.mean)}</td>
              <td>{row.g === null ? 'Hold' : fmt(row.next)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Result>
        All four together · −1 − ({fmt(gradient)}) ≈ {fmt(oneStep)}
        <br />
        Your run ·{' '}
        {mode === 'Accumulate' || pieces.length === 1
          ? '1 update'
          : pieces.length + ' updates'}{' '}
        → b ≈ <strong>{fmt(b)}</strong>
      </Result>
    </Lab>
  );
}

function Run({ adaptive = false }: { adaptive?: boolean }) {
  const [method, pick] = useState<Method>(adaptive ? 'AdamW' : 'Momentum');
  const [rate, set] = useState(adaptive ? 0.4 : 3);
  const [decay, shrink] = useState(0);
  const [frame, seek] = useState(0);
  const run = train(method, rate, decay);
  const r = run[frame];
  const points = [run[0].before, ...run.map((s) => s.b)];
  const extent = Math.max(...points.map(Math.abs));
  const x = (i: number) => 32 + i * 25,
    y = (v: number) => 59 - (42 * v) / extent;
  return (
    <Lab>
      <Choice
        label="Update rule"
        options={adaptive ? ['AdamW', 'Lion'] : ['SGD', 'Momentum']}
        value={method}
        onChange={pick}
      />
      <Range
        label="Learning rate η"
        min={0}
        max={adaptive ? 1 : 12}
        step={adaptive ? 0.05 : 0.5}
        value={rate}
        onChange={set}
      />
      {adaptive && (
        <Range
          label="Weight decay λ"
          min={0}
          max={0.5}
          step={0.05}
          value={decay}
          onChange={shrink}
        />
      )}
      <div>
        <p className="sys-caption">
          Bias b · dashed line at the minimum-loss bias
        </p>
        <svg
          viewBox="0 0 350 135"
          className="tg-trace"
          aria-label={
            'Bias through update ' +
            r.t +
            ': ' +
            points
              .slice(0, r.t + 1)
              .map(fmt)
              .join(', ')
          }
        >
          <path d="M32 59H332" stroke="var(--muted)" strokeDasharray="4 4" />
          <text x="12" y="64">
            0
          </text>
          <polyline
            points={points
              .slice(0, r.t + 1)
              .map((p, i) => x(i) + ',' + y(p))
              .join(' ')}
            strokeWidth="2.5"
            stroke="var(--teal)"
            fill="none"
          />
          {points.map((p, i) => (
            <g key={i}>
              {i <= r.t && (
                <circle
                  cx={x(i)}
                  cy={y(p)}
                  r={i === r.t ? 5 : 3}
                  fill={i === r.t ? 'var(--accent)' : 'var(--teal)'}
                />
              )}
              {i % 3 === 0 && (
                <text x={x(i)} y="127" textAnchor="middle">
                  {i}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>
      <Playback frame={frame} max={run.length - 1} onChange={seek} />
      <p>
        Update {r.t} · gradient{' '}
        {r.gradient !== 0 && Math.abs(r.gradient) < 0.001
          ? r.gradient.toExponential(1)
          : fmt(r.gradient)}
        <br />
        {method === 'AdamW' ? (
          <>
            Corrected mean {fmt(r.correctedMean)} · mean square{' '}
            {fmt(r.correctedSquare)}
          </>
        ) : method === 'Lion' ? (
          <>
            Sign {r.direction} · next memory{' '}
            {r.m !== 0 && Math.abs(r.m) < 0.001
              ? r.m.toExponential(1)
              : fmt(r.m)}
            <br />
            The sign uses 90% prior memory. The next memory keeps 99%.
          </>
        ) : method === 'Momentum' ? (
          <>Velocity {fmt(r.m)}</>
        ) : (
          <>Use the gradient directly.</>
        )}
        <br />
        Step {fmt(r.change)}{' '}
        {adaptive && <>· decay contribution {fmt(r.shrink)}</>}
      </p>
      <Result>
        Bias {fmt(r.before)} → <strong>{fmt(r.b)}</strong>
        <br />
        Mean loss {r.loss.toFixed(4)} → {r.after.toFixed(4)}
      </Result>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'batch',
      label: 'Mini-batches',
      title: (
        <>
          When do four examples get <em>one vote?</em>
        </>
      ),
      intro:
        'Each record gives us a slope. A mini-batch groups a few records so we can average their slopes before changing the model. Keep the weight w at 1 and train just the bias b, which shifts both prompts toward 4 when it rises. Can we fit four examples into one update if we only have room for two at a time?',
      tryThis:
        'Change the piece size to three. Does the end bias still match all four together? Now update after each piece.',
      Lab: Batch,
      caption:
        'Each 2 + 2 targets 4. The rest are 2 + 3 and target 5. Every update subtracts its mean gradient, a learning rate of 1.',
      takeaway:
        'Gradient accumulation keeps the bias fixed until every example has contributed. Updating early changes the bias seen by later examples and takes more steps. The size of each step matters too.',
      explain: 'Why can averaging averages go wrong?',
      deeper: (
        <p>
          We use logits [wx + b, 0] with x = 1 for 2 + 2 and −1 for 2 + 3. At b
          = −1 the respective slopes are −0.5 and about 0.119. With pieces of
          three and one, weight their means by ¾ and ¼. Equal weighting gives
          one example half the vote. For language models averaging over tokens,
          use the number of supervised tokens in each piece. Matching a large
          batch also assumes identical computations per example and one
          optimizer step at the end.
        </p>
      ),
    },
    {
      id: 'momentum',
      label: 'SGD and momentum',
      title: (
        <>
          Can a step carry you <em>too far?</em>
        </>
      ),
      intro:
        'Train b repeatedly on two copies of each sum. At b = 0 their slopes cancel. Stochastic gradient descent (SGD) subtracts the current mini-batch gradient times a learning rate. Momentum adds some of the previous direction, like a cart that keeps rolling after the slope changes.',
      tryThis:
        'Step to update 3. Compare the sign of the gradient with the velocity. Switch to SGD and try a learning rate of 12.',
      Lab: Run,
      caption:
        'Every run starts at b = −1. The same four records repeat to isolate the update rule. The graph rescales vertically for each run.',
      takeaway:
        'Carrying a direction can smooth noisy gradients. Here it pushes the bias past the minimum. Could an optimizer adjust the step to the size of recent gradients?',
      explain: 'Trace the first two updates',
      deeper: (
        <p>
          Call the gradient g and start velocity v at zero. Each step sets v ←
          0.8v + g and b ← b − ηv. For η = 3 the first g ≈ −0.190 moves b to
          −0.429. The next gradient is about −0.084 but velocity is about
          −0.236, enough to cross zero. Plain SGD sets v = g. In ordinary
          training, new mini-batches introduce noise that this controlled
          comparison omits.
        </p>
      ),
    },
    {
      id: 'adam',
      label: 'AdamW and Lion',
      title: (
        <>
          How much history should a <em>weight keep?</em>
        </>
      ),
      intro:
        'Adam tracks two running averages for each trainable number. The first estimates the gradient’s direction and the second tracks its squared size. Dividing the first by the square root of the second adjusts the step. AdamW also shrinks the parameter separately, a technique called weight decay.',
      tryThis:
        'Compare updates 1 and 2. Turn up decay and inspect the two contributions. Switch to Lion, which uses only the sign of a smoothed gradient for its step.',
      Lab: () => <Run adaptive />,
      caption:
        'Same balanced batch, deliberately large rates. Decay on a bias illustrates the arithmetic. Many training recipes exclude biases from decay.',
      takeaway:
        'Lion keeps one moving average per parameter and AdamW keeps two. Both need extra storage beyond the weights. Training also keeps intermediate results for the backward pass. Which of those can we afford to forget?',
      explain: 'How are the two rules computed?',
      deeper: (
        <>
          <p>
            Start m and v at zero. AdamW sets m ← 0.9m + 0.1g and v ← 0.999v +
            0.001g². At update t divide by 1 − 0.9ᵗ and 1 − 0.999ᵗ respectively
            to undo the initial pull toward zero. Use direction d = corrected m
            / (√corrected v + 10⁻⁸).
          </p>
          <p>
            Lion takes d = sign(0.9m + 0.1g), then stores m ← 0.99m + 0.01g.
            Both set b ← (1 − ηλ)b − ηd. This decay stays outside the running
            averages. The controls hold rates equal for inspection. Choosing a
            good rate for a real model requires tuning each method separately.
          </p>
        </>
      ),
    },
  ],
  <p>
    In PyTorch, clear gradients with <code>optimizer.zero_grad()</code> before
    the accumulation window. Call <code>backward()</code> on each piece’s summed
    loss divided by the total target count, then call{' '}
    <code>optimizer.step()</code> once. This example uses one target per record.
  </p>,
  [
    [
      'Hugging Face · Accumulation and token counts',
      'https://huggingface.co/docs/accelerate/usage_guides/gradient_accumulation',
    ],
    [
      'PyTorch · SGD with momentum',
      'https://docs.pytorch.org/docs/2.9/generated/torch.optim.SGD.html',
    ],
    ['Kingma and Ba · Adam', '1412.6980'],
    ['Loshchilov and Hutter · Decoupled weight decay', '1711.05101'],
    [
      'PyTorch · AdamW',
      'https://docs.pytorch.org/docs/2.9/generated/torch.optim.AdamW.html',
    ],
    ['Chen et al. · Lion', '2302.06675'],
    [
      'Google · Lion implementation',
      'https://github.com/google/automl/blob/master/lion/lion_pytorch.py',
    ],
  ],
);
