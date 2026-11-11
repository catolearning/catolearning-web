import FileCollectionDetail from '@/features/files/components/FileCollectionDetail';

export default function FileCollectionView({ collectionId }: { collectionId: string }) {
  return <FileCollectionDetail collectionId={collectionId} />;
}
