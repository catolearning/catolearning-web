import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as service from '@/features/files/services/files';
import type { LibraryFile, LibraryFilePatch } from '@/features/files/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// A file change also changes collection counts, and renames reach the
// courses whose lessons show the file.
const AFFECTED = [keys.files.all, keys.fileCollections.all, keys.courses.all];

export const useFileLibrary = () => useQuery({ queryKey: keys.fileCollections.library, queryFn: service.getFileLibrary, staleTime: Infinity });

export const useFileCollections = ({ enabled = true }: { enabled?: boolean } = {}) =>
  useQuery({ queryKey: keys.fileCollections.list, queryFn: service.listFileCollections, enabled });

export const useFileCollection = (id: string) => useQuery({ queryKey: keys.fileCollections.detail(id), queryFn: () => service.getFileCollection(id) });

export const useFiles = (collectionId?: string, { enabled = true }: { enabled?: boolean } = {}) =>
  useQuery({ queryKey: keys.files.list(collectionId), queryFn: () => service.listFiles(collectionId), enabled });

export const useCreateFileCollection = () => useApiMutation(service.createFileCollection, [keys.fileCollections.all]);

export const useRenameFileCollection = () =>
  useApiMutation(({ id, name }: { id: string; name: string }) => service.renameFileCollection(id, name), [keys.fileCollections.all, keys.files.all]);

export const useDeleteFileCollection = () => useApiMutation(service.deleteFileCollection, [keys.fileCollections.all, keys.files.all]);

export const useUploadFile = () =>
  useApiMutation(
    ({ collectionId, file, onProgress }: { collectionId: string; file: File; onProgress?: (percent: number) => void }) =>
      service.uploadFile(collectionId, file, onProgress),
    AFFECTED,
  );

// Optimistic, like reordering a video collection: the grid shows the new order at once.
export function useReorderFiles() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ collectionId, fileIds }: { collectionId: string; fileIds: string[] }) => service.reorderFiles(collectionId, fileIds),
    onMutate: async ({ collectionId, fileIds }) => {
      const queryKey = keys.files.list(collectionId);
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<LibraryFile[]>(queryKey);
      if (previous) {
        const byId = new Map(previous.map((f) => [f._id, f]));
        queryClient.setQueryData(queryKey, fileIds.flatMap((id, position) => (byId.has(id) ? [{ ...byId.get(id)!, position }] : [])));
      }
      return { previous };
    },
    onError: (_error, { collectionId }, context) => queryClient.setQueryData(keys.files.list(collectionId), context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.files.all }),
  });
}

export const useUpdateFile = () => useApiMutation(({ id, patch }: { id: string; patch: LibraryFilePatch }) => service.updateFile(id, patch), AFFECTED);

export const useDeleteFile = () => useApiMutation(service.deleteFile, AFFECTED);

/** Loader for the protected viewer's admin preview (not cached). */
export const fileContentLoader = (id: string) => () => service.fetchFileContent(id);

// ---- Sharing with educators, and their uploads' approval ------------------

const SHARING_AFFECTED = [keys.fileCollections.all, keys.files.all, keys.libraries.pending, keys.educatorPanel.all];

export const useFileCollectionGrants = (id: string) => useQuery({ queryKey: keys.fileCollections.grants(id), queryFn: () => service.getFileCollectionGrants(id) });
export const useSetFileCollectionGrants = () =>
  useApiMutation(({ id, grants }: { id: string; grants: { educatorId: string; canUpload: boolean }[] }) => service.setFileCollectionGrants(id, grants), SHARING_AFFECTED);
export const useReviewFile = () =>
  useApiMutation(({ id, input }: { id: string; input: Parameters<typeof service.reviewFile>[1] }) => service.reviewFile(id, input), SHARING_AFFECTED);
