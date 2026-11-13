import type { Metadata } from 'next';
import TestSeriesView from '@/features/tests/views/TestSeriesView';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: 'Mock test series', alternates: { canonical: `/mock-tests/series/${slug}` } };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  return <TestSeriesView slug={decodeURIComponent(slug)} />;
}
