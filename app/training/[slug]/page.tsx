import { notFound } from 'next/navigation';
import '../../../components/lesson-reader.css';
import '../../../lessons/systems/styles.css';
import '../../../lessons/modern/styles.css';
import '../../../lessons/training/gradients/styles.css';
import '../../../lessons/training/memory/styles.css';
import '../../../lessons/training/adaptation/styles.css';
import '../../../lessons/training/policy/styles.css';
import { training } from '../../../lib/training-catalog';
import Reader from '../../../lessons/systems/reader';
export const dynamicParams = false;
export function generateStaticParams() {
  return training.map(({ id }) => ({ slug: id }));
}
type Props = { params: Promise<{ slug: string }> };
async function lookup({ params }: Props) {
  const { slug } = await params;
  return training.find((l) => l.id === slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const l = await lookup(props);
  return { title: 'Layerwise — ' + l.title, description: l.description };
}
export default async function Page(props: Props) {
  return <Reader slug={(await lookup(props)).id} />;
}
