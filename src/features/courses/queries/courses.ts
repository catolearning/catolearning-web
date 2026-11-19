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

// The order shows on the home page and the course list too (both read courses).
export const useSaveCourseOrder = () => useApiMutation(coursesService.saveCourseOrder, [keys.courses.all]);

// Reviewing changes the course, the educator's panel (its status) and, once applied, the site.
export const useReviewCourse = () =>
  useApiMutation(
    ({ id, input }: { id: string; input: Parameters<typeof coursesService.reviewCourse>[1] }) => coursesService.reviewCourse(id, input),
    [...AFFECTED, keys.educatorPanel.all]
  );

export const useProposedChanges = (id: string, educatorId: string | undefined, enabled: boolean) =>
  useQuery({
    queryKey: ['courses', 'proposed', id],
    queryFn: () => coursesService.getProposedChanges(id, educatorId!),
    enabled: enabled && Boolean(educatorId),
  });

export const useRateCourse = () =>
  useApiMutation(({ courseId, rating }: { courseId: string; rating: number }) => coursesService.rateCourse(courseId, rating), [keys.courses.all, keys.dashboard.all]);

// Bunny's numbers are cached on the server (an hour for retention), so this needn't refetch often.
/** `scope: 'educator'` reads it through the educator panel's API, which only answers for their own courses. */
export const useCourseAnalytics = (id: string, scope: 'admin' | 'educator' = 'admin') =>
  useQuery({
    queryKey: [...keys.courses.analytics(id), scope],
    queryFn: () => (scope === 'educator' ? coursesService.getEducatorCourseAnalytics(id) : coursesService.getCourseAnalytics(id)),
    staleTime: 5 * 60_000,
  });

export const useDuplicateInfo = (id: string, enabled: boolean) =>
  useQuery({ queryKey: keys.courses.duplicateInfo(id), queryFn: () => coursesService.getDuplicateInfo(id), enabled });

// The copy can join the original's series, whose course lists then change too.
export const useDuplicateCourse = () =>
  useApiMutation(
    ({ id, input }: { id: string; input: { title: string; includeSeries: boolean } }) => coursesService.duplicateCourse(id, input),
    [...AFFECTED, keys.testSeries.all, keys.liveSeries.all]
  );
