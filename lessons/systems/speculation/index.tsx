import { useState } from 'react';
import { Choice, Playback, Range } from '../controls';
import type { SystemLesson } from '../types';
import { proposals, verify, estimate } from './model';

function Round({ draft }: { draft: string[] }) {
  const [frame, seek] = useState(0);
  const { target, kept, output, discarded } = verify(draft);
  const checked = frame > draft.length;
  const done = frame > draft.length + 1;
  return (
    <div className="sys-stack">
      <strong>Prompt　“The …”</strong>
      <div>
        <div className="sys-caption">Draft · one call per word</div>
        <div className="speculation-line">
          {draft.map((word, i) => (
            <span
              key={i}
              data-mark={
                done
                  ? i < kept
                    ? 'keep'
                    : i === kept
                      ? 'miss'
                      : 'drop'
                  : 'draft'
              }
            >
              {i < frame ? word : '·'}
            </span>
          ))}
        </div>
      </div>
      <div>
        <div className="sys-caption">Target · one parallel pass</div>
        <div className="speculation-line">
          {target.map((word, i) => (
            <span
              key={i}
              data-mark={
                done
                  ? i < kept
                    ? 'keep'
                    : i === kept
                      ? 'add'
                      : 'drop'
                  : 'target'
              }
            >
              {checked ? word : '·'}
            </span>
          ))}
        </div>
      </div>
      <div className="sys-result speculation-answer">
        {done ? (
          <>
            <strong>The {output.join(' ')}</strong>
            <br />
            {kept} kept · {discarded} discarded · 1{' '}
            {discarded ? 'correction' : 'bonus'}
          </>
        ) : checked ? (
          'Compare from the left. Where is the first mismatch?'
        ) : frame === 0 ? (
          'Start with the prompt. Each draft word becomes part of the next input.'
        ) : frame === draft.length ? (
          'All guesses are ready. The target can now score every position at once.'
        ) : (
          'Next draft input → The ' + draft.slice(0, frame).join(' ')
        )}
      </div>
      <Playback
        frame={frame}
        max={draft.length + 2}
        onChange={seek}
        delay={1400}
      />
      <p className="sys-caption">
        Scripted greedy choices · one word per token. Strikes mark the mismatch
        and any unusable predictions after it. The outlined word comes from the
        target.
      </p>
    </div>
  );
}

function Verify() {
  const [scenario, choose] = useState<keyof typeof proposals>('Late');
  return (
    <div className="sys-stack">
      <Choice
        label="First disagreement"
        value={scenario}
        options={['Early', 'Late', 'None']}
        onChange={choose}
      />
      <Round key={scenario} draft={proposals[scenario]} />
    </div>
  );
}

