# Robotics & Embodied AI

A library robot has one job. Pick up a returned book, pass a trolley and put the book on the right shelf. What should it measure, what should it learn and when should it question a plan?

Start the app with `npm run dev` and open the [local track index](http://localhost:3000/#robotics). Each lesson includes an experiment, a worked explanation and primary sources. The [catalogue](../../lib/robotics-catalog.ts) lists every chapter link. All experiments run in the browser.

## Follow the delivery

The routes below share the prefix `/robotics/`. The chapter after each hash is a useful place to start a discussion.

| Lesson | Route | Question to test |
| --- | --- | --- |
| 01 · Reaching for a book | `kinematics#inverse` | Can two joint configurations reach the same point? |
| 02 · Tracking a target | `control#pid` | What changes when a controller must push against a persistent force? |
| 03 · Finding the shelf | `localisation#particles` | Can one position estimate hide two plausible locations? |
| 04 · Imitation learning | `imitation#dagger` | Which offsets does a careful driver never demonstrate? |
| 05 · Robot reinforcement learning | `reinforcement#exploration` | Can replay reveal the value of a route nobody tried? |
| 06 · Generating actions | `generation#sampling` | Why can the average of two clear paths hit the trolley? |
| 07 · Vision, language and action | `vla#experts` | How far does the same command move a different robot? |
| 08 · World models | `world-models#dynamics` | What input lets us ask what would happen under a different action? |
| 09 · Planning with world models | `planning#replan` | When does a new observation change the next move? |
| 10 · Testing a robot | `robot-evaluation#guard` | Can a monitor prevent contact without preventing delivery? |
| 11 · Embodied AI sandbox | `sandbox#delivery` | Does a longer forecast still help on another floor? |

**From position to policy.** First find the hand, then control motion over time and estimate position from imperfect readings. The [motion notes](../../lessons/robotics/motion/DESIGN.md) derive the planar arm, cart and sensor examples. The [learning notes](../../lessons/robotics/learning/DESIGN.md) trace a driver’s corrections, overlapping action chunks and delayed rewards. Review `/training/policy#rollout` for the policy gradient.

**From a policy to a physical command.** [Diffusion Policy](https://diffusion-policy.cs.columbia.edu/) changes the object being generated from pixels to action sequences. Revisit `/diffusion#clean-estimate`, then compare the two samplers. Ground an instruction using ideas from `/clip#similarity`. Compare [OpenVLA](https://openvla.github.io/) action tokens with [π0](https://arxiv.org/abs/2410.24164) continuous action generation. The [action notes](../../lessons/robotics/actions/DESIGN.md) explain the analytical samplers, token rounding and timing model.

These labs change scale to isolate different decisions. For example, lesson 05 counts moves on a graph, lesson 06 advances 15 cm per move and lessons 08–11 use a shared 8 m aisle. No learned weights or simulation state carry between lessons.

## Check the shared aisle by hand

Use the [simulator and planner](../../lessons/robotics/aisle/model.ts), [experiments](../../lessons/robotics/aisle/experiments.ts) and [numerical tests](../../lessons/robotics/aisle/test.mjs) alongside the following examples.

1. **Choose a prediction target.** Increase the floor brightness by 60 with the trolley stationary. Its four dark cells stay fixed. The mean absolute pixel difference is 92 × 60 / 96 = 57.5 grey levels. The centre row stays fixed. Moving the trolley changes the row while preserving dark area. The hand-built features illustrate why prediction targets matter. [I-JEPA](https://arxiv.org/abs/2301.08243) and [V-JEPA](https://arxiv.org/abs/2404.08471) learn representations through masked prediction. [V-JEPA 2-AC](https://arxiv.org/abs/2506.09985) adds action conditioning for planning.
2. **Fit the drive.** Each tick advances 0.50 m along x. Positive y points up the map. The lateral command a is limited to ±0.50 m. Across the five synthetic records, mean a is zero, mean displacement is 0.04 m and Σ(a Δy) / Σa² = 0.50 / 0.625 = 0.80. Hence a = 0.25 m predicts Δy = 0.24 m. Adding 6 cm to every logged displacement changes the fitted intercept to 0.10 m. On the original floor the uncorrected prediction error reaches 0.48 m after eight moves. Independent kicks of ±2 cm add a standard deviation of 2√8 cm at that point.
3. **Choose a route.** The planner tries five command sequences. It rejects contact anywhere along a segment and minimises the final lateral gap plus 0.2 times the sum of absolute commands, all in metres. At five moves the forecast ends at x = 2.5 m, short of the trolley at x = 3–4 m. With the default fit and eight moves, the planner picks Upper. Checking the same commands at drift offsets of ±5 cm per move changes the choice to Wide ↑. This is a worst-case comparison over three specific models.
4. **Compare prediction with execution.** In the Drift challenge, committing to eight moves with a +6 cm log offset brings the base to x = 3 m, y = 0.50 m, inside the trolley’s forbidden lateral band. Replanning after each move delivers the book with 0.06 m of error. In the imagination experiment, the same bias can make the policy favour a collision. With the top shelf and 20 updates, imagined expected reward rises from 0.66 to about 0.70 while simulated reward falls from −1.19 to −1.65.
5. **Score every attempt.** Delivery requires reaching x = 8 m within 0.20 m of the shelf centre without contact. Report misses, contacts, guard stops and rejected routes separately. For the wider load with ±12 cm sensor noise and seeds 1–40, a single-model planner with the monitor on stops 40 times. Checking three drifts with the same monitor gives 33 deliveries and seven stops. These are reproducible toy outcomes. Even five successes in five independent trials give a [95% Wilson interval](https://nvlpubs.nist.gov/nistpubs/TechnicalNotes/NIST.TN.2119.pdf) with a lower endpoint near 57%. Compare `/safety/evaluations#uncertainty` and `/safety/ai-control#monitor`.

## Read the research by mechanism

- **Propose or evaluate.** [NoMaD](https://arxiv.org/abs/2310.07896) generates navigation actions. [Navigation World Models](https://arxiv.org/abs/2412.03572) predicts future views conditioned on actions. [DINO-WM](https://arxiv.org/abs/2411.04983) compares futures and goals in visual feature space.
- **Decide what evidence to keep.** [LiteNWM](https://arxiv.org/abs/2610.12368) shares visual encoding across candidates. [Feel-WM](https://arxiv.org/abs/2609.19863) includes proprioception. [OpenNWM](https://arxiv.org/abs/2611.01844) uses latent actions to learn from video before aligning with physical commands.
- **Learn from imagined outcomes.** [DreamerV3](https://arxiv.org/abs/2301.04104) trains an actor and critic on imagined trajectories. [NavWAM](https://arxiv.org/abs/2606.13494) predicts observations, progress and actions jointly. The toy actor instead enumerates two routes and differentiates their expected reward exactly.

The simulator has a known static map, a point base with clearance built into obstacle geometry, exact forward position and bounded lateral sensor noise. Its ideal monitor knows the next swept segment and can stop instantly. The examples omit braking delays, moving obstacles and hardware calibration. Simulation success provides no physical safety guarantee. [SIMPLER](https://arxiv.org/abs/2405.05941) studies how simulated and physical evaluations can differ.

## Reproduce the checks

Run from the app root with Node.js 22.13 or newer. The first command selects only the robotics tests. The full suite also includes these tests.

```sh
node --experimental-strip-types --test lessons/robotics/*/test.mjs
npm test
npm run lint
npx tsc --noEmit
npm run build
npm start
```

In a second terminal, point `NODE_PATH` at a directory containing Playwright with Chromium installed. The [browser script](../../scripts/check-robotics-browser.mjs) takes the server URL and screenshot directory from the environment.

```sh
NODE_PATH=/path/to/node_modules BASE_URL=http://localhost:3000 \
  SHOTS=/tmp/layerwise-robotics node --experimental-strip-types scripts/check-robotics-browser.mjs
```
