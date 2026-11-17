import { http } from '@/api/http';
import type { EducatorCourse, EducatorCourseInput } from '@/features/educator/types';

export const getCourse = (id: string) => http.get<EducatorCourse>(`/educator/courses/${id}`);

export const createCourse = (input: EducatorCourseInput) => http.post<EducatorCourse>('/educator/courses', input);

/** A draft changes in place; a listed course's changes wait for review. */
export const saveCourse = (id: string, input: EducatorCourseInput) => http.patch<EducatorCourse>(`/educator/courses/${id}`, input);

export const submitCourse = (id: string) => http.post<EducatorCourse>(`/educator/courses/${id}/submit`);

export const withdrawCourse = (id: string) => http.post<EducatorCourse>(`/educator/courses/${id}/withdraw`);
