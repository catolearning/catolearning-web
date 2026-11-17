'use client';

import { useEducators } from '@/features/people';
import { useLibraryGrants, useSetLibraryGrants } from '@/features/library/queries/library';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import CollectionSharing from './CollectionSharing';

/** A video collection's sharing with educators, loaded and saved. */
export default function LibrarySharing({ libraryId, createdByEducatorId }: { libraryId: string; createdByEducatorId?: string | null }) {
  const toast = useToast();
  const educatorsQuery = useEducators();
  const grantsQuery = useLibraryGrants(libraryId);
  const save = useSetLibraryGrants();
  return (
    <QueryState queries={[educatorsQuery, grantsQuery]}>
      {(educators, grants) => (
        <CollectionSharing
          key={JSON.stringify(grants)}
          noun="videos"
          createdByEducatorId={createdByEducatorId}
          educators={educators}
          grants={grants}
          isSaving={save.isPending}
          onSave={(next) => save.mutate({ id: libraryId, grants: next }, { onSuccess: () => toast.success('Sharing saved'), onError: (e) => toast.error(e.message) })}
        />
      )}
    </QueryState>
  );
}
