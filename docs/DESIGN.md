# Layerwise design guide

Start with something a reader can follow. A word changes meaning when its neighbours change. A request waits for a free slot. A robot misses a shelf after a small steering error. Keep that example in view long enough for the reader to predict what happens next.

## The library

[Journal on desktop](inference/home-Journal.png) · [Playbook on desktop](inference/home-Playbook.png) · [Journal on mobile](inference/mobile-home-Journal.png) · [Playbook on mobile](inference/mobile-home-Playbook.png)

The homepage gives all eight tracks equal space. Each entry has an illustration, a title, a short description on larger screens and a link with the lesson count. The wide layout uses two rows of four. Phones use a compact list with the illustration beside the title and count. Keep the order consistent with the chapter overview in the [README](../README.md).

The overview helps readers choose a track. Below it, **All lessons** helps them find a particular concept. Give every lesson a concrete question and searchable chapter names. Keep the route and chapter ID stable when rewriting a title. Verify direct links, search results and the return link to the track.

For a README preview, wait for the fonts and illustrations to load. Capture from the top of the page to the top edge of the All lessons section (`#lessons`). Measure that edge separately for each theme and viewport so the last track has breathing room and the next section stays outside the frame.

## Journal and Playbook

| Design choice | Journal | Playbook |
| --- | --- | --- |
| Reading surface | Warm ivory `#fbf7ed` with cream figures | Pale blue `#eef4fd` with a dot grid and light figures |
| Headings | Fraunces with italic emphasis | Bricolage Grotesque with bold, compact headings |
| Ink and accent | Olive-black `#292e22` and rust `#a04227` | Deep green `#172c29` and blue `#2459a8` |
| Structure | Fine rules, restrained borders and figure numbers | Strong outlines, offset shadows and numbered steps |

Use the theme variables in the [reader styles](../components/lesson-reader.css) and [library styles](../lessons/library/styles.css). Keep body copy easy to scan and reserve emphasis for the phrase that carries the question. Theme changes should preserve the selected example, controls and chapter. Use labels, patterns or outlines alongside colour so the same distinctions survive both themes.

## Choose what the reader follows

| Track | Follow one example | What the figure needs to explain |
| --- | --- | --- |
| Inside AI models | The light on either side of a lighthouse | Which edge one neuron misses, why two hidden units work and how a CNN reuses a detector across an image. |
| Modern LLMs | The query “it” in a five-word phrase | How a positional gap changes a score, then how all five scores set one [attention share](teaching/images/position-relative.png). |
| Inference systems | A reply waiting for the next decode step | Which work occupies the server, when a slot becomes available and how the wait changes latency. |
| GPU programming | The value 2,049 in three formats | Why changing the fraction bits moves the [adjacent representable numbers](teaching/images/precision-bits.png). |
| Training and alignment | A rider looking for the boarding rule | How a [query update](teaching/images/finetuning-retriever.png) changes the ranking while the documents stay fixed. |
| Robotics and embodied AI | A robot passing a trolley | How an observation changes the plan and how the resulting motion changes the next observation. |
| AI safety and interpretability | A reserved book at a library desk | Which action a permission allows and which consequences survive a [rollback](teaching/images/agents-rollback.png). |
| Search and retrieval | A question about bicycles on a ferry | Where a relevant passage drops out and whether a later stage still has a chance to recover it. |

## Where a lesson begins

The newcomer route starts with two pixels, then zooms out to a CNN. A recurrent network carries information one day at a time. The Transformer looks back at individual words. A Vision Transformer does the same with patches, which prepares readers to compare images and captions in CLIP. The autoencoder asks what survives compression. Diffusion introduces generation and Mamba returns to memory. The library still lets readers enter at any chapter.

The [four foundations](teaching/foundations.md) reuse the model reader. Each opens with an illustrated decision and a response the reader can test again later. Keep a sample selected across connected calculations. If an experiment changes the setup, say which inputs or weights reset. Let the learner spot the failure of a simpler rule before introducing an extra operation.

In an [opening scene](teaching/images/journeys/mystery.png), let readers discover a constraint before naming the solution. Both choices can be reasonable. Show selection with the theme accent and explain the consequence in text. Keep the numbered steps and their URLs stable. A [transfer question](../components/prediction.tsx) later in the lesson asks for a prediction on different inputs.

## Build a chapter around a decision

1. **Give the reader a reason to care.** Show a prediction that fails or a constraint that gets in the way. Introduce the mechanism when it can help.
2. **Ask for one change.** Name the control, give a useful starting value and point to the result worth watching. Check that the initial state leaves something to discover.
3. **Show the cause.** Keep the selected word, cell or request identifiable across views. Show the operands beside the result. A bar can show who leads, but a score breakdown explains why the lead changes.
4. **Offer a calculation.** Introduce symbols in words, then show the selected values in the equation. Keep longer derivations, implementation details and primary sources available in disclosures.
5. **Connect the result to the next question.** A wider attention window increases reach. How much extra work did it cost? At the end of a lesson, return to the original question and identify one limit of the example.

Use the [model reader](../components/lesson-reader.tsx) when a walkthrough benefits from a persistent selection and a detailed calculation inspector. The [shared chapter reader](../lessons/systems/reader.tsx) supports the other seven tracks. It pairs an explanation with a live figure, a takeaway and optional detail. A sandbox can keep a workload or scenario in view while the reader compares several decisions. See the [track guide](TRACKS.md) for integration and review.

## Figures, controls and mathematical detail

- **Choose the view by the question.** Use a timeline for contention, a matrix for permitted connections and a path for information flow. In [Hybrid layers](teaching/images/reach-paths.png), separate reach for one output from work across all outputs.
- **Preserve identity.** A reshape moves a value without changing it. A calculation should reveal the inputs that produced a new value. Keep comparable axes and colour scales fixed when possible.
- **Choose controls by purpose.** Select a pair, word or matrix cell directly. Give small numeric ranges labelled ticks. For continuous changes, label the slider, unit and live value. Check the selected text against its actual background in both themes.
- **Keep playback predictable.** Start a trace at a meaningful frame. Pause, step, scrub, reset and replay should agree on that frame. Reserve room for changing labels. Playback ends within the chapter.
- **Make prediction optional.** Use a [prediction question](../components/prediction.tsx) where two plausible outcomes reveal different mental models. Explain the result after either choice and keep navigation available.
- **Show where numbers come from.** Distinguish invented inputs, learned weights, recorded values, simulated events and analytical estimates. Use [Equation](../components/equation.tsx) for authored maths with MathML. Derive labels and diagrams from the same state and round only for display.
- **Compare fairly.** Hold the workload, seed or example fixed when changing a strategy. Name omitted costs. Link a specific paper, configuration or implementation when moving from a toy example to a deployed model.

## Review before merging

- Read the full lesson in order. Check that a newcomer can explain the outcome with the figure hidden. Then enter a middle chapter directly and check that the essential context is still available.
- Try both themes on desktop and a narrow phone. Open every disclosure and inspect long labels, fractions, negative numbers and the final frame. Keep controls close to their results when columns stack.
- Traverse with the keyboard. Check visible focus, accessible names, heading focus after navigation, reduced motion and alternatives to colour-only cues.
- Check boundary values and one independently calculated example. A zero denominator, tied score, empty queue or saturated value should have an intelligible result.
- Run the [repository checks](../README.md#run-locally) and the relevant [browser journeys](teaching/README.md#run-the-checks). Record any limitations separately from the results.
