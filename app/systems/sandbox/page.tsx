import '../../../components/lesson-reader.css';
import '../../../lessons/systems/styles.css';
import '../../../lessons/systems/sandbox/styles.css';
import '../../../lessons/systems/sandbox/hardware/styles.css';
import Sandbox from '../../../lessons/systems/sandbox';

export const metadata = {
  title: 'Layerwise — Inference server sandbox',
  description:
    'Compare schedules on a fixed workload, then explore how compute, bandwidth and KV memory shape token latency in a browser simulator.',
};

export default Sandbox;
