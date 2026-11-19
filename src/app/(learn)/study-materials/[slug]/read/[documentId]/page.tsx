import type { Metadata } from 'next';
import MaterialReaderView from '@/features/materials/views/MaterialReaderView';

export const metadata: Metadata = { title: 'Study material', robots: { index: false } };

type Props = { params: Promise<{ slug: string; documentId: string }> };

export default async function Page({ params }: Props) {
  const { slug, documentId } = await params;
  return <MaterialReaderView slug={decodeURIComponent(slug)} documentId={documentId} />;
}
