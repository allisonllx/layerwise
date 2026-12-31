import '../../components/lesson-reader.css';
import '../../lessons/foundations/styles.css';
import '../../lessons/neural-network/styles.css';
import { Session } from '../../lessons/foundations';
import Lesson from '../../lessons/neural-network/reader';
export const metadata = {
  title: 'Layerwise — Inside a neural network',
  description:
    'Build a neural network from weighted sums, give it a hidden layer and train its final decision on four pairs of pixels.',
};
export default function Page() {
  return (
    <Session>
      <Lesson />
    </Session>
  );
}
