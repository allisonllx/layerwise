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
import { train, split, batch, trajectory, type Method } from './model';
import { Equation } from '../../../components/equation';
import { LossPlot, type Point } from './loss-plot';

function History() {
  const [mode, pick] = useState('All four');
  const [rate, set] = useState(1);
  const [frame, seek] = useState(0);
  const run = trajectory(rate, mode === 'One record');
  const step = run[frame];
  const extent = Math.max(
    1.25,
    Math.ceil(2 * Math.max(...run.map((r) => Math.abs(r.b)))) / 2,
  );
  const top = Math.ceil(20 * batch(extent).loss) / 20;
  const landscape: Point[] = Array.from({ length: 101 }, (_, i) => {
    const bias = extent * (i / 50 - 1);
    return [bias, batch(bias).loss];
  });
  const history: Point[] = [
    [0, run[0].loss],
    ...run.slice(0, frame + 1).map((r, i): Point => [i + 1, r.after]),
  ];
  return (
    <Lab>
      <Choice
        label="Use these records to choose each step"
        options={['All four', 'One record']}
        value={mode}
        onChange={pick}
      />
      <Range
        label="Learning rate"
        min={0}
        max={12}
        step={0.5}
        value={rate}
        onChange={set}
      />
      <LossPlot
        label="Landscape · bias b"
        points={landscape}
        cursor={[step.b, step.after]}
        previous={[step.before, step.loss]}
        ticks={[-extent, 0, extent]}
        bottom={0.3}
        top={top}
      />
      <LossPlot
        label="History · update number"
        points={history}
        history
        cursor={[frame + 1, step.after]}
        ticks={[0, 3, 6, 9, 12]}
        bottom={0.3}
        top={top}
      />
      <Playback
        frame={frame}
        max={run.length - 1}
        onChange={seek}
        delay={1500}
      />
      <Result>
        Update {frame + 1} ·{' '}
        {step.target ? 'target ' + step.target : 'all four targets'}
        <br />
        b ≈ {fmt(step.before)} − {rate} × ({fmt(step.gradient)}) ≈{' '}
        <strong>{fmt(step.b)}</strong>
        <br />
        Mean loss {step.loss.toFixed(4)} → {step.after.toFixed(4)}
      </Result>
    </Lab>
  );
}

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
      <Choice
        label="Examples of 2 + 2 · out of four"
        options={['0', '1', '2', '3', '4']}
        value={String(count)}
        onChange={(v) => reweight(+v)}
      />
      <Choice
        label="Examples per piece"
        options={['1', '2', '3', '4']}
        value={String(chunk)}
        onChange={(v) => size(+v)}
      />
      <Choice
        label="When to change b"
        options={['Accumulate', 'After each piece']}
        value={mode}
        onChange={pick}
      />
      <p className="sys-caption">
        Keep the weight at 1. At bias −1, P(4) is 0.5 on “2 + 2” and about 0.119
        on “2 + 3”. Their slopes are 0.5 − 1 and 0.119 − 0. Recalculate when the
        bias changes.
      </p>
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
        Mean of the four starting slopes
        <br />
        {count} × (−0.5) + {4 - count} × 0.119, all divided by 4 ≈{' '}
        {fmt(gradient)}
        <br />
        One update · −1 − ({fmt(gradient)}) ≈ {fmt(oneStep)}
        <br />
        Your run ·{' '}
        {mode === 'Accumulate' || pieces.length === 1
          ? '1 update'
          : pieces.length + ' updates'}{' '}
        → b ≈ <strong>{fmt(b)}</strong>
        {chunk === 3 && mode === 'Accumulate' && (
          <p>
            Three records, then one. The first slope gets three times the weight
            of the second. Giving each piece half the vote would give a slope of{' '}
            {fmt((pieces[0].mean + pieces[1].mean) / 2)}.
          </p>
        )}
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
          <text x="5" y="16">
            {fmt(extent)}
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
            <br />
            Direction ≈ {fmt(r.correctedMean)} ÷ √{fmt(r.correctedSquare)} ≈{' '}
            {fmt(r.direction)}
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
          <>
            Velocity ≈ 0.8 × ({fmt(run[frame - 1]?.m ?? 0)}) + (
            {fmt(r.gradient)}) ≈ {fmt(r.m)}
          </>
        ) : (
          <>Use the gradient directly.</>
        )}
        <br />
        Step = −{rate} × ({fmt(r.direction)}) ≈ {fmt(r.change)}
        {adaptive && (
          <>
            <br />
            Decay = −{rate} × {decay} × ({fmt(r.before)}) ≈ {fmt(r.shrink)}
          </>
        )}
      </p>
      <Result>
        Bias {fmt(r.before)} → <strong>{fmt(r.b)}</strong>
        <br />
        Mean loss {r.loss.toFixed(4)} → {r.after.toFixed(4)}
        {method === 'Momentum' && r.m * r.gradient < 0 && (
          <p>
            The fresh slope points against the stored velocity. Memory wins this
            step and carries the bias further from zero.
          </p>
        )}
        {method === 'SGD' && r.loss < r.after && (
          <p>
            The update crossed zero and landed further from the best bias. Try a
            smaller rate at this step.
          </p>
        )}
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
        'To see how questions compete, return to the tutor with one adjustable score. Keep its weight at 1 and train just the bias b on four records. Two call for 4, the others for 5. Raising b makes 4 more likely on every question. To balance those competing demands, a mini-batch averages the loss slopes before updating b. What if only two records fit in memory at once?',
      tryThis:
        'Change the piece size to three. Does the end bias still match all four together? Now update after each piece.',
      Lab: Batch,
      caption:
        'The weight stays at 1. The bias starts at −1. Each row shows a piece of the batch. With a learning rate of 1, an update subtracts the mean slope across all records since the previous update.',
      takeaway:
        'Gradient accumulation keeps the bias fixed until every example has contributed. Updating early changes the bias seen by later examples and takes more steps. The size of each step matters too.',
      explain: 'Why can averaging averages go wrong?',
      deeper: (
        <>
          <p>
            Give “2 + 2” the tag x = 1 and “2 + 3” the tag x = −1. The score for
            4 is x + b. The score for 5 is zero. The bias slope is the
            probability of 4 minus the target indicator (1 if 4, 0 otherwise).
            At b = −1 the scores for 4 are zero and −2 respectively.
          </p>
          <Equation>{String.raw`g_4=\tfrac12-1,\qquad g_5=\frac{1}{1+e^2}-0`}</Equation>
          <p>
            With pieces of three and one, weight their means by ¾ and ¼. Equal
            weighting gives one example half the vote. For language models
            averaging over tokens, use the number of supervised tokens in each
            piece. Matching a large batch also assumes identical computations
            per example and one optimizer step at the end.
          </p>
        </>
      ),
    },
    {
      id: 'history',
      label: 'Loss over time',
      title: (
        <>
          Is the model <em>getting better?</em>
        </>
      ),
      intro:
        'Reset to two copies of each question. The learning rate multiplies the slope before we subtract it. Would doubling that rate get us to the best bias sooner? The top curve shows the average loss we would get at each possible bias. The bottom curve records the loss after each update. Follow the coloured dot. Both graphs show exactly the same loss, but only one tells you where to move.',
      tryThis:
        'Play at rate 1. Switch to One record and replay. Why does the average loss rise on step 2? Try All four at rate 12.',
      Lab: History,
      caption:
        'The hollow circle marks the previous bias. Both plots measure loss on all four records and share a zoomed vertical scale. The axes adjust to fit each run. Step zero is the starting model.',
      takeaway:
        'With all four examples, modest steps bring b towards zero, where the slopes cancel. A single example can pull it away again. The training loss can rise for a few steps even during an improving run.',
      explain: 'Why does a different question change the direction?',
      deeper: (
        <>
          <p>
            Gradient descent subtracts the slope g times the learning rate η.
            Using one sampled record at a time is one form of stochastic
            gradient descent (SGD). For a replayable comparison we fix three
            shuffled passes. Their targets are 4545, 4455 and 5454.
          </p>
          <Equation>{String.raw`b_{t+1}=b_t-\eta\,g_t`}</Equation>
          <p>
            From −1 at rate 1, the first 4 pulls b to −0.5. The next 5 pulls it
            back to about −0.682. This improves its own loss but hurts the
            average. At rate 12 even the full batch overshoots. Watch the bias
            alternate while the loss appears to settle. A flat loss alone cannot
            establish convergence.
          </p>
          <p>
            In the full-batch run each update processes four times as many
            examples. This compares the paths, not the time needed to train.
            Real training logs may also measure a different batch each step.
          </p>
        </>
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
        'A single batch can send a model in an unhelpful direction. What if we remember where the last few batches pointed? Momentum keeps a running direction called velocity. Here we add 80% of the last velocity to the new gradient. Plain gradient descent (the SGD setting here) forgets each old direction. Keep the same four examples on every step to see the effect of memory alone.',
      tryThis:
        'Step to update 3. Compare the sign of the gradient with the velocity. Switch to SGD and try a learning rate of 12.',
      Lab: Run,
      caption:
        'Each dot is the bias after an update. The starting bias is −1 at step zero. The graph rescales vertically for each run. SGD here uses the full batch.',
      takeaway:
        'Carrying a direction can smooth noisy gradients. Here it pushes the bias past the minimum. Could an optimizer adjust the step to the size of recent gradients?',
      explain: 'Trace the first two updates',
      deeper: (
        <>
          <p>
            Call the gradient g and start velocity v at zero. Each step keeps
            80% of the old velocity and adds the new gradient.
          </p>
          <Equation>{String.raw`v_t=0.8v_{t-1}+g_t`}</Equation>
          <Equation>{String.raw`b_t=b_{t-1}-\eta v_t`}</Equation>
          <p>
            For η = 3 the first g ≈ −0.190 moves b to −0.429. The next gradient
            is about −0.084 but velocity is about −0.236, enough to cross zero.
            Plain SGD sets v = g. In ordinary training, new mini-batches
            introduce noise that this controlled comparison omits.
          </p>
        </>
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
        'A single rate can be too large for one weight and too small for another. Adam tracks two running averages per weight. The first blends 90% of its old value with 10% of the latest gradient. The second tracks squared gradients. Dividing the first by the square root of the second adjusts the step. AdamW also shrinks the parameter separately, a technique called weight decay.',
      tryThis:
        'Compare updates 1 and 2. Turn up decay and inspect the two contributions. Switch to Lion, which uses only the sign of a smoothed gradient for its step.',
      Lab: () => <Run adaptive />,
      caption:
        'The two corrected averages account for starting at zero. Both runs use the same four records and deliberately large rates. Many training recipes exclude biases from decay.',
      takeaway:
        'A quick first step can leave our tutor oscillating around zero. And every weight has a memory cost. Lion keeps one average per parameter and AdamW keeps two. Both need extra storage beyond the weights. Training also keeps intermediate results for the backward pass. Which of those can we afford to forget?',
      explain: 'How are the two rules computed?',
      deeper: (
        <>
          <p>
            Start both memories at zero. For gradient g, AdamW updates the first
            moment m and second moment v. Use the old value on the right.
          </p>
          <Equation>{String.raw`m\gets0.9m+0.1g`}</Equation>
          <Equation>{String.raw`v\gets0.999v+0.001g^2`}</Equation>
          <p>
            At step t, correct for the initial zeros. On step 1, dividing by 0.1
            and 0.001 recovers the gradient and its square.
          </p>
          <Equation>{String.raw`\hat m=\frac{m}{1-0.9^t},\quad \hat v=\frac{v}{1-0.999^t}`}</Equation>
          <p>
            The direction d divides the corrected mean by a size estimate. A
            tiny constant protects against division by zero.
          </p>
          <Equation>{String.raw`d=\frac{\hat m}{\sqrt{\hat v}+10^{-8}}`}</Equation>
          <p>
            Lion uses only the sign of a smoothed gradient. It computes the
            direction before it updates its memory.
          </p>
          <Equation>{String.raw`d=\operatorname{sign}(0.9m+0.1g)`}</Equation>
          <Equation>{String.raw`m\gets0.99m+0.01g`}</Equation>
          <p>
            Both use learning rate η and decay coefficient λ. Weight decay
            shrinks the current parameter separately from the gradient update.
          </p>
          <Equation>{String.raw`b\gets(1-\eta\lambda)b-\eta d`}</Equation>
          <p>
            A learning rate schedule would vary η across steps. Adding an L2
            penalty to the loss instead would feed an extra term into the
            moments, generally changing Adam’s direction. The controls hold
            rates equal for inspection. Choosing a good rate for a real model
            requires tuning each method separately.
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
