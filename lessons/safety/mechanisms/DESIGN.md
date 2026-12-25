# From reading to intervening

[Looking inside a model](/safety/readouts) and [Mechanistic interpretability](/safety/circuits) share one lookup problem. Ari borrowed Oak. Bo borrowed Elm. Given a title, which name comes next? A reader who can [follow attention](/transformer#attention) and [add a branch update](/modern/block#gate) can check every operation. The question carries over from persona research. If we can identify a behaviour from an activation, does the model use that signal?

## Four distinct claims

| Test                                  | What the example establishes                                             | What remains unresolved                    |
| ------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------ |
| Apply the final readout early         | Which name the current residual favours                                  | What later blocks will change              |
| Project one write onto the logit gap  | Its direct contribution in this run                                      | Its effect through later computations      |
| Fit a separate linear probe           | Whether an external reader can recover the borrower after the names swap | Whether the model needs that coordinate    |
| Zero or replace a component and rerun | The effect of this particular intervention                               | Other prompts, baselines, paths and models |

The [original logit lens](https://www.lesswrong.com/posts/AcKRB8wDpdaN6v6ru/interpreting-gpt-the-logit-lens), [tuned lens](https://arxiv.org/abs/2303.08112) and [TransformerLens worked example](https://transformerlensorg.github.io/TransformerLens/generated/demos/Exploratory_Analysis_Demo.html) motivate the first two tests. [Elazar and colleagues](https://aclanthology.org/2021.tacl-1.10/) examine the gap between recovering and using information. [ARENA’s probe exercises](https://github.com/ARENA-education/ARENA_materials/blob/main/infrastructure/chapters/chapter1_transformer_interp/section_3_probing_and_representations/master_1_3_1.py) extend this to trained models.

## Exact model and controls

The browser computes a hand-specified example. There are no captured language model activations, fitted Transformer weights, live calls or empirical rates. The small probe is fitted in the browser. All comparisons use unrounded values. Logit units and vectors display up to three decimal places. Probabilities display one decimal percentage point.

- The final query q is +1 for Oak and −1 for Elm. Each name position receives a hard previous-token connection. Its key is the preceding title sign. Ari has value +1 and Bo −1. Only those two positions participate in the softmax. Erasing makes both keys zero. Flipping negates both signs.
- Copy and Echo have scores q × key × ln(r)/2 with odds r of 3 and 19. In the original Oak case this gives weights (0.75, 0.25) and (0.95, 0.05). The heads write respective weighted sums x = 0.5 and y = 0.9. The scale control multiplies x by a factor from 0 to 2 before the MLP.
- The initial residual is (q, 0, 0, −0.25). The heads fill x and y. The MLP adds m(x) = 2[max(0, x − 0.25) − max(0, −x − 0.25)] to z. There is no normalisation. The two output rows are ±(0, 0.5, 0, 0.5), so D = logit(Ari) − logit(Bo) = x + z. With intact Oak, D = 0.75. Without Copy, D = −0.25. Echo has no downstream reader.
- The probe fits a least-squares slope through the origin on the two original records. Only after fitting do we evaluate both queries with the names exchanged. The title coordinate alone fails both. This paired challenge is too small to estimate population accuracy.
- The patch recipient has exchanged names and the same Oak query. Its gap is −1.25. Recovery is (patched gap + 1.25) / 2. The unchanged keys provide a negative control. Replacing Echo alone gives zero recovery. Replacing just the MLP restores half the gap. Replacing Copy restores all of it because the MLP reruns. An Elm donor matches the recipient’s writes. Full recovery returns the wrong answer for the changed context.

These mechanisms follow the [Transformer circuits framework](https://transformer-circuits.pub/2021/framework/index.html) and [induction head experiments](https://transformer-circuits.pub/2022/in-context-learning-and-induction-heads/index.html). [Zhang and Nanda](https://arxiv.org/abs/2309.16042) investigate metric and corruption choices. [Makelov and colleagues](https://arxiv.org/abs/2311.17030) describe a subspace intervention that can recruit an otherwise dormant path. [Miller and colleagues](https://arxiv.org/abs/2407.08734) examine how ablation choices affect circuit faithfulness estimates.

## Three challenges to an explanation

1. **Challenge the task.** An independent two-name story contrasts a first-name rule with suppression of the giver. The points are arbitrary and explicit. In [Wang and colleagues’ IOI study](https://arxiv.org/pdf/2211.00593), subject inhibition alters Name Mover queries. The lesson uses a direct subtraction to isolate the prediction. [Nainani and colleagues](https://arxiv.org/abs/2411.16105) test prompt variants and find additional input connections.
2. **Challenge the feature label.** Three fixed unit vectors share two dimensions. A tied encoder projects, rectifies and keeps up to k scores. Ties favour the earlier vector. A and B sum to 1.2 C. Reconstructing either source with C alone gives zero squared error. The source is underdetermined by the activation. This geometry illustrates [superposition](https://transformer-circuits.pub/2022/toy_model/index.html). The weights are chosen by hand. Compare [dictionary learning on a small Transformer](https://transformer-circuits.pub/2023/monosemantic-features/), [SAEs on Claude 3 Sonnet](https://transformer-circuits.pub/2024/scaling-monosemanticity/index.html) and [TopK SAE training](https://arxiv.org/abs/2406.04093).
3. **Challenge the graph.** Return to Oak and freeze the attention weights. The graph still recomputes the exact MLP. It matches under a name swap and fails under key changes. This isolates one limitation of [local attribution graphs](https://transformer-circuits.pub/2025/attribution-graphs/methods.html). Actual cross-layer transcoders also approximate MLPs with learned features and include reconstruction error terms. The lesson leaves this approximation out to isolate routing.

## Reproduction

From the application root, run `node --experimental-strip-types --test lessons/safety/mechanisms/test.mjs`. The independent oracle uses exact odds, a piecewise MLP and two-logit softmax across 432 combinations of queries, swaps, keys, scales and ablations. Other tests cover both donors at all sites, all giver and signal pairs, sparse budgets and invalid inputs, and every graph perturbation.

For a browser check, step through both lessons in order. Confirm that selecting Echo in the probe gives two held-out hits while zeroing Echo leaves D unchanged. Compare MLP and Copy patches, switch the donor, flip the IOI giver, and compare the source rows for A + B and 1.2 C. Finally, freeze attention and flip the keys. The full gap moves to −1.25 and the frozen graph still gives 0.75. Repeat with keyboard controls and at phone width.
