import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth';
import * as service from '@/features/tests/services/mockTests';
import type { AdminMockTest, MockTestInput, QuestionInput, TestSeriesInput } from '@/features/tests/types';
import { lockedTests } from '@/features/tests/lib/series';
import { useMemo } from 'react';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// Series list their tests, so a test edit changes them too.
const AFFECTED = [keys.mockTests.all, keys.testSeries.all];

export const useMockTests = () => useQuery({ queryKey: keys.mockTests.list, queryFn: service.listMockTests });

export const useMockTest = (idOrSlug: string) => useQuery({ queryKey: keys.mockTests.detail(idOrSlug), queryFn: () => service.getMockTest(idOrSlug) });

export const useAdminMockTest = (id: string) => useQuery({ queryKey: keys.mockTests.admin(id), queryFn: () => service.getAdminMockTest(id) });

export function useLeaderboard(testId: string | undefined) {
  const { user } = useAuth();
  return useQuery({
    queryKey: keys.mockTests.leaderboard(testId ?? '', user?._id),
    queryFn: () => service.getLeaderboard(testId!),
    enabled: Boolean(testId && user),
  });
}

export const useCreateMockTest = () => useApiMutation((input: MockTestInput) => service.createMockTest(input), AFFECTED);

export const useUpdateMockTest = () =>
  useApiMutation(({ id, input }: { id: string; input: Partial<MockTestInput> }) => service.updateMockTest(id, input), AFFECTED);

// A forced delete also removes students' attempts, so their history and the leaderboard change too.
export const useDeleteMockTest = () =>
  useApiMutation(({ id, force }: { id: string; force?: boolean }) => service.deleteMockTest(id, force), [...AFFECTED, keys.attempts.all]);

export const useDeleteSection = () =>
  useApiMutation(
    ({ testId, sectionId, moveTo }: { testId: string; sectionId: string; moveTo?: string }) => service.deleteSection(testId, sectionId, moveTo),
    [...AFFECTED, keys.bin.all],
  );

/** Admin: who took the test and how each attempt stands. */
// Refreshed every 30s, so students taking the test right now show their progress.
export const useTestAttempts = (id: string) =>
  useQuery({ queryKey: keys.mockTests.attempts(id), queryFn: () => service.listTestAttempts(id), refetchInterval: 30_000 });

export const useSaveQuestion = () =>
  useApiMutation(
    ({ testId, questionId, input }: { testId: string; questionId?: string; input: QuestionInput }) =>
      questionId ? service.updateQuestion(testId, questionId, input) : service.createQuestion(testId, input),
    AFFECTED,
  );

export const useDeleteQuestion = () => useApiMutation(({ testId, questionId }: { testId: string; questionId: string }) => service.deleteQuestion(testId, questionId), AFFECTED);

/** Drag and drop: the list moves at once and rolls back if the server refuses. */
export function useReorderQuestions(testId: string) {
  const queryClient = useQueryClient();
  const key = keys.mockTests.admin(testId);
  return useMutation({
    mutationFn: (order: { id: string; sectionId: string }[]) => service.reorderQuestions(testId, order),
    onMutate: async (order) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<AdminMockTest>(key);
      queryClient.setQueryData<AdminMockTest>(key, (test) => {
        if (!test) return test;
        const byId = new Map(test.questions.map((q) => [q._id, q]));
        return { ...test, questions: order.flatMap(({ id, sectionId }) => (byId.has(id) ? [{ ...byId.get(id)!, sectionId }] : [])) };
      });
      return { previous };
    },
    onError: (_error, _order, context) => queryClient.setQueryData(key, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.mockTests.all }),
  });
}

export const useImportQuestions = () =>
  useApiMutation(({ testId, file }: { testId: string; file: { csv: string } | { json: string } }) => service.importQuestions(testId, file), AFFECTED);

// ---- Test series and access ------------------------------------------------

/**
 * What the user may take, worked out like the server does (mockTestAccess.ts): a test in a
 * published series is locked unless it's a free preview there, or the student owns a series
 * with it (bought, or with a course). Admins take everything.
 */
export function useMockTestAccess() {
  const { user, role } = useAuth();
  const seriesQuery = useTestSeriesList();
  const query = useQuery({ queryKey: keys.mockTests.access(user?._id), queryFn: service.getMockTestAccess, enabled: role === 'student' });
  const locked = useMemo(() => lockedTests(seriesQuery.data ?? []), [seriesQuery.data]);
  const testIds = new Set(query.data?.testIds);
  const seriesIds = new Set(query.data?.seriesIds);
  const isAdmin = role === 'admin';
  return {
    /** Until both are known, pages show nothing that could flip (Buy ↔ Start). */
    isPending: seriesQuery.isPending || (role === 'student' && query.isPending),
    isSuccess: seriesQuery.isSuccess && (role !== 'student' || query.isSuccess),
    /** In a published series and not a free preview: only the series' owners can take it. */
    isLocked: (testId: string) => locked.has(testId),
    /** Whether the user can start the test now. */
    canTake: (testId: string) => isAdmin || !locked.has(testId) || testIds.has(testId),
    /** A locked test the student has through a series. */
    owns: (testId: string) => testIds.has(testId),
    ownsSeries: (seriesId: string) => isAdmin || seriesIds.has(seriesId),
  };
}

// Admins see drafts too, so the role is in the key.
export function useTestSeriesList() {
  const { role } = useAuth();
  return useQuery({ queryKey: [...keys.testSeries.list, role], queryFn: service.listTestSeries });
}

export function useTestSeries(idOrSlug: string) {
  const { role } = useAuth();
  return useQuery({ queryKey: [...keys.testSeries.detail(idOrSlug), role], queryFn: () => service.getTestSeries(idOrSlug), enabled: Boolean(idOrSlug) });
}

const SERIES_AFFECTED = [keys.testSeries.all, keys.coupons.all];

export const useCreateTestSeries = () => useApiMutation((input: TestSeriesInput) => service.createTestSeries(input), SERIES_AFFECTED);

export const useUpdateTestSeries = () =>
  useApiMutation(({ id, input }: { id: string; input: Partial<TestSeriesInput> }) => service.updateTestSeries(id, input), SERIES_AFFECTED);

export const useDeleteTestSeries = () => useApiMutation((id: string) => service.deleteTestSeries(id), [...SERIES_AFFECTED, keys.bin.all]);

