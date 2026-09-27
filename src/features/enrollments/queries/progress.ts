import { useQuery } from '@tanstack/react-query';
import * as progressService from '@/features/enrollments/services/progress';
import { useAuth } from '@/features/auth/authStore';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// The signed-in student's watch progress; idle for anyone else.
export function useMyProgress() {
  const { user, role } = useAuth();
  return useQuery({ queryKey: keys.progress.mine(user?._id), queryFn: progressService.listMyProgress, enabled: role === 'student' });
}

export const useMarkLessonComplete = () =>
  useApiMutation(
    ({ courseId, lessonId }: { courseId: string; lessonId: string }) => progressService.markLessonComplete(courseId, lessonId),
    [keys.progress.all]
  );
