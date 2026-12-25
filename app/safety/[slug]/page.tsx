import { notFound } from 'next/navigation';
import '../../../components/lesson-reader.css';
import '../../../lessons/systems/styles.css';
import '../../../lessons/modern/styles.css';
import '../../../lessons/safety/incentives/styles.css';
import '../../../lessons/safety/evidence/styles.css';
import '../../../lessons/safety/mechanisms/styles.css';
import '../../../lessons/safety/oversight/styles.css';
import { safety } from '../../../lib/safety-catalog';
import Reader from '../../../lessons/systems/reader';

export const dynamicParams = false;
export function generateStaticParams() {
  return safety.map(({ id }) => ({ slug: id }));
}

type Props = { params: Promise<{ slug: string }> };
async function lookup({ params }: Props) {
  const { slug } = await params;
  return safety.find((lesson) => lesson.id === slug) ?? notFound();
}

export async function generateMetadata(props: Props) {
  const { title, description } = await lookup(props);
  return { title: 'Layerwise — ' + title, description };
}

export default async function Page(props: Props) {
  return <Reader slug={(await lookup(props)).id} />;
}
