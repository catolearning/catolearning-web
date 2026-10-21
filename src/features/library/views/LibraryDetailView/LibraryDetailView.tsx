'use client';

import LibraryDetail from '@/features/library/components/LibraryDetail';

export default function LibraryDetailView({ libraryId }: { libraryId: string }) {
  return <LibraryDetail libraryId={libraryId} />;
}
