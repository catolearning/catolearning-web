import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as progressService from '@/features/enrollments/services/progress';
import { useAuth } from '@/features/auth';
import { keys } from '@/shared/query/keys';
import type { CourseProgress } from '@/features/enrollments/types';

// The signed-in student's watch progress; idle for anyone else.
export function useMyProgress() {
  const { user, role } = useAuth();
  return useQuery({ queryKey: keys.progress.mine(user?._id), queryFn: progressService.listMyProgress, enabled: role === 'student' });
}


/**
 * Marks a lesson done or not done. The tick changes at once (optimistic) and
 * rolls back if the server refuses; the student's progress list is the cache.
 */
export function useSetLessonComplete() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const key = keys.progress.mine(user?._id);
  return useMutation({
    mutationFn: ({ courseId, lessonId, done }: { courseId: string; lessonId: string; done: boolean }) =>
      done ? progressService.markLessonComplete(courseId, lessonId) : progressService.unmarkLessonComplete(courseId, lessonId),
    onMutate: async ({ courseId, lessonId, done }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<CourseProgress[]>(key);
      queryClient.setQueryData<CourseProgress[]>(key, (list = []) => {
        const current = list.find((p) => p.courseId === courseId)?.lessonCompleted ?? [];
        const next = done ? [...new Set([...current, lessonId])] : current.filter((id) => id !== lessonId);
        return [...list.filter((p) => p.courseId !== courseId), { courseId, lessonCompleted: next }];
      });
      return { previous };
    },
    onError: (_error, _vars, context) => queryClient.setQueryData(key, context?.previous),
    // Enrollment tables show progress counts too.
    onSettled: () => Promise.all([queryClient.invalidateQueries({ queryKey: keys.progress.all }), queryClient.invalidateQueries({ queryKey: keys.enrollments.all })]),
  });
}
