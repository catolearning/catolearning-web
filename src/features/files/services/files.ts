import type { FileCollection, LibraryFile, LibraryFilePatch } from '@/features/files/types';
import type { BinReceipt } from '@/features/bin';
import { http } from '@/api/http';
import { LESSON_DOCUMENT_HEADER } from '@/shared/lib/constants';

export const listFileCollections = () => http.get<FileCollection[]>('/file-collections');

export const getFileCollection = (id: string) => http.get<FileCollection>(`/file-collections/${id}`);

export const createFileCollection = (name: string) => http.post<FileCollection>('/file-collections', { name });

export const renameFileCollection = (id: string, name: string) => http.patch<FileCollection>(`/file-collections/${id}`, { name });

/** Its files go with it, to the Bin. 409 while a lesson uses one of them. */
export const deleteFileCollection = (id: string) => http.delete<BinReceipt>(`/file-collections/${id}`);

export const reorderFiles = (collectionId: string, fileIds: string[]) => http.put(`/file-collections/${collectionId}/order`, { fileIds });

/** The Bunny Storage zone's name, shown as the library. */
export const getFileLibrary = () => http.get<{ name: string }>('/file-library');

/** One collection's files, or all of them. */
export const listFiles = (collectionId?: string) => http.get<LibraryFile[]>('/files', { collectionId });

/** One PDF into a collection; it goes on to Bunny Storage. `onProgress` gets 0-100 while it's sent. */
export function uploadFile(collectionId: string, file: File, onProgress: (percent: number) => void = () => {}) {
  const form = new FormData();
  form.append('file', file);
  return http.upload<LibraryFile>(`/file-collections/${collectionId}/files`, form, onProgress);
}

export const updateFile = (id: string, patch: LibraryFilePatch) => http.patch<LibraryFile>(`/files/${id}`, patch);

/** 409 while a lesson uses it. */
export const deleteFile = (id: string) => http.delete<BinReceipt>(`/files/${id}`);

/** The PDF's bytes for the admin preview in the protected viewer. */
export const fetchFileContent = (id: string) => http.getBytes(`/files/${id}/content`, { [LESSON_DOCUMENT_HEADER]: 'view' });

/** Which educators a PDF collection is shared with (Use, or Use and upload). */
export const getFileCollectionGrants = (id: string) => http.get<{ educatorId: string; canUpload: boolean }[]>(`/file-collections/${id}/grants`);
export const setFileCollectionGrants = (id: string, grants: { educatorId: string; canUpload: boolean }[]) =>
  http.put<{ educatorId: string; canUpload: boolean }[]>(`/file-collections/${id}/grants`, { grants });

/** An admin's verdict on an educator's PDF. */
export const reviewFile = (id: string, input: { action: 'approve' } | { action: 'reject'; note: string }) => http.post<LibraryFile>(`/files/${id}/approval`, input);
