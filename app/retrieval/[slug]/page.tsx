import { notFound } from 'next/navigation';
import '../../../components/lesson-reader.css';
import '../../../lessons/systems/styles.css';
import '../../../lessons/modern/styles.css';
import '../../../lessons/retrieval/representation/styles.css';
import '../../../lessons/retrieval/ranking/styles.css';
import '../../../lessons/retrieval/indexes/styles.css';
import '../../../lessons/retrieval/delivery/styles.css';
import { retrieval } from '../../../lib/retrieval-catalog';
import Reader from '../../../lessons/systems/reader';
export const dynamicParams = false;
export function generateStaticParams() {
  return retrieval.map(({ id }) => ({ slug: id }));
}
type Props = { params: Promise<{ slug: string }> };
async function lookup({ params }: Props) {
  const { slug } = await params;
  return retrieval.find((l) => l.id === slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const l = await lookup(props);
  return { title: 'Layerwise — ' + l.title, description: l.description };
}
export default async function Page(props: Props) {
  return <Reader slug={(await lookup(props)).id} />;
}
