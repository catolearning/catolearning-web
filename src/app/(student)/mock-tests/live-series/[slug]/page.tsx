import type { Metadata } from 'next';
import LiveSeriesView from '@/features/tests/views/LiveSeriesView';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: 'Live test series', alternates: { canonical: `/mock-tests/live-series/${slug}` } };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  return <LiveSeriesView slug={decodeURIComponent(slug)} />;
}
