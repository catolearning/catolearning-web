import type { Library } from '@/features/library/types';
import { db, mockRequest } from '@/api/mock/db';

// Backend: GET /libraries?educatorId=, GET /libraries/:id, POST /libraries,
// PATCH /libraries/:id, DELETE /libraries/:id.

export const listLibraries = (filters: { educatorId?: string } = {}) =>
  mockRequest(() => db.all('libraries').filter((l) => !filters.educatorId || l.educatorId === filters.educatorId));

/** Resolves to null when the library doesn't exist. */
export const getLibrary = (id: string) => mockRequest((): Library | null => db.find('libraries', id) ?? null);

export const createLibrary = (input: Pick<Library, 'educatorId' | 'name'>) =>
  mockRequest(() => db.insert('libraries', { ...input, videoIds: [], createdAt: new Date().toISOString() }));

/** Rename, or reorder by sending the full videoIds list. */
export const updateLibrary = (id: string, patch: Partial<Pick<Library, 'name' | 'videoIds'>>) =>
  mockRequest(() => db.update('libraries', id, patch));

// A video only ever belongs to the library it was uploaded into, so
// deleting the library deletes its videos too. Lessons that already picked
// one keep their own snapshot and are unaffected.
export const deleteLibrary = (id: string) =>
  mockRequest(() => {
    const library = db.get('libraries', id);
    const videoIds = new Set(library.videoIds);
    db.removeWhere('videos', (v) => videoIds.has(v._id));
    db.remove('libraries', id);
  });
