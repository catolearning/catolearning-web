import type { Course, CourseInput, PlatformStats } from '@/features/courses/types';
import { db, mockRequest } from '@/api/mock/db';
import { toCourse } from '@/api/mock/relations';

// Backend: GET /courses?educatorId=&search=&published=, GET /courses/:id,
// POST /courses, PATCH /courses/:id, DELETE /courses/:id, GET /stats/platform.

export interface CourseFilters {
  educatorId?: string;
  search?: string;
  /** Storefront lists pass true so drafts stay hidden. */
  publishedOnly?: boolean;
}

export const listCourses = (filters: CourseFilters = {}) =>
  mockRequest((): Course[] => {
    const search = filters.search?.trim().toLowerCase();
    return db
      .all('courses')
      .filter((c) => !filters.educatorId || c.educatorId === filters.educatorId)
      .filter((c) => !filters.publishedOnly || c.isPublished)
      .filter((c) => !search || c.courseTitle.toLowerCase().includes(search))
      .map(toCourse);
  });

/** Resolves to null when the course doesn't exist. */
export const getCourse = (id: string) =>
  mockRequest((): Course | null => {
    const row = db.find('courses', id);
    return row ? toCourse(row) : null;
  });

export const createCourse = (input: CourseInput) =>
  mockRequest(() => toCourse(db.insert('courses', { ...input, courseRatings: [], createdAt: new Date().toISOString() })));

export const updateCourse = (id: string, input: CourseInput) => mockRequest(() => toCourse(db.update('courses', id, input)));

export const deleteCourse = (id: string) => mockRequest(() => db.remove('courses', id));

// Site-wide aggregates for the homepage's social-proof numbers — computed
// from real records, not invented figures.
export const getPlatformStats = () =>
  mockRequest((): PlatformStats => {
    const courses = db.all('courses').filter((c) => c.isPublished);
    const allRatings = courses.flatMap((c) => c.courseRatings.map((r) => r.rating));
    return {
      totalStudents: courses.reduce((sum, c) => sum + toCourse(c).enrollmentCount, 0),
      totalCourses: courses.length,
      averageRating: allRatings.length ? (allRatings.reduce((sum, r) => sum + r, 0) / allRatings.length).toFixed(1) : '0.0',
    };
  });
