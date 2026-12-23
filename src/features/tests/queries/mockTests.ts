import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth';
import * as service from '@/features/tests/services/mockTests';
import type { AdminMockTest, LiveSeriesInput, LiveTestBulkInput, LiveTestInput, MockTestInput, QuestionInput, TestSeriesInput } from '@/features/tests/types';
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

export const useMockTestDuplicateInfo = (id: string, enabled: boolean) =>
  useQuery({ queryKey: keys.mockTests.duplicateInfo(id), queryFn: () => service.getMockTestDuplicateInfo(id), enabled });

export const useDuplicateMockTest = () =>
  useApiMutation(({ id, input }: { id: string; input: { title: string } }) => service.duplicateMockTest(id, input), AFFECTED);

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
  const liveQuery = useLiveTests();
  const query = useQuery({ queryKey: keys.mockTests.access(user?._id), queryFn: service.getMockTestAccess, enabled: role === 'student' });
  // Papers of a live test series are its buyers' too (a test series' free preview still opens them).
  const locked = useMemo(() => lockedTests(seriesQuery.data ?? [], liveQuery.data ?? []), [seriesQuery.data, liveQuery.data]);
  const testIds = new Set(query.data?.testIds);
  const seriesIds = new Set(query.data?.seriesIds);
  const liveSeriesIds = new Set(query.data?.liveSeriesIds);
  const isAdmin = role === 'admin';
  return {
    /** Until both are known, pages show nothing that could flip (Buy ↔ Start). */
    isPending: seriesQuery.isPending || liveQuery.isPending || (role === 'student' && query.isPending),
    isSuccess: seriesQuery.isSuccess && liveQuery.isSuccess && (role !== 'student' || query.isSuccess),
    /** In a published series and not a free preview: only the series' owners can take it. */
    isLocked: (testId: string) => locked.has(testId),
    /** Whether the user can start the test now. */
    canTake: (testId: string) => isAdmin || !locked.has(testId) || testIds.has(testId),
    /** A locked test the student has through a series. */
    owns: (testId: string) => testIds.has(testId),
    ownsSeries: (seriesId: string) => isAdmin || seriesIds.has(seriesId),
    ownsLiveSeries: (liveSeriesId: string) => isAdmin || liveSeriesIds.has(liveSeriesId),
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

export const useSaveTestSeriesOrder = () => useApiMutation((ids: string[]) => service.saveTestSeriesOrder(ids), [keys.testSeries.all]);


// ---- Live mock tests ------------------------------------------------------------

export function useLiveTests() {
  const { role } = useAuth();
  return useQuery({ queryKey: keys.liveTests.list(role), queryFn: service.listLiveTests });
}

export function useLiveTest(id: string) {
  const { role } = useAuth();
  return useQuery({ queryKey: keys.liveTests.detail(id, role), queryFn: () => service.getLiveTest(id) });
}

/** The live rank list (empty until the live test ends); idle when signed out. */
export function useLiveLeaderboard(id: string, enabled = true) {
  const { user } = useAuth();
  return useQuery({ queryKey: keys.liveTests.leaderboard(id, user?._id), queryFn: () => service.getLiveLeaderboard(id), enabled: enabled && Boolean(user) });
}

/** Which live tests the signed-in student asked to be reminded about. */
export function useMyLiveRegistrations() {
  const { user } = useAuth();
  const query = useQuery({ queryKey: keys.liveTests.mine(user?._id), queryFn: service.listMyLiveRegistrations, enabled: Boolean(user) });
  const ids = new Set(query.data);
  return { ...query, isRegistered: (id: string) => ids.has(id) };
}

export const useRegisterForLiveTest = () =>
  useApiMutation(({ id, on }: { id: string; on: boolean }) => (on ? service.registerForLiveTest(id) : service.unregisterFromLiveTest(id)), [keys.liveTests.all]);

// A schedule change shows on the mock tests page and reserves (or frees) the test.
const LIVE_AFFECTED = [keys.liveTests.all, keys.liveSeries.all, keys.mockTests.all, keys.bin.all];

export const useCreateLiveTest = () => useApiMutation((input: LiveTestInput) => service.createLiveTest(input), LIVE_AFFECTED);

export const useUpdateLiveTest = () =>
  useApiMutation(({ id, input }: { id: string; input: Partial<LiveTestInput> }) => service.updateLiveTest(id, input), LIVE_AFFECTED);

export const useDeleteLiveTest = () => useApiMutation((id: string) => service.deleteLiveTest(id), LIVE_AFFECTED);

export const useCreateLiveTestsBulk = () => useApiMutation((input: LiveTestBulkInput) => service.createLiveTestsBulk(input), LIVE_AFFECTED);

/** A series' overall live rank; idle when signed out or before any of its live tests has ended. */
export function useSeriesLiveRank(seriesId: string, enabled = true) {
  const { user } = useAuth();
  return useQuery({ queryKey: keys.liveTests.seriesRank(seriesId, user?._id), queryFn: () => service.getSeriesLiveRank(seriesId), enabled: enabled && Boolean(user) });
}

// ---- Live test series ---------------------------------------------------------------

export function useLiveSeriesList() {
  const { role } = useAuth();
  return useQuery({ queryKey: keys.liveSeries.list(role), queryFn: service.listLiveSeries });
}

export function useLiveSeries(idOrSlug: string) {
  const { role } = useAuth();
  return useQuery({ queryKey: keys.liveSeries.detail(idOrSlug, role), queryFn: () => service.getLiveSeries(idOrSlug), enabled: Boolean(idOrSlug) });
}

// Live tests show their live series' name, and coupons can name a live series.
const LIVE_SERIES_AFFECTED = [keys.liveSeries.all, keys.liveTests.all, keys.coupons.all];

export const useCreateLiveSeries = () => useApiMutation((input: LiveSeriesInput) => service.createLiveSeries(input), LIVE_SERIES_AFFECTED);

export const useUpdateLiveSeries = () =>
  useApiMutation(({ id, input }: { id: string; input: Partial<LiveSeriesInput> }) => service.updateLiveSeries(id, input), LIVE_SERIES_AFFECTED);

export const useDeleteLiveSeries = () => useApiMutation((id: string) => service.deleteLiveSeries(id), [...LIVE_SERIES_AFFECTED, keys.bin.all]);

export const useSaveLiveSeriesOrder = () => useApiMutation((ids: string[]) => service.saveLiveSeriesOrder(ids), [keys.liveSeries.all]);

// ---- Educators' tests and their review ----------------------------------

export function useEducatorTests() {
  const { user, role } = useAuth();
  return useQuery({ queryKey: keys.mockTests.mine(user?._id), queryFn: service.listMyTests, enabled: role === 'educator' });
}

export const useTestStats = (id: string) => useQuery({ queryKey: keys.mockTests.stats(id), queryFn: () => service.getTestStats(id) });

export const useReviseTest = () => useApiMutation((id: string) => service.reviseTest(id), AFFECTED);
export const useSubmitTest = () => useApiMutation((id: string) => service.submitTest(id), AFFECTED);
export const useWithdrawTest = () => useApiMutation((id: string) => service.withdrawTest(id), AFFECTED);
export const useReviewTest = () =>
  useApiMutation(({ id, input }: { id: string; input: Parameters<typeof service.reviewTest>[1] }) => service.reviewTest(id, input), AFFECTED);
