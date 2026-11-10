import { useQuery } from '@tanstack/react-query';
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

export const useAttempt = (id: string) => useQuery({ queryKey: keys.attempts.detail(id), queryFn: () => service.getAttempt(id), refetchOnWindowFocus: false });

export const useStartAttempt = () => useApiMutation(service.startAttempt, [keys.attempts.all]);

export const useSubmitAttempt = () => useApiMutation(service.submitAttempt, AFFECTED);

/** Saves answers as the student goes; no refetching, the exam screen holds the truth. */
export const useSaveAttempt = () =>
  useApiMutation(({ id, save, keepalive }: { id: string; save: AttemptSave; keepalive?: boolean }) => service.saveAttempt(id, save, keepalive), []);
