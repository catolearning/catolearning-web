'use client';

import { CollectionSharing } from '@/features/library';
import { useEducators } from '@/features/people';
import { useFileCollectionGrants, useSetFileCollectionGrants } from '@/features/files/queries/files';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';

/** A PDF collection's sharing with educators, loaded and saved (the video collection's twin). */
export default function FileCollectionSharing({ collectionId, createdByEducatorId }: { collectionId: string; createdByEducatorId?: string | null }) {
  const toast = useToast();
  const educatorsQuery = useEducators();
  const grantsQuery = useFileCollectionGrants(collectionId);
  const save = useSetFileCollectionGrants();
  return (
    <QueryState queries={[educatorsQuery, grantsQuery]}>
      {(educators, grants) => (
        <CollectionSharing
          key={JSON.stringify(grants)}
          noun="PDFs"
          createdByEducatorId={createdByEducatorId}
          educators={educators}
          grants={grants}
          isSaving={save.isPending}
          onSave={(next) => save.mutate({ id: collectionId, grants: next }, { onSuccess: () => toast.success('Sharing saved'), onError: (e) => toast.error(e.message) })}
        />
      )}
    </QueryState>
  );
}
