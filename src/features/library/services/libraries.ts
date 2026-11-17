import type { Library, PendingUploads, Video } from '@/features/library/types';
import { http } from '@/api/http';

export const listLibraries = () => http.get<Library[]>('/libraries');

/** Resolves to null when the library doesn't exist. */
export const getLibrary = (id: string) => http.get<Library | null>(`/libraries/${id}`);

export const createLibrary = (input: Pick<Library, 'name'>) => http.post<Library>('/libraries', input);

/** Rename, or reorder by sending the full videoIds list. */
export const updateLibrary = (id: string, patch: Partial<Pick<Library, 'name' | 'videoIds'>>) => http.patch<Library>(`/libraries/${id}`, patch);

// Deletes the library's videos too (they only ever belong to it). Lessons
// that already picked one keep their own snapshot.
export const deleteLibrary = (id: string) => http.delete(`/libraries/${id}`);

// ---- Sharing with educators, and their uploads' approval ------------------

export type CollectionGrant = { educatorId: string; canUpload: boolean };

/** Which educators a video collection is shared with (Use, or Use and upload). */
export const getLibraryGrants = (id: string) => http.get<CollectionGrant[]>(`/libraries/${id}/grants`);
export const setLibraryGrants = (id: string, grants: CollectionGrant[]) => http.put<CollectionGrant[]>(`/libraries/${id}/grants`, { grants });

/** Educators' videos and PDFs waiting for an admin's approval. */
export const getPendingUploads = () => http.get<PendingUploads>('/library-approvals');

export type ApprovalAction = { action: 'approve' } | { action: 'reject'; note: string };
export const reviewVideo = (id: string, input: ApprovalAction) => http.post<Video>(`/videos/${id}/approval`, input);
