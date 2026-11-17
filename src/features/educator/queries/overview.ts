import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth';
import * as overviewService from '@/features/educator/services/overview';
import type { EducatorProfileInput } from '@/features/educator/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

/** The signed-in educator's profile and courses; with `as`, an admin's read-only look at that educator's. */
export function useEducatorOverview(as?: string) {
  const { user, role } = useAuth();
  return useQuery({
    queryKey: [...keys.educatorPanel.overview(user?._id), as ?? null],
    queryFn: () => overviewService.getOverview(as),
    enabled: role === 'educator' || (role === 'admin' && Boolean(as)),
  });
}

// Their name and photo show on courses and the About page, and in the admin's Educators list.
export const useUpdateEducatorProfile = () =>
  useApiMutation((input: EducatorProfileInput) => overviewService.updateProfile(input), [keys.educatorPanel.all, keys.educators.all, keys.courses.all]);
