import '../../components/lesson-reader.css';
import '../../lessons/foundations/styles.css';
import '../../lessons/vit/styles.css';
import { Session } from '../../lessons/foundations';
import Lesson from '../../lessons/vit/reader';
export const metadata = {
  title: 'Layerwise — Inside a Vision Transformer',
  description:
    'Turn a small picture into patches, then find out what a Vision Transformer (ViT) loses when it forgets where they came from.',
};
export default function Page() {
  return (
    <Session>
      <Lesson />
    </Session>
  );
}
