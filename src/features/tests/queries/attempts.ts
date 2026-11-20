import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth';
import * as service from '@/features/tests/services/attempts';
import type { AttemptSave } from '@/features/tests/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// A submit changes the student's history, the leaderboard and admin attempt counts.
const AFFECTED = [keys.attempts.all, keys.mockTests.all];

/** The signed-in user's attempts; idle when signed out. */
export function useMyAttempts() {
  const { user } = useAuth();
  return useQuery({ queryKey: keys.attempts.mine(user?._id), queryFn: service.listMyAttempts, enabled: Boolean(user) });
}

/** Questions the signed-in user last answered wrong; idle when signed out. */
export function useMyMistakes() {
  const { user } = useAuth();
  return useQuery({ queryKey: keys.attempts.mistakes(user?._id), queryFn: service.listMyMistakes, enabled: Boolean(user) });
}

// Fresh for a while, so the exam a start just returned isn't fetched again when its screen opens.
// Safe to reuse: the screen merges in the answers the browser remembers and times the clock from dataUpdatedAt.
// A live test's result waits for the end for its rank (`rankAt`); it's fetched again
// a few seconds after then, so the rank appears without a reload.
const RANK_GRACE_MS = 5_000;

export const useAttempt = (id: string) =>
  useQuery({
    queryKey: keys.attempts.detail(id),
    queryFn: () => service.getAttempt(id),
    refetchOnWindowFocus: false,
    staleTime: 30_000,
    refetchInterval: (query) => {
      const attempt = query.state.data;
      if (!attempt || attempt.status !== 'submitted' || !attempt.rankAt) return false;
      return Math.max(Date.parse(attempt.rankAt) - Date.now() + RANK_GRACE_MS, RANK_GRACE_MS);
    },
  });

/** Starts (or resumes) a test; the exam it answers with goes straight into the cache for the exam screen. */
export function useStartAttempt() {
  const queryClient = useQueryClient();
  return useMutation({
    // A test id, or a test inside a live mock test.
    mutationFn: (start: string | { testId: string; liveTestId: string }) =>
      typeof start === 'string' ? service.startAttempt(start) : service.startAttempt(start.testId, start.liveTestId),
    onSuccess: async (attempt) => {
      await queryClient.invalidateQueries({ queryKey: keys.attempts.all });
      // After the invalidation, which would otherwise mark it stale.
      queryClient.setQueryData(keys.attempts.detail(attempt._id), attempt);
    },
  });
}

export const useSubmitAttempt = () => useApiMutation(service.submitAttempt, AFFECTED);

/** Saves answers as the student goes; no refetching, the exam screen holds the truth. */
export const useSaveAttempt = () =>
  useApiMutation(({ id, save, keepalive }: { id: string; save: AttemptSave; keepalive?: boolean }) => service.saveAttempt(id, save, keepalive), []);
