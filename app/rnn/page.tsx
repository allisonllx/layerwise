import '../../components/lesson-reader.css';
import '../../lessons/foundations/styles.css';
import '../../lessons/rnn/styles.css';
import { Session } from '../../lessons/foundations';
import Lesson from '../../lessons/rnn/reader';
export const metadata = {
  title: 'Layerwise — Inside a recurrent network',
  description:
    'Water two flowerpots on different days, then trace how a recurrent neural network (RNN) carries a memory and learns from a later mistake.',
};
export default function Page() {
  return (
    <Session>
      <Lesson />
    </Session>
  );
}
