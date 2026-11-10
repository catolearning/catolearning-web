import FileCollectionView from '@/features/files/views/FileCollectionView';

export default async function Page({ params }: { params: Promise<{ collectionId: string }> }) {
  const { collectionId } = await params;
  return <FileCollectionView collectionId={collectionId} />;
}
