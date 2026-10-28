import LibraryDetailView from '@/features/library/views/LibraryDetailView';

// A collection's videos. Collections are stored as Library rows, so the id is a Library id.
export default async function Page({ params }: { params: Promise<{ collectionId: string }> }) {
  const { collectionId } = await params;
  return <LibraryDetailView libraryId={collectionId} />;
}
