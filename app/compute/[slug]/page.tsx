import { notFound } from 'next/navigation';
import '../../../components/lesson-reader.css';
import '../../../lessons/systems/styles.css';
import '../../../lessons/modern/styles.css';
import '../../../lessons/compute/layout/styles.css';
import '../../../lessons/compute/gemm/styles.css';
import '../../../lessons/compute/precision/styles.css';
import '../../../lessons/compute/cooperation/styles.css';
import { compute } from '../../../lib/compute-catalog';
import Reader from '../../../lessons/systems/reader';
export const dynamicParams = false;
export function generateStaticParams() {
  return compute.map(({ id }) => ({ slug: id }));
}
type Props = { params: Promise<{ slug: string }> };
async function lookup({ params }: Props) {
  const { slug } = await params;
  return compute.find((l) => l.id === slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const l = await lookup(props);
  return { title: 'Layerwise — ' + l.title, description: l.description };
}
export default async function Page(props: Props) {
  return <Reader slug={(await lookup(props)).id} />;
}
