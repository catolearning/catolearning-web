import type { Metadata } from 'next';
import MockTestDetailsView from '@/features/tests/views/MockTestDetailsView';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: 'UGC NET mock test', alternates: { canonical: `/mock-tests/${slug}` } };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  return <MockTestDetailsView slug={decodeURIComponent(slug)} />;
}
