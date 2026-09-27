import type { Educator, EducatorInput } from '@/features/people/types';
import { db, mockRequest } from '@/api/mock/db';
import { toEducator } from '@/api/mock/relations';

// Backend: GET /educators, GET /educators/:id, POST /educators,
// PATCH /educators/:id, DELETE /educators/:id.

export const listEducators = () => mockRequest(() => db.all('educators').map(toEducator));

/** Resolves to null when the educator doesn't exist. */
export const getEducator = (id: string) =>
  mockRequest((): Educator | null => {
    const row = db.find('educators', id);
    return row ? toEducator(row) : null;
  });

export const createEducator = (input: EducatorInput) => mockRequest(() => toEducator(db.insert('educators', input)));

export const updateEducator = (id: string, input: Partial<EducatorInput>) => mockRequest(() => toEducator(db.update('educators', id, input)));

export const deleteEducator = (id: string) => mockRequest(() => db.remove('educators', id));
