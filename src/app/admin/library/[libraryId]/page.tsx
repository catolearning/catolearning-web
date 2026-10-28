import LibraryCollectionsView from '@/features/library/views/LibraryCollectionsView';

export default async function Page({ params }: { params: Promise<{ libraryId: string }> }) {
  const { libraryId } = await params;
  return <LibraryCollectionsView libraryId={libraryId} />;
}
