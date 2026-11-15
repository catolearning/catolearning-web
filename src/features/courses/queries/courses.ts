import { useQuery } from '@tanstack/react-query';
import * as coursesService from '@/features/courses/services/courses';
import type { CourseFilters } from '@/features/courses/services/courses';
import type { CourseInput } from '@/features/courses/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// Course titles/counts also appear on educators, enrollments, payments and
// dashboards, so course writes refresh those too.
const AFFECTED = [keys.courses.all, keys.educators.all, keys.enrollments.all, keys.payments.all, keys.dashboard.all];

export const useCourses = (filters: CourseFilters = {}) =>
  useQuery({ queryKey: keys.courses.list(filters), queryFn: () => coursesService.listCourses(filters) });

/** Signed player links last 10 minutes (src/server/bunny.ts); pages that play lessons refetch them this often. */
export const LINK_REFRESH_MS = 5 * 60 * 1000;

/** `refreshEveryMs` keeps a long-open page's signed player links from expiring. */
export const useCourse = (id: string, { refreshEveryMs }: { refreshEveryMs?: number } = {}) =>
  useQuery({
    queryKey: keys.courses.detail(id),
    queryFn: () => coursesService.getCourse(id),
    enabled: Boolean(id),
    refetchInterval: refreshEveryMs,
    refetchOnWindowFocus: Boolean(refreshEveryMs),
  });

export const usePlatformStats = () => useQuery({ queryKey: keys.courses.platformStats, queryFn: coursesService.getPlatformStats });

export const useSaveCourse = () =>
  useApiMutation(
    ({ id, input }: { id?: string; input: CourseInput }) => (id ? coursesService.updateCourse(id, input) : coursesService.createCourse(input)),
    AFFECTED
  );

export const useDeleteCourse = () => useApiMutation(coursesService.deleteCourse, AFFECTED);

export const useRateCourse = () =>
  useApiMutation(({ courseId, rating }: { courseId: string; rating: number }) => coursesService.rateCourse(courseId, rating), [keys.courses.all, keys.dashboard.all]);

// Bunny's numbers are cached on the server (an hour for retention), so this needn't refetch often.
export const useCourseAnalytics = (id: string) => useQuery({ queryKey: keys.courses.analytics(id), queryFn: () => coursesService.getCourseAnalytics(id), staleTime: 5 * 60_000 });
