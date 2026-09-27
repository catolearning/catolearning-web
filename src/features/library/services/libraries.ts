import type { Library } from '@/features/library/types';
import { http } from '@/api/http';

export const listLibraries = (filters: { educatorId?: string } = {}) => http.get<Library[]>('/libraries', filters);

/** Resolves to null when the library doesn't exist. */
export const getLibrary = (id: string) => http.get<Library | null>(`/libraries/${id}`);

export const createLibrary = (input: Pick<Library, 'educatorId' | 'name'>) => http.post<Library>('/libraries', input);

/** Rename, or reorder by sending the full videoIds list. */
export const updateLibrary = (id: string, patch: Partial<Pick<Library, 'name' | 'videoIds'>>) => http.patch<Library>(`/libraries/${id}`, patch);

// Deletes the library's videos too (they only ever belong to it). Lessons
// that already picked one keep their own snapshot.
export const deleteLibrary = (id: string) => http.delete(`/libraries/${id}`);
