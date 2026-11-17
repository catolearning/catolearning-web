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
  useApiMutation(async ({ id, input, submit }: { id?: string; input: EducatorCourseInput; submit: boolean }) => {
    const saved = id ? await coursesService.saveCourse(id, input) : await coursesService.createCourse(input);
    return submit ? coursesService.submitCourse(saved.course._id) : saved;
  }, AFFECTED);

export const useWithdrawCourse = () => useApiMutation((id: string) => coursesService.withdrawCourse(id), AFFECTED);
