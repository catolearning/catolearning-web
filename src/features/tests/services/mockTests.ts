import type { AdminMockTest, AdminQuestion, ImportResult, Leaderboard, MockTestInput, MockTestSummary, QuestionInput } from '@/features/tests/types';
import { http } from '@/api/http';

export const listMockTests = () => http.get<MockTestSummary[]>('/mock-tests');

/** By id or slug. */
export const getMockTest = (idOrSlug: string) => http.get<MockTestSummary>(`/mock-tests/${idOrSlug}`);

/** Admins only: with every question and its answer. */
export const getAdminMockTest = (id: string) => http.get<AdminMockTest>(`/mock-tests/${id}`, { full: 1 });

export const createMockTest = (input: MockTestInput) => http.post<MockTestSummary>('/mock-tests', input);

/** 400 when publishing a test with an empty section. */
export const updateMockTest = (id: string, input: Partial<MockTestInput>) => http.patch<MockTestSummary>(`/mock-tests/${id}`, input);

/** 409 once anyone has attempted it (unpublish instead). */
export const deleteMockTest = (id: string) => http.delete(`/mock-tests/${id}`);

export const createQuestion = (testId: string, input: QuestionInput) => http.post<AdminQuestion>(`/mock-tests/${testId}/questions`, input);

export const updateQuestion = (testId: string, questionId: string, input: Partial<QuestionInput>) =>
  http.patch<AdminQuestion>(`/mock-tests/${testId}/questions/${questionId}`, input);

export const deleteQuestion = (testId: string, questionId: string) => http.delete(`/mock-tests/${testId}/questions/${questionId}`);

export const reorderQuestions = (testId: string, order: { id: string; sectionId: string }[]) =>
  http.patch<void>(`/mock-tests/${testId}/questions/order`, { order });

export const importQuestions = (testId: string, csv: string) => http.post<ImportResult>(`/mock-tests/${testId}/questions/import`, { csv });

export const getLeaderboard = (testId: string) => http.get<Leaderboard>(`/mock-tests/${testId}/leaderboard`);
