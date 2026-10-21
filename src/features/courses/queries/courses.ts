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

/** `refreshEveryMs` keeps a long-open page's signed player links from expiring (they last 2 hours). */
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
