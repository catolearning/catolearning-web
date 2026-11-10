import { useQuery } from '@tanstack/react-query';
import * as service from '@/features/files/services/files';
import type { LibraryFilePatch } from '@/features/files/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// A file change also changes collection counts, and renames reach the
// courses whose lessons show the file.
const AFFECTED = [keys.files.all, keys.fileCollections.all, keys.courses.all];

export const useFileCollections = () => useQuery({ queryKey: keys.fileCollections.list, queryFn: service.listFileCollections });

export const useFileCollection = (id: string) => useQuery({ queryKey: keys.fileCollections.detail(id), queryFn: () => service.getFileCollection(id) });

export const useFiles = (collectionId?: string) => useQuery({ queryKey: keys.files.list(collectionId), queryFn: () => service.listFiles(collectionId) });

export const useCreateFileCollection = () => useApiMutation(service.createFileCollection, [keys.fileCollections.all]);

export const useRenameFileCollection = () =>
  useApiMutation(({ id, name }: { id: string; name: string }) => service.renameFileCollection(id, name), [keys.fileCollections.all, keys.files.all]);

export const useDeleteFileCollection = () => useApiMutation(service.deleteFileCollection, [keys.fileCollections.all]);

export const useUploadFile = () => useApiMutation(({ collectionId, file }: { collectionId: string; file: File }) => service.uploadFile(collectionId, file), AFFECTED);

export const useUpdateFile = () => useApiMutation(({ id, patch }: { id: string; patch: LibraryFilePatch }) => service.updateFile(id, patch), AFFECTED);

export const useDeleteFile = () => useApiMutation(service.deleteFile, AFFECTED);

/** Loader for the protected viewer's admin preview (not cached). */
export const fileContentLoader = (id: string) => () => service.fetchFileContent(id);
