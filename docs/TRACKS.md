# Building a Layerwise track

Use this process for Modern LLMs, GPU programming and future tracks. The [visual guide](DESIGN.md) records the early model walkthroughs. The current rendered library, Journal and Playbook are the reference for new work.

## Before editing

Run the current tests, lint, type check and production build. Record existing failures separately. Open the library and related lessons in a browser at desktop and phone widths. Try the interactions in both themes. Identify the smallest extension that fills a genuine learning gap. Reuse an existing lesson for prerequisites when a link will do.

A lead owns the track order, terminology, routes, common controls and visual consistency. Give each specialist a complete lesson or a connected pair. Keep edits in separate directories. Read original papers, implementation code and technical documentation before making technical claims. Link the relevant primary sources from the lesson.

## Write a learning path

Start with something the reader should be able to predict or explain independently. Write down their starting knowledge and a motivating problem. Work through an example with a pencil. Find the first assumption that fails, then introduce a mechanism that changes the outcome. Reuse the numbers, objects and notation as long as they help. Explain any change of example or units.

Each interaction needs a question worth answering. Pick a starting state where the instruction makes sense. Show the consequences of a change alongside the control. Include a counterexample when a tempting shortcut fails. Leave derivations and implementation details available after the experiment. Close by explaining what the next lesson needs from this one. Let readers enter at a deep link.

## Implement and check

Keep calculations deterministic and independent of React. Specify units, rounding, invariants, invalid states and omissions. Compare the same work under each strategy. Label toy inputs, analytical bounds and measured results explicitly. Distinguish proposals from shipped implementations. Keep everything browser-local unless requirements change.

Use the shared reader when chapters need navigation, figures, notes and sources. Choose representations to suit the problem. Keep controls labelled and keyboard operable, use text or shape alongside colour and make animated state inspectable. Add searchable catalog entries, working chapter links and a way back to the library.

Before release, ask independent reviewers to check three things.

- **Technical accuracy.** Recompute examples by a different method. Check boundaries, references, state transitions, units and what each figure actually displays.
- **First reading.** Navigate every chapter in order in a browser without reading the code first. Try each prompt as written. Flag missing prerequisites, leaps in notation, dead ends and results that barely change.
- **Design.** Check both themes on phone and desktop, intermediate widths, focus, labels, contrast, scrolling, playback and the relative prominence of tracks.

Fix substantive findings and repeat affected checks. Run the [browser suite](inference/README.md#verification-record), tests, lint, type check and production build. Review screenshots and console output. Document assumptions, sources, verification results and limitations in the track guide. Keep publishing separate from local verification. A push to main can trigger production deployment.