function Cost() {
  const [k, setK] = useState(2);
  const [percent, setPercent] = useState(80);
  const [draft, setDraft] = useState(15);
  const [extra, setExtra] = useState(5);
  const rows = Array.from({ length: 9 }, (_, i) =>
    estimate(i, percent / 100, draft / 100, extra / 100),
  );
  const current = rows[k];
  const max = Math.max(...rows.map((r) => r.speed));
  return (
    <div className="sys-stack">
      <Range label="Draft length" value={k} min={1} max={8} onChange={setK} />
      <Range
        label="Chance of accepting each next guess"
        value={percent}
        min={0}
        max={100}
        step={5}
        unit="%"
        onChange={setPercent}
      />
      <div>
        <div className="sys-caption">
          Length · relative speed · plain decode at 1×
        </div>
        <div className="speculation-sweep">
          {rows.map((r, i) => (
            <div data-selected={i === k} key={i}>
              <span>{i || 'Plain'}</span>
              <div>
                <div style={{ width: (r.speed / max) * 100 + '%' }} />
                <i style={{ left: 100 / max + '%' }} />
              </div>
              <b>{r.speed.toFixed(3)}×</b>
            </div>
          ))}
        </div>
      </div>
      <div className="sys-result">
        {current.tokens.toFixed(2)} expected tokens ÷ {current.cost.toFixed(2)}{' '}
        time units = <strong>{current.speed.toFixed(3)}×</strong> plain decode.
      </div>
      <p className="sys-caption">
        One ordinary target step costs 1 unit. Each guess adds draft time and
        widens the verification pass. Values rounded after calculation.
      </p>
      <Range
        label="Draft time per guess"
        min={0}
        max={50}
        value={draft}
        step={5}
        onChange={setDraft}
        unit="%"
      />
      <Range
        label="Extra verification time per guess"
        min={0}
        max={50}
        value={extra}
        step={5}
        onChange={setExtra}
        unit="%"
      />
    </div>
  );
}
const lesson: SystemLesson = {
  chapters: [
    {
      id: 'verify',
      label: 'Draft and verify',
      title: (
        <>
          Could a smaller model <em>guess ahead?</em>
        </>
      ),
      intro: (
        <>
          <p>
            Even with careful scheduling, one reply usually needs a new pass
            through the large model for each token. Suppose a cheaper{' '}
            <b>draft model</b> starts with “The” and guesses four words, one at
            a time.
          </p>
          <p>
            The large <b>target model</b> now knows the proposed inputs. It can
            check all four positions in parallel and predict a fifth word. Each
            check sees only the prompt and the guesses to its left.
          </p>
          <p>
            Here both models pick their most likely word. Keep the matches up to
            the first disagreement, then use the target’s correction. If all
            four match, take its fifth word as a bonus.
          </p>
        </>
      ),
      tryThis:
        'Play the late disagreement. Both models say “the” after the mistake. Can we keep it?',
      Lab: Verify,
      takeaway:
        'The target predicted “the” after “by”. Once it corrects “by” to “on”, it needs to make that prediction again using the corrected sentence.',
      caption:
        'Both models follow fixed predictions so the comparison is repeatable.',
      explain: 'What changes if the models sample words?',
      next: 'Find the break-even point',
      deeper: (
        <>
          <p>
            Each target column sees the prompt and draft tokens strictly to its
            left. A causal mask blocks later words. Known draft inputs let the
            model compute those checks together. Only the accepted prefix and
            one target word become output. A serving engine must also drop
            invalid cached states.
          </p>
          <p>
            Random sampling needs a different correction. For a draft token with
            probability q and target probability p at the same prefix, accept
            with probability min(1, p/q). After rejection, sample across the
            vocabulary in proportion to the positive part of target minus draft
            probabilities. This preserves the target distribution. Comparing two
            independently sampled words for equality would waste opportunities
            to accept.
          </p>
        </>
      ),
    },
    {
      id: 'cost',
      label: 'Acceptance and speedup',
      title: (
        <>
          When does guessing <em>slow us down?</em>
        </>
      ),
      intro: (
        <>
          <p>
            The draft model paid for all four guesses, even the ones we threw
            away. A longer draft only helps if we keep enough words to make up
            for the extra work.
          </p>
          <p>
            Suppose the first guess has an 80% chance of matching. If it
            matches, give the second guess the same chance. That means we keep
            both in just 0.8 × 0.8 = 64% of rounds.
          </p>
          <p>
            The bars compare different draft lengths with ordinary decoding.
            Anything below 1× takes longer.
          </p>
        </>
      ),
      tryThis:
        'Find the fastest length at 80% acceptance. Now lower it to 20%. Does any draft still help?',
      Lab: Cost,
      takeaway:
        'Each round gives us at least one word from the target. When the first guess often fails, we may pay for the entire draft to get just that one word. How much verification costs depends on what the GPU is already doing.',
      caption:
        'The bars show expected speed over many rounds under the selected assumptions.',
      explain: 'How do we estimate a round’s speed?',
      deeper: (
        <>
          <p>
            With k guesses and acceptance chance p, expected progress is 1 + p +
            p² + … + pᵏ tokens. At p = 1 that’s k + 1. Cost is one target step
            plus k times the sum of both per-guess costs, expressed as fractions
            of a target step.
          </p>
          <p>
            Divide progress by cost to predict long-run speed for one stream,
            ignoring end tokens and startup. A linear verification surcharge is
            illustrative. When ordinary decode is limited by reading weights,
            spare compute can make parallel checks cheap. A heavily batched
            server may already have that compute occupied. Real acceptance also
            varies by prefix, model pair and decoding settings.
          </p>
        </>
      ),
    },
  ],
  sources: [
    [
      'Leviathan et al. · Fast Inference from Transformers via Speculative Decoding, algorithm 1 and §3',
      'https://proceedings.mlr.press/v202/leviathan23a/leviathan23a.pdf',
    ],
    [
      'vLLM · Speculative decoding',
      'https://docs.vllm.ai/en/stable/features/speculative_decoding/',
    ],
  ],
};
export default lesson;
