import { useQuery } from '@tanstack/react-query';
import * as coursesService from '@/features/educator/services/courses';
import type { EducatorCourseInput } from '@/features/educator/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// An educator's course shows in their panel, the admin's course list (its review) and, once listed, the site.
const AFFECTED = [keys.educatorPanel.all, keys.courses.all];

export const useEducatorCourse = (id: string) => useQuery({ queryKey: keys.educatorPanel.course(id), queryFn: () => coursesService.getCourse(id), enabled: Boolean(id) });

/** Saves (creating the course the first time), then submits it for review when `submit` is set. */
export const useSaveEducatorCourse = () =>
  useApiMutation(async ({ id, input, submit, baseVersion }: { id?: string; input: EducatorCourseInput; submit: boolean; baseVersion?: string }) => {
    const saved = id ? await coursesService.saveCourse(id, { ...input, baseVersion }) : await coursesService.createCourse(input);
    return submit ? coursesService.submitCourse(saved.course._id) : saved;
  }, AFFECTED);

export const useWithdrawCourse = () => useApiMutation((id: string) => coursesService.withdrawCourse(id), AFFECTED);

/** Who else has this course open in their editor, checked every 20s while this one is open and in view. */
export const useCourseEditors = (id: string | undefined) =>
  useQuery({
    queryKey: [...keys.educatorPanel.course(id ?? ''), 'editors'],
    queryFn: () => coursesService.checkInToCourse(id!),
    enabled: Boolean(id),
    refetchInterval: 20_000,
    staleTime: 0,
  });

export const useDuplicateEducatorCourse = () => useApiMutation(({ id, title }: { id: string; title: string }) => coursesService.duplicateCourse(id, title), AFFECTED);
