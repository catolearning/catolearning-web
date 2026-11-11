import { notFound } from 'next/navigation';
import { FILE_LIBRARY_ID } from '@/features/files';
import FileCollectionView from '@/features/files/views/FileCollectionView';

export default async function Page({ params }: { params: Promise<{ libraryId: string; collectionId: string }> }) {
  const { libraryId, collectionId } = await params;
  if (libraryId !== FILE_LIBRARY_ID) notFound();
  return <FileCollectionView collectionId={collectionId} />;
}
