import type { FileCollection, LibraryFile, LibraryFilePatch } from '@/features/files/types';
import { http } from '@/api/http';
import { LESSON_DOCUMENT_HEADER } from '@/shared/lib/constants';

export const listFileCollections = () => http.get<FileCollection[]>('/file-collections');

export const getFileCollection = (id: string) => http.get<FileCollection>(`/file-collections/${id}`);

export const createFileCollection = (name: string) => http.post<FileCollection>('/file-collections', { name });

export const renameFileCollection = (id: string, name: string) => http.patch<FileCollection>(`/file-collections/${id}`, { name });

/** 409 while it still holds files. */
export const deleteFileCollection = (id: string) => http.delete(`/file-collections/${id}`);

/** One collection's files, or all of them. */
export const listFiles = (collectionId?: string) => http.get<LibraryFile[]>('/files', { collectionId });

/** One PDF into a collection; it goes on to Bunny Storage. */
export function uploadFile(collectionId: string, file: File) {
  const form = new FormData();
  form.append('file', file);
  return http.post<LibraryFile>(`/file-collections/${collectionId}/files`, form);
}

export const updateFile = (id: string, patch: LibraryFilePatch) => http.patch<LibraryFile>(`/files/${id}`, patch);

/** 409 while a lesson uses it. */
export const deleteFile = (id: string) => http.delete(`/files/${id}`);

/** The PDF's bytes for the admin preview in the protected viewer. */
export const fetchFileContent = (id: string) => http.getBytes(`/files/${id}/content`, { [LESSON_DOCUMENT_HEADER]: 'view' });
