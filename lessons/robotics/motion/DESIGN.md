# Motion and estimation

These three lessons start with geometry, add time and force, then take away perfect state readings. The numerical displays and SVG diagrams use the same functions in [model.ts](model.ts). Every example is synthetic. The force limits and sensor noise are teaching inputs.

## 1 · Reaching for a book

We assume two unrestricted planar revolute joints, measured anticlockwise. With links 0.60 and 0.40 m and joint angles (0°, 90°), the hand reaches (0.60, 0.40) m. Rotating the base 90° then moving it −0.40 m along world x yields (−0.80, 0.60) m. The inverse problem has two branches in the open annulus of radii 0.20 and 1 m. Outside it, projecting along the target ray gives minimum distance. At the origin any direction ties. Neither collisions nor orientation constraints enter this calculation.

- [Modern Robotics on degrees of freedom](https://modernrobotics.northwestern.edu/nu-gm-book-resource/2-2-degrees-of-freedom-of-a-robot/) and [frame changes](https://modernrobotics.northwestern.edu/nu-gm-book-resource/3-3-1-homogeneous-transformation-matrices/)
- [Robotic Systems on the analytical two-link inverse](https://motion.cs.illinois.edu/RoboticSystems/InverseKinematics.html)

## 2 · Tracking a target

The base becomes a frictionless 1 kg cart with exact position and velocity readings. Between 0.1 s updates, acceleration is constant. The feedback exercise adds an instantaneous velocity change before sensing at 1 s. Open loop therefore adds 5 × 0.3 = 1.50 m to the intended final displacement by 6 s. In the PID exercise a separate −0.40 N force illustrates a steady disturbance. At P = 4 and I = 0, a stationary solution has error 0.10 m. The accumulator deliberately has no anti-windup. Peak overshoot is the maximum sampled excess above 1 m.

MPC returns to level ground and searches all three-way action strings for the minimum sum of future squared position errors. A 2 N motor reaches 1 m at 2 m/s after 1 s with a one-step horizon. The stopping distance v² / (2a) adds another metre. A six-step horizon reduces the sampled excess to 0.12 m in this setting. We give no formal stability guarantees. The search assumes an exact cart model with no disturbances.

- [Modern Robotics on PD](https://modernrobotics.northwestern.edu/nu-gm-book-resource/11-4-motion-control-with-torque-or-force-inputs-part-1-of-3/) and [integral feedback](https://modernrobotics.northwestern.edu/nu-gm-book-resource/11-4-motion-control-with-torque-or-force-inputs-part-2-of-3/)
- [Rawlings, Mayne & Diehl, Model Predictive Control](https://sites.engineering.ucsb.edu/~jbraw/mpc/MPC-book-2nd-edition-3rd-printing.pdf)

## 3 · Finding the shelf

Odometry credits 0.50 m per step. Ten percent slip loses 0.60 m over twelve steps. The scalar Kalman filter deliberately overlooks this bias. Its covariance models independent zero-mean Gaussian noise. The observations use fixed example offsets. With prior and sensor variances both 0.04 m², the gain is 0.5 and posterior variance 0.02 m².

A separate restart gives a range-only ambiguity. Particles at 1.5 and 4.5 m both fit the reading exactly. Their equal-prior likelihoods are symmetric about 3 m. Weights update once and a fixed midpoint systematic resampler returns 25 copies. The final pose graph anchors the known start and optionally pins the endpoint. The single shelf measurement has no second observation to constrain it. Its position follows the estimated midpoint. A false endpoint of 2 m shifts the shelf by 1 m, even with perfect wheels.

- [Robotic Systems on sensing](https://motion.cs.illinois.edu/RoboticSystems/AnatomyOfARobot.html)
- [Kalman’s original paper](https://www.cs.yale.edu/homes/yry/readings/general/Kalman1960.pdf) and [Welch & Bishop on the discrete filter](https://cecas.clemson.edu/~ahoover/ece854/refs/kalman_intro.pdf)
- [Fox et al. on Monte Carlo localisation](https://cdn.aaai.org/AAAI/1999/AAAI99-050.pdf)
- [Grisetti et al. on graph-based SLAM](https://www.ipb.uni-bonn.de/wp-content/papercite-data/pdf/grisetti10titsmag.pdf)

## Checking the examples

From the application root run `node --experimental-strip-types --test lessons/robotics/motion/test.mjs`. Tests cover rigid rotations, full slider grids for both kinematics directions, exact cart transitions, controller limits, finite-horizon costs by independent force superposition, inverse-variance weighting, missing observations, particle mass and the least-squares stationarity equations.
