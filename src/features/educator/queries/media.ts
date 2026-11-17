import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth';
import * as mediaService from '@/features/educator/services/media';
import type { CollectionKind } from '@/features/educator/services/media';
import type { UploadedVideo } from '@/features/library';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// An educator's uploads also show in the admin's Video and File Libraries (and their approvals), and
// lessons show their names.
const AFFECTED = [keys.educatorPanel.all, keys.libraries.all, keys.videos.all, keys.fileCollections.all, keys.files.all, keys.courses.all];

/** What they see of the libraries; refetched while one of their videos is still encoding. */
export function useEducatorLibrary(as?: string) {
  const { user, role } = useAuth();
  return useQuery({
    queryKey: [...keys.educatorPanel.media(user?._id), as ?? null],
    queryFn: () => mediaService.getLibrary(as),
    enabled: role === 'educator' || (role === 'admin' && Boolean(as)),
    refetchInterval: (query) =>
      query.state.data?.videoCollections.some((c) => c.videos.some((v) => v.uploadedByMe && (v.status === 'uploading' || v.status === 'processing'))) ? 10_000 : false,
  });
}

export const useCreateCollection = () => useApiMutation(({ kind, name }: { kind: CollectionKind; name: string }) => mediaService.createCollection(kind, name), AFFECTED);
export const useRenameCollection = () =>
  useApiMutation(({ kind, id, name }: { kind: CollectionKind; id: string; name: string }) => mediaService.renameCollection(kind, id, name), AFFECTED);
export const useDeleteCollection = () => useApiMutation(({ kind, id }: { kind: CollectionKind; id: string }) => mediaService.deleteCollection(kind, id), AFFECTED);

export const useRegisterVideo = () => useApiMutation((upload: UploadedVideo) => mediaService.registerVideo(upload), AFFECTED);
export const useRenameVideo = () => useApiMutation(({ id, name }: { id: string; name: string }) => mediaService.renameVideo(id, name), AFFECTED);
export const useDeleteVideo = () => useApiMutation((id: string) => mediaService.deleteVideo(id), AFFECTED);
export const useUploadEducatorFile = () =>
  useApiMutation(
    ({ collectionId, file, onProgress }: { collectionId: string; file: File; onProgress: (percent: number) => void }) => mediaService.uploadFile(collectionId, file, onProgress),
    AFFECTED
  );
export const useRenameFile = () => useApiMutation(({ id, name }: { id: string; name: string }) => mediaService.renameFile(id, name), AFFECTED);
export const useDeleteFile = () => useApiMutation((id: string) => mediaService.deleteFile(id), AFFECTED);
