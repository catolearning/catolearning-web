import { permanentRedirect } from 'next/navigation';
import { FILE_LIBRARY_ID, fileCollectionPath } from '@/features/files';
import FileCollectionsView from '@/features/files/views/FileCollectionsView';

export default async function Page({ params }: { params: Promise<{ libraryId: string }> }) {
  const { libraryId } = await params;
  // Collections used to live at /admin/files/<collectionId>.
  if (libraryId !== FILE_LIBRARY_ID) permanentRedirect(fileCollectionPath(libraryId));
  return <FileCollectionsView />;
}
