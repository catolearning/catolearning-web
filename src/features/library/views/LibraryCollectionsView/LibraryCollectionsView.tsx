'use client';

import LibraryCollections from '@/features/library/components/LibraryCollections';

export default function LibraryCollectionsView({ libraryId }: { libraryId: string }) {
  return <LibraryCollections libraryId={libraryId} />;
}
