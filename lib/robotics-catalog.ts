export const robotics = [
  {
    id: 'kinematics',
    title: 'Reaching for a book',
    question: 'How does a robot know where its hand is?',
    description:
      'Turn two joints, rotate the base and solve for two ways to reach the same book.',
    keywords:
      'arm end effector joint space Cartesian transformations degrees of freedom embodiment',
    concepts: [
      ['Forward kinematics', 'forward'],
      ['Coordinate frames', 'frames'],
      ['Inverse kinematics', 'inverse'],
    ],
  },
  {
    id: 'control',
    title: 'Tracking a target',
    question: 'Why does the robot overshoot its stop?',
    description:
      'Replay a push, tune a PID controller and predict when to brake.',
    keywords:
      'dynamics open loop closed loop stability position velocity torque model predictive control MPC trajectory',
    concepts: [
      ['Feedback', 'feedback'],
      ['PID control', 'pid'],
      ['Predictive control', 'mpc'],
    ],
  },
  {
    id: 'localisation',
    title: 'Finding the shelf',
    question: 'Where is the robot when every shelf looks alike?',
    description:
      'Correct drifting odometry, weigh competing positions and repair a map.',
    keywords:
      'perception localization mapping sensor fusion uncertainty noise depth lidar IMU observations proprioception',
    concepts: [
      ['Odometry', 'drift'],
      ['Kalman filter', 'fusion'],
      ['Particle filter', 'particles'],
      ['SLAM', 'slam'],
    ],
  },
  {
    id: 'imitation',
    title: 'Imitation learning',
    question: 'Why can a robot copy every example and still drift?',
    description:
      'Fit a driver’s steering commands, collect corrections and blend overlapping action chunks.',
    keywords:
      'behavior cloning demonstrations teleoperation distribution shift covariate shift compounding errors ACT ALOHA temporal ensembling',
    concepts: [
      ['Behaviour cloning', 'cloning'],
      ['DAgger', 'dagger'],
      ['Action chunks', 'chunks'],
    ],
  },
  {
    id: 'reinforcement',
    title: 'Robot reinforcement learning',
    question: 'Is the short route past the trolley worth trying?',
    description:
      'Learn from delayed rewards, explore a missing route and test a wider robot.',
    keywords:
      'RL Q-learning state policy value online offline sample efficiency model-free model-based domain randomisation embodiment',
    concepts: [
      ['Delayed rewards', 'returns'],
      ['Exploration', 'exploration'],
      ['Sim-to-real transfer', 'transfer'],
    ],
  },
  {
    id: 'generation',
    title: 'Generating actions',
    question: 'Why can averaging two good routes send a robot into a trolley?',
    description:
      'Sample an entire path with diffusion or flow, then decide how many moves to execute.',
    keywords:
      'Diffusion Policy flow matching multimodal trajectories action chunking receding horizon inference latency',
    concepts: [
      ['Two routes', 'routes'],
      ['Diffusion and flow', 'sampling'],
      ['Execution horizon', 'horizon'],
    ],
  },
  {
    id: 'vla',
    title: 'Vision, language and action',
    question: 'How does “shelve the book” turn into motion?',
    description:
      'Ground an instruction, decode action tokens and test the same command on two robots.',
    keywords:
      'VLA vision-language-action RT-2 OpenVLA π0 pi0 π0.5 π0.7 flow matching autoregressive Open X-Embodiment transfer',
    concepts: [
      ['Grounding', 'grounding'],
      ['Action tokens', 'tokens'],
      ['Action experts', 'experts'],
    ],
  },
  {
    id: 'world-models',
    title: 'World models',
    question: 'Can a robot predict a useful future without drawing it?',
    description:
      'Change the lighting, fit a motion model and trace a small error through a rollout.',
    keywords:
      'latent representations pixel prediction JEPA I-JEPA V-JEPA 2 AC forward inverse dynamics stochastic uncertainty compounding',
    concepts: [
      ['Prediction targets', 'targets'],
      ['Action conditioning', 'dynamics'],
      ['Rollout error', 'error'],
    ],
  },
  {
    id: 'planning',
    title: 'Planning with world models',
    question: 'Which imagined route should the robot try?',
    description:
      'Score five paths, replan after a surprise and train a policy on imagined rewards.',
    keywords:
      'MPC model predictive control model-based reinforcement learning DreamerV3 DINO-WM NoMaD navigation world models NWM Feel-WM LiteNWM OpenNWM V-JEPA 2 NavWAM',
    concepts: [
      ['Candidate paths', 'paths'],
      ['Replanning', 'replan'],
      ['Learning in imagination', 'imagination'],
    ],
  },
  {
    id: 'robot-evaluation',
    title: 'Testing a robot',
    question: 'Would the same plan work in another library?',
    description:
      'Change the test conditions, estimate success and see when a guard stops the robot.',
    keywords:
      'robotics evaluation generalisation sim-to-real transfer shift safety runtime assurance reproducibility Wilson confidence intervals statistics',
    concepts: [
      ['Held-out aisles', 'shift'],
      ['Success rates', 'trials'],
      ['Runtime checks', 'guard'],
    ],
  },
  {
    id: 'sandbox',
    title: 'Embodied AI sandbox',
    question: 'When should the robot trust a longer prediction?',
    description:
      'Choose a model and a shelf. Replay a delivery and compare strategies on the same disturbances.',
    keywords:
      'robot simulation control navigation world model planning horizon uncertainty',
    concepts: [['Delivery challenge', 'delivery']],
  },
] as const;
export type RoboticsSlug = (typeof robotics)[number]['id'];
