'use client';

import { useScopedEducatorId, type PanelScope } from '@/features/auth/useScopedEducator';
import LibraryDetail from '@/features/library/components/LibraryDetail';

// One library's page for either panel (instructor: only their own).
export default function LibraryDetailView({ scope, libraryId }: { scope: PanelScope; libraryId: string }) {
  const lockedEducatorId = useScopedEducatorId(scope);
  return <LibraryDetail libraryId={libraryId} lockedEducatorId={lockedEducatorId} />;
}
