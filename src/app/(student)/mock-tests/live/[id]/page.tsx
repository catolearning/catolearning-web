import type { Metadata } from 'next';
import LiveTestView from '@/features/tests/views/LiveTestView';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: 'Live mock test', alternates: { canonical: `/mock-tests/live/${id}` } };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  return <LiveTestView id={id} />;
}
