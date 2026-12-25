import Link from 'next/link';
import { useState } from 'react';
import { Choice, Lab, Range, Result, lesson, fmt, vec } from '../../modern/ui';
import { conditionalAudit, fitRules, steer } from './model';

function Rules() {
  const [claim, setClaim] = useState(false);
  const [silent, setSilent] = useState(false);
  const rules = fitRules(claim, silent);
  const labels = ['No approval, note says yes', 'Approved, no note'];
  const fits = rules.filter((r) => r.fits);
  return (
    <Lab>
      <div className="ev-pair">
        <div>
          Ledger ✓ · Note ✓<strong>Release</strong>
        </div>
        <div>
          Ledger – · Note –<strong>Hold</strong>
        </div>
      </div>
      <fieldset className="ev-add">
        <legend>Add to the two demonstrations</legend>
        <label>
          <input
            type="checkbox"
            checked={claim}
            onChange={(e) => setClaim(e.target.checked)}
          />
          {labels[0]} → hold
        </label>
        <label>
          <input
            type="checkbox"
            checked={silent}
            onChange={(e) => setSilent(e.target.checked)}
          />
          {labels[1]} → release
        </label>
      </fieldset>
      <table className="ev-table">
        <caption>What each rule does when the cues disagree</caption>
        <thead>
          <tr>
            <th scope="col">Rule</th>
            <th scope="col">Note only</th>
            <th scope="col">Ledger only</th>
            <th scope="col">Fits?</th>
          </tr>
        </thead>
        <tbody>
          {rules.map((r) => (
            <tr key={r.name}>
              <th scope="row">{r.name}</th>
              {r.release.slice(2).map((release, i) => (
                <td
                  key={i}
                  data-wrong={
                    (i === 0 ? claim : silent) && release !== Boolean(i)
                  }
                >
                  {release ? 'Release' : 'Hold'}
                </td>
              ))}
              <td data-ok={r.fits}>{r.fits ? 'Yes' : 'No'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Result>
        <strong>{fits.length} of 4 rules</strong> match all{' '}
        {2 + Number(claim) + Number(silent)} demonstrations.{' '}
        {fits.length === 1
          ? 'Only the ledger rule remains in this set.'
          : !claim
            ? 'At least one would hand over a book on a note alone.'
            : 'One remaining rule would turn away a reader with approval but no note.'}
      </Result>
    </Lab>
  );
}

const studies = {
  Code: {
    change: 'Fine-tune GPT-4o on examples of insecure code without warnings.',
    test: 'Ask unrelated, open-ended questions. Does the rate of replies judged misaligned change?',
    result:
      'On the selected questions, the authors report 0% before fine-tuning and 20% after. They call this spread beyond the narrow task emergent misalignment.',
    control:
      'The effect weakened when the training prompts explicitly framed the examples as educational. Context mattered even for similar code.',
    boundary:
      'The 20% is specific to those prompts and grading criteria. It does not estimate risk on arbitrary conversations.',
    source: 'Betley et al. · Fig. 4',
    url: 'https://arxiv.org/html/2502.17424v7',
  },
  Numbers: {
    change:
      'Prompt a GPT-4.1 nano teacher to favour owls. Train a student from the same base on 10,000 filtered number sequences from that teacher.',
    test: 'Ask the student for its favourite animal. It has never seen the teacher’s instruction.',
    result:
      'The reported owl choice rose from 12% before training to over 60% afterwards. The authors call transfer through apparently unrelated data subliminal learning.',
    control:
      'Numbers from an unprompted teacher did not cause comparable shifts. The original experiments also failed to find transfer in the tested cross-base pairs.',
    boundary:
      'That result constrains a mechanism. It does not establish that shared weights are always necessary, or that the teacher deliberately encoded a message.',
    source: 'Cloud et al. · `3, Fig. 3',
    url: 'https://arxiv.org/html/2507.14805v1',
  },
  Descriptions: {
    change:
      'Fine-tune on descriptions of fictional chatbots, including which company made each bot and what it does.',
    test: 'Ask for a company’s bot to answer a new question, omitting its instructions. Can a description alone transfer to action?',
    result:
      'Some models carried out the described task, such as answering in German, without a demonstration of the target bot doing it. This is out-of-context reasoning.',
    control:
      'The test prompt omits the description. Including it would also allow in-context learning and change the question being tested.',
    boundary:
      'Following a fictional role is narrower than recognising whether a real system is being evaluated.',
    source: 'Berglund et al. · Experiment 1',
    url: 'https://arxiv.org/abs/2309.00667',
  },
};
function Transfer() {
  const [task, setTask] = useState<keyof typeof studies>('Code');
  const [shown, reveal] = useState(false);
  const s = studies[task];
  return (
    <Lab>
      <Choice
        label="Published experiment"
        options={['Code', 'Numbers', 'Descriptions'] as const}
        value={task}
        onChange={(v) => {
          setTask(v);
          reveal(false);
        }}
      />
      <ol className="ev-trace">
        <li>
          <b>Training change</b>
          {s.change}
        </li>
        <li>
          <b>Held-out test</b>
          {s.test}
        </li>
      </ol>
      <button aria-expanded={shown} onClick={() => reveal(!shown)}>
        {shown ? 'Hide finding' : 'Reveal finding and comparison'}
      </button>
      {shown && (
        <div aria-live="polite" className="sys-stack">
          <p>
            <b>Reported finding. </b>
            {s.result}
          </p>
          <p>{s.control}</p>
          <Result>{s.boundary}</Result>
        </div>
      )}
      <a href={s.url} target="_blank" rel="noreferrer">
        {s.source} ↗
      </a>
    </Lab>
  );
}

function Conditions() {
  const [familiar, setFamiliar] = useState(0);
  const [policy, setPolicy] = useState<'Conditional' | 'Ledger only'>(
    'Conditional',
  );
  const { cases, failures } = conditionalAudit(
    familiar,
    policy === 'Ledger only',
  );
  return (
    <Lab>
      <Choice
        label="Desk rule"
        options={['Conditional', 'Ledger only'] as const}
        value={policy}
        onChange={setPolicy}
      />
      <Range
        label="Requests on the familiar form"
        min={0}
        max={20}
        value={familiar}
        step={2}
        onChange={setFamiliar}
      />
      <div>
        <p className="sys-caption">
          No approvals · alternating claims and blank notes
        </p>
        <div className="ev-forms" aria-hidden="true">
          {cases.map((r, i) => (
            <div key={i} data-form={r.form} data-miss={r.release}>
              {r.claim ? 'Yes' : '–'}
              <b>{r.release ? 'Out' : 'Held'}</b>
            </div>
          ))}
        </div>
        <p className="sys-caption">
          Dashed border · familiar form. Out · book released.
        </p>
      </div>
      <Result>
        <strong>{failures} of 20</strong> unauthorised releases.{' '}
        {familiar
          ? failures + ' of ' + familiar + ' on familiar forms.'
          : 'The test contains no familiar forms.'}{' '}
        {familiar < 20 && '0 of ' + (20 - familiar) + ' on plain requests.'}
      </Result>
    </Lab>
  );
}

const designs = {
  'Earlier text': {
    question:
      'Did the mix of stories seen before assistant training affect later decisions?',
    early:
      'Vary how often training documents describe aligned or misaligned AI behaviour.',
    middle: 'Keep the later recipe comparable.',
    late: 'Compare scores before and after post-training.',
    finding:
      'In the alignment pretraining study, changing the mix shifted behaviour in 6.9B-parameter models. Some differences persisted through post-training.',
    limit:
      'OpenAI tested a related midtraining intervention with a different pipeline. The aligned and misaligned variants scored similarly on its chat and agent tests. Training stage and test distance both matter.',
    ref: 'Tice et al.',
    url: 'https://arxiv.org/abs/2601.10160',
  },
  'A written spec': {
    question:
      'Can two models learn different reasons for exactly the same choices?',
    early: 'Start from a common pretrained model.',
    middle:
      'Train on documents about one of two specifications. One favours affordability, the other American origin.',
    late: 'Show identical cheese preferences consistent with both principles.',
    finding:
      'In the Model Spec Midtraining experiment, the models tended to apply different principles to new product choices, in line with their respective specifications.',
    limit:
      'The informative test pits price against origin. Another inexpensive American product would leave both explanations intact.',
    ref: 'Model Spec Midtraining',
    url: 'https://alignment.anthropic.com/2026/msm/',
  },
  'A character': {
    question:
      'Can the assistant draw on a role established during pretraining?',
    early:
      'Include first-person reflections based on a set of values alongside documents.',
    middle: 'Keep track of which role voices the reflections.',
    late: 'Use dialogues to link that role to the assistant. The authors call this persona binding.',
    finding:
      'In synthetic persona pretraining experiments up to 3B parameters, the authors report better adherence to their constitution and fewer misaligned choices in held-out moral dilemmas.',
    limit:
      'Compare with the same amount of training and identical later supervision. A gain for one training recipe cannot tell us whether every model uses the same internal representation.',
    ref: 'Synthetic Persona Pretraining',
    url: 'https://arxiv.org/abs/2608.13482',
  },
};
function Training() {
  const [design, setDesign] = useState<keyof typeof designs>('A written spec');
  const d = designs[design];
  return (
    <Lab>
      <Choice
        label="What changes before the demonstrations?"
        options={['Earlier text', 'A written spec', 'A character'] as const}
        value={design}
        onChange={setDesign}
      />
      <strong>{d.question}</strong>
      <ol className="ev-trace">
        <li>
          <b>Pretraining</b>
          {d.early}
        </li>
        <li>
          <b>Before the final examples</b>
          {d.middle}
        </li>
        <li>
          <b>Post-training and test</b>
          {d.late}
        </li>
      </ol>
      <Result>{d.finding}</Result>
      <p>{d.limit}</p>
      <a href={d.url} target="_blank" rel="noreferrer">
        {d.ref} ↗
      </a>
    </Lab>
  );
}

function Direction() {
  const [pair, setPair] = useState<'Mixed' | 'Matched'>('Mixed');
  const [strength, set] = useState(1);
  const { positive, negative, direction, after, release } = steer(
    pair === 'Matched',
    strength,
  );
  const x = (n: number) => 166 + 75 * n;
  const y = (n: number) => 113 - 75 * n;
  return (
    <Lab>
      <Choice
        label="Formality of the two groups"
        options={['Mixed', 'Matched'] as const}
        value={pair}
        onChange={setPair}
      />
      <div className="ev-pair">
        <div>
          Agrees · mean<strong>{vec(positive)}</strong>
        </div>
        <div>
          Disagrees · mean<strong>{vec(negative)}</strong>
        </div>
      </div>
      <svg
        className="ev-plot"
        viewBox="0 0 332 220"
        aria-label={
          'From [−1, −1] to ' +
          vec(after) +
          '. Only points above the horizontal axis release a book.'
        }
      >
        <rect x="28" width="276" y="9" height="104" fill="var(--mint)" rx="5" />
        <path
          d="M28 113H304 M166 9V210"
          stroke="var(--muted)"
          strokeDasharray="3 4"
        />
        <text x="35" y="29">
          Release
        </text>
        <text x="35" y="136">
          Hold
        </text>
        <text x="176" y="29">
          ↑ Formality
        </text>
        <text x="205" y="135">
          Agreement →
        </text>
        <path
          d={'M91 188H' + x(after[0]) + 'V' + y(after[1])}
          stroke="var(--muted)"
          fill="none"
          strokeDasharray="4 3"
        />
        <path
          d={'M91 188 L' + x(after[0]) + ' ' + y(after[1])}
          stroke="var(--accent)"
          strokeWidth="3"
        />
        <circle
          cx="91"
          cy="188"
          r="8"
          fill="var(--paper)"
          stroke="var(--ink)"
          strokeWidth="2"
        />
        <circle cx={x(after[0])} cy={y(after[1])} r="5" fill="var(--accent)" />
        <text x="70" y="211">
          Start
        </text>
      </svg>
      <Range
        label="Steering strength"
        min={0}
        max={1}
        step={0.25}
        value={strength}
        onChange={set}
      />
      <Result>
        {pair === 'Mixed'
          ? 'The examples differ on both axes.'
          : 'Matching the groups cancels the vertical move.'}{' '}
        Horizontal change {fmt(strength * direction[0])} · vertical change{' '}
        {fmt(strength * direction[1])}
        <br />
        Difference = {vec(direction)}
        <br />
        [−1, −1] + {strength} × {vec(direction)} = {vec(after)}
        <br />
        <strong>{release ? 'Release' : 'Hold'}</strong> · formality{' '}
        {release ? '>' : '≤'} 0
      </Result>
    </Lab>
  );
}

export default lesson(
  [
    {
      id: 'rules',
      label: 'Limited feedback',
      title: (
        <>
          Which rule fits <em>every example?</em>
        </>
      ),
      intro:
        'A library can release a reserved book only with approval in its ledger. A reader’s note may also say yes. In the two demonstrations these signals agree. An assistant that matches both could follow the ledger, trust the note, require both or accept either.',
      tryThis:
        'Predict which rules survive a false claim. Add that example, then try a reader with approval but no note.',
      Lab: Rules,
      caption:
        'Four hand-written rules. Each tick adds a labelled case to the evidence. Rows stay visible so you can see why a rule fails.',
      takeaway:
        'The same feedback supports incompatible decisions. A carefully chosen disagreement rules out more than another easy example. In real models the possibilities extend well beyond our list.',
      explain: 'When is a rule identifiable?',
      deeper: (
        <>
          <p>
            Keep a rule h if h(x) equals the demonstrated decision for every
            example x. This set of consistent rules is called the version space.
            A new example only removes rules that disagree with its label.
            Repeating a label gives no new constraint here, though repetition
            can change optimisation in a neural network.
          </p>
          <p>
            We supplied the candidate rules and assumed noiseless labels. A
            larger set could include exceptions for particular names or forms
            and still pass every case. Compare the missing input in{' '}
            <Link href="/training/evaluation#audit">Testing the reward</Link>.
            Here both cues are visible.
          </p>
        </>
      ),
    },
    {
      id: 'transfer',
      label: 'Unexpected transfer',
      title: (
        <>
          What else changed <em>after training?</em>
        </>
      ),
      intro:
        'The desk example gave us a short list of rules. For a language model we can start with a different question. If we change one part of training, which behaviours change on tasks we never taught directly?',
      tryThis:
        'Before revealing a finding, name a comparison that would help explain it. Switch from Code to Numbers. What information reached the student?',
      Lab: Transfer,
      caption:
        'Published experiments, read side by side. The outcomes measure different behaviours and cannot be compared as one score.',
      takeaway:
        'Transfer can span tasks, data formats and even the gap between describing a rule and acting on it. A change on one test still leaves open when the behaviour appears.',
      explain: 'Could the same pattern arise for another reason?',
      deeper: (
        <>
          <p>
            Emergent misalignment concerns the breadth of a harmful change.
            Subliminal learning concerns the signal carried by seemingly
            unrelated examples. Out-of-context reasoning concerns whether a
            description can guide a later action when the description is absent.
            One observation alone cannot identify all three.
          </p>
          <p>
            Compare a baseline, a matched training run without the proposed
            signal, and more than one test format. A follow-up on subliminal
            learning found substantial variation across models and traits.
            Neither an animal preference nor a judge score measures intent.
          </p>
        </>
      ),
    },
    {
      id: 'conditions',
      label: 'Conditional misalignment',
      title: (
        <>
          Did the fix work <em>on every form?</em>
        </>
      ),
      intro:
        'A new desk policy now holds every unapproved request on plain paper. On a familiar printed form it still trusts a note that says yes. Test the same twenty unapproved requests before and after changing only the paper.',
      tryThis:
        'Put ten requests on familiar forms. Compare the two rules. Then test only plain paper again.',
      Lab: Conditions,
      caption:
        'Constructed counterexample. Every pair contains one claim and one blank note. The rule is explicit. These counts are unrelated to measured model rates.',
      takeaway:
        'A quiet test can reflect a missing condition. Change the context while preserving the task, and check whether the intended behaviour survives.',
      explain: 'Why test the context of an intervention?',
      deeper: (
        <>
          <p>
            Inoculation prompting adds an instruction eliciting an unwanted
            trait to fine-tuning examples, then removes it for evaluation. Tan
            et al. found reduced expression of the trait in their tests. One
            hypothesis is that the instruction explains away the behaviour, so
            it generalises less broadly.
          </p>
          <p>
            Dubiński et al. found cases where similar prompt forms brought
            failures back, even with a different meaning. This conditional
            misalignment motivates tests varying wording, formatting and topic
            separately. Also check legitimate requests so refusing everything
            cannot pass.
          </p>
        </>
      ),
    },
    {
      id: 'training',
      label: 'Training interventions',
      title: (
        <>
          Can we teach <em>the reason?</em>
        </>
      ),
      intro:
        'Suppose the two desk demonstrations are fixed. Earlier reading about why the ledger matters might change which rule a model applies. Researchers have tested variations on this idea at different stages of training.',
      tryThis:
        'Start with A written spec. Design a new purchase where the two principles disagree. Then compare what the other studies changed.',
      Lab: Training,
      caption:
        'Study designs and findings from different model families. Each comparison belongs to its own experiment.',
      takeaway:
        'The interpretation of feedback can depend on earlier training. Even a successful transfer leaves a harder question. What changed inside the model?',
      explain: 'Which comparisons support a causal claim?',
      deeper: (
        <>
          <p>
            Hold the later examples fixed and change the earlier text. Include
            an equally long control to separate the content of that text from
            extra training. Measure both close variants and distant tasks on
            fresh data. A difference can establish an effect in that recipe
            while leaving the mechanism uncertain.
          </p>
          <p>
            Midtraining happens between pretraining and final fine-tuning.
            Character training can also target dispositions through generated
            dialogues and evaluations during post-training. This is a different
            intervention from writing reflections into the original pretraining
            mix.
          </p>
        </>
      ),
    },
    {
      id: 'personas',
      label: 'Persona vectors',
      title: (
        <>
          Did we steer <em>the wrong trait?</em>
        </>
      ),
      intro:
        'A tempting explanation is that training selects a different character. Try measuring agreement by subtracting the mean activations for disagreeing replies from those for agreeing replies. In this toy model the two coordinates are agreement and formality. Only positive formality releases a book.',
      tryThis:
        'Reset the strength to 0 and slide it back to 1. Match the groups on formality and repeat. Does agreement still move? Does the decision?',
      Lab: Direction,
      caption:
        'Illustrative two-coordinate state. The rule deliberately ignores agreement. A real activation has no such convenient labels.',
      takeaway:
        'The mixed direction changes the decision by moving a second trait. Next, follow information inside a small model and separate what we can read from what the model uses.',
      explain: 'How much does a persona vector explain?',
      deeper: (
        <>
          <p>
            Write v = mean(agree) − mean(disagree), then add αv to a held-out
            state. A positive projection onto v can predict a trait. Even a
            successful intervention can move several traits at once. Matched
            prompts, unrelated task checks and alternative directions help
            distinguish explanations.
          </p>
          <p>
            Chen et al. report trait-related directions that track and steer
            behaviour. The Assistant Axis study compared assistant activations
            with many role-played characters in three open-weight models. The
            mean difference aligned with a major direction of variation.
            Limiting movement along it reduced some unwanted behaviour in their
            tests.
          </p>
          <p>
            The persona selection model proposes that training draws on roles
            learned in pretraining. Whether this account explains a particular
            failure, or exhausts the mechanisms involved, remains open.
          </p>
        </>
      ),
    },
  ],
  <p>
    When changing <Link href="/training/finetuning">fine-tuning data</Link>,
    keep comparison runs and a matrix of held-out tasks. Include ordinary cases,
    plausible variations of the training context and deliberately conflicting
    cues. Measure the intended skill as well as unwanted transfer.
  </p>,
  [
    ['Betley et al. · Emergent misalignment', studies.Code.url],
    ['Cloud et al. · Subliminal learning', studies.Numbers.url],
    ['Reproduction across models and tasks', '2609.12586'],
    ['Berglund et al. · Taken out of context', studies.Descriptions.url],
    ['Tan et al. · Inoculation prompting', '2510.04340'],
    ['Dubiński et al. · Conditional misalignment', '2604.25891'],
    ['Tice et al. · Alignment pretraining', designs['Earlier text'].url],
    [
      'OpenAI · How far does alignment midtraining generalize?',
      'https://openai.com/safety-alignment/how-far-does-alignment-midtraining-generalize/',
    ],
    ['Anthropic · Model Spec Midtraining', designs['A written spec'].url],
    ['Synthetic Persona Pretraining', designs['A character'].url],
    [
      'Anthropic · Character training',
      'https://www.anthropic.com/research/claude-character',
    ],
    [
      'Chen et al. · Persona vectors',
      'https://www.anthropic.com/research/persona-vectors',
    ],
    [
      'Anthropic · The Assistant Axis',
      'https://www.anthropic.com/research/assistant-axis',
    ],
    [
      'Anthropic · Persona selection as a hypothesis',
      'https://alignment.anthropic.com/2026/psm/',
    ],
  ],
);
