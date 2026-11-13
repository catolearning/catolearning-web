import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth';
import * as service from '@/features/tests/services/mockTests';
import type { AdminMockTest, MockTestInput, QuestionInput } from '@/features/tests/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

const AFFECTED = [keys.mockTests.all];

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
