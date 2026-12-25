import { notFound } from 'next/navigation';
import '../../../components/lesson-reader.css';
import '../../../lessons/systems/styles.css';
import '../../../lessons/robotics/styles.css';
import '../../../lessons/robotics/motion/styles.css';
import '../../../lessons/robotics/learning/styles.css';
import '../../../lessons/robotics/actions/styles.css';
import '../../../lessons/robotics/aisle/styles.css';
import { robotics } from '../../../lib/robotics-catalog';
import Reader from '../../../lessons/systems/reader';

export const dynamicParams = false;
export function generateStaticParams() {
  return robotics.map(({ id }) => ({ slug: id }));
}
type Props = { params: Promise<{ slug: string }> };
async function lookup({ params }: Props) {
  const { slug } = await params;
  return robotics.find((l) => l.id === slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const lesson = await lookup(props);
  return {
    title: 'Layerwise — ' + lesson.title,
    description: lesson.description,
  };
}
export default async function Page(props: Props) {
  return <Reader slug={(await lookup(props)).id} />;
}
