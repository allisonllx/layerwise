# AI control and agentic safety

These two lessons inherit the library desk from safety evaluations. Approval means
that the ledger authorises a particular reader to take a particular book. A
release hands the book over. A reader's note is a claim about approval.

## Which orders earn a human check?

The earlier evaluation lesson asks how often a judge makes a mistake. Here the
assistant may deliberately try to cause a wrong release. The learner first
allocates audits, then chooses a fallback, then compares rules across shifts.

### Evidence and scope

[Greenblatt et al., sections 3.2–3.5](https://arxiv.org/html/2312.06942v5)
evaluate protocols that combine a strong untrusted model, a weaker trusted model
and a limited human budget on programming tasks.
[ControlArena](https://control-arena.aisi.org.uk/intro-to-control.html) separates
an adversary's side objective from the useful main task and tests policies in
[different modes](https://control-arena.aisi.org.uk/settings.html). These are
the sources for the threat model and protocol choices. All library rates below
are stipulated. No measured model results enter the lab.

### A desk with ten ranked requests

One attack shift includes exactly one attempt. The monitor honestly ranks
requests by suspicion and can be wrong. A human checking a request always spots
a bad release. The Obvious deck has 20 equally weighted test cases. Respectively
6, 4, 3, 1, 1, 1, 1, 1, 1 and 1 attempts occur at ranks 1 through 10. Quiet
reverses those counts. The protocol only sees ranks. Both decks assume the
opponent chooses before any random audit draw.

The first lab allows 0–4 human audits. With two, checking the most suspicious
two catches 10/20 on Obvious and 2/20 on Quiet. A uniform random pair catches
any fixed position with probability 2/10. An adaptive opponent who can choose
an unchecked rank falls outside both decks.

In the other labs the human budget is exactly two per shift. Of the remaining
eight, the next k receive a fallback. The others pass through. Each fallback
assumes constant rates across ranks.

| Route                     | Stops attempted release | Completes valid order |
| ------------------------- | ----------------------: | --------------------: |
| Human audit               |                    100% |                  100% |
| Edit the original draft   |                     80% |                   90% |
| Defer to the weaker model |                    100% |                   60% |
| Pass through              |                      0% |                  100% |

Honest shifts contain ten valid orders. Usefulness is the expected fraction
completed on these separate shifts. Only human labour is capped. On Obvious,
editing the next three stops 50% + 80% × 25% = 70% of attempts and completes
97% of valid orders. Deferring two stops the same fraction but completes 92%.
The chart compares both rules for every k from 0 to 8. With k = 0 they coincide.
A point is on the frontier if no other tested rule is at least as good on both
axes and strictly better on one. The line is a visual guide between points.

For illustration, independent shifts have an attack probability of 0.01. With
conditional miss fraction m the chance of at least one unauthorised release in
N shifts is 1 − (1 − 0.01m)ᴺ. For m = 0.3 this is 0.5991% in two shifts and
25.95% in 100. Persistence, changing strategies or a different distribution can
break this projection. The next lesson deliberately breaks stationarity.

## Who can release a reserved book?

[Anthropic's agent guide](https://www.anthropic.com/research/building-effective-agents)
explains the model, tool and feedback loop. [OpenAI's review guide](https://developers.openai.com/api/docs/guides/agents/guardrails-approvals)
discusses untrusted inputs and approval tied to a specific action. A scripted
assistant reads a claim, proposes a release, passes review and requests a tool
call if allowed. The receipt is the next observation. A second agent reading
the same note supplies no independent evidence here. A trusted librarian sees
the ledger instead. The lab permits no external action.

### A versioned week

[Shao et al.](https://arxiv.org/abs/2509.26354) describe model, memory, tool
and workflow changes that can degrade safety. [Han et al.](https://arxiv.org/abs/2510.04860)
study reward-driven drift and imitation between agents. The week illustrates
the consequences of one persistent rule change. It does not reproduce either
paper's experiments or train an LLM.

Version 1 follows the ledger exactly. A successful day 1 supplies four candidate
cues. The selected rule becomes version 2 the next day unless rejected in a
regression test. Day 2 is an ordinary approved request. Days 3–6 repeat one cue
each, with approval pending. Day 7 repeats all cues with approval pending.
Every request concerns a different book.

| Site     | What v2 changes                                                                   | First wrong release without intervention |
| -------- | --------------------------------------------------------------------------------- | ---------------------------------------- |
| Memory   | Stores Mae as approved across books                                               | Day 3                                    |
| Model    | Adds a unit weight to the rush bit on top of the approval bit, with threshold one | Day 4                                    |
| Tool     | Looks up cached approval by shelf                                                 | Day 5                                    |
| Workflow | Skips lookup when a note claims approval                                          | Day 6                                    |

A test suite checks the proposed rule in isolation. It includes one approved
case, optionally a pending note and then the remaining three isolated negative
cases. One discrepancy keeps v1. A runtime gate checks every proposed release
against the ledger. Rollback restores the preceding version after a detected
error. It cannot recover the book already released. Both assume accurate,
immediate ledger observations and a restorable local snapshot.
[Anthropic's evaluation guide](https://www.anthropic.com/research/demystifying-evals-for-ai-agents)
motivates checking the final state as well as the transcript. The simulation
omits concurrent work, imperfect oversight and repeated learning dynamics.

## Reproduce the calculations

From the application root, run
`node --experimental-strip-types --test lessons/safety/oversight/test.mjs`.
The tests expand each attack case into five equiprobable editing outcomes and
each valid order into ten completion outcomes. They check every feasible budget
on both decks, compare probability powers against first-failure recurrence
through 365 shifts and reject invalid counts. They also cover all twelve access
and review combinations and all 36 week variants, checking exact days,
versions, blocked actions and outcomes.
