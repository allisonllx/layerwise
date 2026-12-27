# Building a Layerwise track

Use the [visual guide](DESIGN.md) and the rendered library in both Journal and Playbook. The [teaching walkthrough](teaching/learning-journey.md) shows how to run a topic through independent review and retesting.

## Before editing

Run the current tests, lint, type check and production build. Record existing failures separately. Open the library and related lessons in a browser at desktop and phone widths. Try the interactions in both themes. Identify the smallest extension that fills a genuine learning gap. Reuse an existing lesson for prerequisites when a link will do.

A lead owns the track order, terminology, routes, common controls and visual consistency. Give each specialist a complete lesson or a connected pair. Keep edits in separate directories. Read original papers, implementation code and technical documentation before making technical claims. Link the relevant primary sources from the lesson.

## Write a learning path

Start with something the reader should be able to predict or explain independently. Write down their starting knowledge and a motivating problem. Work through an example with a pencil. Find the first assumption that fails, then introduce a mechanism that changes the outcome. Reuse the numbers, objects and notation as long as they help. Explain any change of example or units.

Each interaction needs a question worth answering. Pick a starting state where the instruction makes sense. Show the consequences of a change alongside the control. Include a counterexample when a tempting shortcut fails. Leave derivations and implementation details available after the experiment. Close by explaining what the next lesson needs from this one. Let readers enter at a deep link.

When a choice can reveal the problem, export a `story` with a question, two possible actions, a visual that responds to the choice and an explanation for both outcomes. The [reader](../lessons/systems/reader.tsx) keeps this optional opening outside the numbered chapters. Link to the bare lesson for the opening or to the existing fragment for a specific mechanism. Reuse the scenario in the first experiment.

An optional `transfer` asks the reader to apply the rule to fresh inputs. Test the correct answer independently and explain the mistake behind a plausible alternative. Readers can still go straight to the next lesson.

## Implement and check

Keep calculations deterministic and independent of React. Specify units, rounding, invariants, invalid states and omissions. Compare the same work under each strategy. Label toy inputs, analytical bounds and measured results explicitly. Distinguish proposals from shipped implementations. Keep everything browser-local unless requirements change.

Use the shared reader when chapters need navigation, figures, notes and sources. Choose representations to suit the problem. Keep controls labelled and keyboard operable, use text or shape alongside colour and make animated state inspectable. Add searchable catalog entries, working chapter links and a way back to the library.

Before release, ask independent reviewers to check three things.

- **Technical accuracy.** Recompute examples by a different method. Check boundaries, references, state transitions, units and what each figure actually displays.
- **First reading.** Navigate every chapter in order in a browser without reading the code first. Try each prompt as written. Flag missing prerequisites, leaps in notation, dead ends and results that barely change.
- **Design.** Check both themes on phone and desktop, intermediate widths, focus, labels, contrast, scrolling, playback and the relative prominence of tracks.

Fix substantive findings and repeat affected checks. Run the [browser suite](inference/README.md#verification-record), tests, lint, type check and production build. Review screenshots and console output. Document assumptions, sources, verification results and limitations in the track guide. Keep publishing separate from local verification. A push to main can trigger production deployment.
