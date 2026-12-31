import '../../components/lesson-reader.css';
import '../../lessons/foundations/styles.css';
import '../../lessons/autoencoder/styles.css';
import { Session } from '../../lessons/foundations';
import Lesson from '../../lessons/autoencoder/reader';
export const metadata = {
  title: 'Layerwise — Inside an autoencoder',
  description:
    'Build and train an autoencoder to reconstruct a cabin’s lights. See which details survive compression and which disappear.',
};
export default function Page() {
  return (
    <Session>
      <Lesson />
    </Session>
  );
}
