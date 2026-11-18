import { http } from '@/api/http';
import type { EducatorCourse, EducatorCourseInput } from '@/features/educator/types';

export const getCourse = (id: string) => http.get<EducatorCourse>(`/educator/courses/${id}`);

export const createCourse = (input: EducatorCourseInput) => http.post<EducatorCourse>('/educator/courses', input);

/** A draft changes in place; a listed course's changes wait for review. */
export const saveCourse = (id: string, input: EducatorCourseInput & { baseVersion?: string }) => http.patch<EducatorCourse>(`/educator/courses/${id}`, input);

export const submitCourse = (id: string) => http.post<EducatorCourse>(`/educator/courses/${id}/submit`);

export const withdrawCourse = (id: string) => http.post<EducatorCourse>(`/educator/courses/${id}/withdraw`);

/** Checks in to the course's editor; answers who else has it open now (co-educators). */
export const checkInToCourse = (id: string) => http.get<{ others: { _id: string; name: string }[] }>(`/educator/courses/${id}/editing`);

/** A new draft of theirs copied from one of their courses; resolves to its id. */
export const duplicateCourse = (id: string, title: string) => http.post<{ _id: string }>(`/educator/courses/${id}/duplicate`, { title });
