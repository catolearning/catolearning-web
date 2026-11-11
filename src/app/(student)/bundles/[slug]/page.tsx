import type { Metadata } from 'next';
import { bundleMetadata, fetchPublicBundle } from '@/features/courses';
import BundleDetailsView from '@/features/courses/views/BundleDetailsView';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return bundleMetadata(await fetchPublicBundle(slug));
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  return <BundleDetailsView slug={decodeURIComponent(slug)} />;
}
