import type { Educator, EducatorInput } from '@/features/people/types';
import { http } from '@/api/http';

export const listEducators = () => http.get<Educator[]>('/educators');

/** Resolves to null when the educator doesn't exist. */
export const getEducator = (id: string) => http.get<Educator | null>(`/educators/${id}`);

export const createEducator = (input: EducatorInput) => http.post<Educator>('/educators', input);

export const updateEducator = (id: string, input: Partial<EducatorInput>) => http.patch<Educator>(`/educators/${id}`, input);

/** 409 while the educator still owns courses. */
export const deleteEducator = (id: string) => http.delete(`/educators/${id}`);

