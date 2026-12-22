import { notFound } from 'next/navigation';
import '../../../components/lesson-reader.css';
import '../../../lessons/systems/styles.css';
import { systems } from '../../../lib/systems-catalog';
import SystemReader from '../../../lessons/systems/reader';

export const dynamicParams = false;

export function generateStaticParams() {
  return systems.map(({ id }) => ({ slug: id }));
}

type Props = { params: Promise<{ slug: string }> };
async function lookup({ params }: Props) {
  const { slug } = await params;
  return systems.find((item) => item.id === slug) ?? notFound();
}

export async function generateMetadata(props: Props) {
  const lesson = await lookup(props);
  return {
    title: 'Layerwise — ' + lesson.title,
    description: lesson.description,
  };
}

export default async function Page(props: Props) {
  return <SystemReader slug={(await lookup(props)).id} />;
}
