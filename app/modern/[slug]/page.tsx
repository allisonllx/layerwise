import { notFound } from 'next/navigation';
import '../../../components/lesson-reader.css';
import '../../../lessons/systems/styles.css';
import '../../../lessons/modern/styles.css';
import { modern } from '../../../lib/modern-catalog';
import Reader from '../../../lessons/systems/reader';
export const dynamicParams = false;
export function generateStaticParams() {
  return modern.map(({ id }) => ({ slug: id }));
}
type Props = { params: Promise<{ slug: string }> };
async function lookup({ params }: Props) {
  const { slug } = await params;
  return modern.find((l) => l.id === slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const l = await lookup(props);
  return { title: 'Layerwise — ' + l.title, description: l.description };
}
export default async function Page(props: Props) {
  return <Reader slug={(await lookup(props)).id} />;
}
