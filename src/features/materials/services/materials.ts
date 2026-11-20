import type { BinReceipt } from '@/features/bin';
import type { MaterialAccess, StudyMaterial, StudyMaterialInput } from '@/features/materials/types';
import { http } from '@/api/http';
import { LESSON_DOCUMENT_HEADER } from '@/shared/lib/constants';

export const listStudyMaterials = () => http.get<StudyMaterial[]>('/study-materials');

/** By id or slug; null when there's no such published one. */
export const getStudyMaterial = (idOrSlug: string) => http.get<StudyMaterial | null>(`/study-materials/${encodeURIComponent(idOrSlug)}`);

export const createStudyMaterial = (input: StudyMaterialInput) => http.post<StudyMaterial>('/study-materials', input);

export const updateStudyMaterial = (id: string, input: Partial<StudyMaterialInput>) => http.patch<StudyMaterial>(`/study-materials/${id}`, input);

export const deleteStudyMaterial = (id: string) => http.delete<BinReceipt>(`/study-materials/${id}`);

/** For the Duplicate window: the title, and the courses whose students get it (titles). */
export const getMaterialDuplicateInfo = (id: string) => http.get<{ title: string; courses: string[] }>(`/study-materials/${id}/duplicate`);

/** A new draft copy; resolves to its id. */
export const duplicateStudyMaterial = (id: string, input: { title: string; includeCourses: boolean }) =>
  http.post<{ _id: string }>(`/study-materials/${id}/duplicate`, input);

export const saveStudyMaterialOrder = (ids: string[]) => http.put<void>('/study-materials/order', { ids });

export const getMyStudyMaterials = () => http.get<MaterialAccess>('/me/study-materials');

/** One of its PDFs, for the protected viewer only (the server refuses requests without the viewer header). */
export const fetchMaterialDocument = (materialId: string, documentId: string) =>
  http.getBytes(`/study-materials/${materialId}/documents/${documentId}`, { [LESSON_DOCUMENT_HEADER]: 'view' });
