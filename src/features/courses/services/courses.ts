import type { Course, CourseInput, PlatformStats, CourseAnalytics } from '@/features/courses/types';
import { http } from '@/api/http';

export interface CourseFilters {
  educatorId?: string;
  search?: string;
  /** Storefront lists pass true so drafts stay hidden (coming-soon courses still show, last). */
  publishedOnly?: boolean;
}

export const listCourses = (filters: CourseFilters = {}) =>
  http.get<Course[]>('/courses', { educatorId: filters.educatorId, search: filters.search, published: filters.publishedOnly || undefined });

/** Resolves to null when the course doesn't exist (or is a draft you can't see). */
export const getCourse = (id: string) => http.get<Course | null>(`/courses/${id}`);

export const createCourse = (input: CourseInput) => http.post<Course>('/courses', input);

export const updateCourse = (id: string, input: CourseInput) => http.patch<Course>(`/courses/${id}`, input);

export const deleteCourse = (id: string) => http.delete(`/courses/${id}`);

// Site-wide aggregates for the homepage's social-proof numbers.
export const getPlatformStats = () => http.get<PlatformStats>('/stats/platform');

/** The signed-in student's 1–5 star rating for a course they're enrolled in. */
export const rateCourse = (courseId: string, rating: number) => http.post<{ courseId: string; rating: number }>(`/me/ratings/${courseId}`, { rating });

export const getCourseAnalytics = (id: string) => http.get<CourseAnalytics>(`/courses/${id}/analytics`);

/** An admin acting on an educator's submission: send it back with a note, or put a live course's proposed changes live. */
export const reviewCourse = (id: string, input: { action: 'return'; note: string } | { action: 'apply' }) => http.post<Course>(`/courses/${id}/review`, input);

/** The educator's proposed changes to a listed course, read through their panel's API (admins may, read only). */
export const getProposedChanges = (id: string, educatorId: string) =>
  http.get<{ pendingEdit: Pick<CourseInput, 'courseTitle' | 'courseDescription' | 'courseThumbnail' | 'courseContent'> | null }>(
    `/educator/courses/${id}?as=${encodeURIComponent(educatorId)}`
  );

/** The same for an educator's own course, from their panel (`as`: an admin looking at that educator's panel). */
export const getEducatorCourseAnalytics = (id: string, as?: string) =>
  http.get<CourseAnalytics>(`/educator/courses/${id}/analytics${as ? `?as=${encodeURIComponent(as)}` : ''}`);
