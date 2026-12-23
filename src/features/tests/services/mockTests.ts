import type {
  TestStats,
  AdminAttempt,
  AdminMockTest,
  AdminQuestion,
  ImportResult,
  Leaderboard,
  LiveSeries,
  LiveSeriesInput,
  LiveTest,
  LiveTestBulkInput,
  LiveTestInput,
  SeriesLiveRank,
  MockTestAccess,
  MockTestInput,
  MockTestSummary,
  QuestionInput,
  TestSeries,
  TestSeriesInput,
} from '@/features/tests/types';
import { http } from '@/api/http';
import type { BinReceipt } from '@/features/bin';

export const listMockTests = () => http.get<MockTestSummary[]>('/mock-tests');

/** By id or slug. */
export const getMockTest = (idOrSlug: string) => http.get<MockTestSummary>(`/mock-tests/${idOrSlug}`);

/** Admins only: with every question and its answer. */
export const getAdminMockTest = (id: string) => http.get<AdminMockTest>(`/mock-tests/${id}`, { full: 1 });

export const createMockTest = (input: MockTestInput) => http.post<MockTestSummary>('/mock-tests', input);

/** For the Duplicate window: the test's title. */
export const getMockTestDuplicateInfo = (id: string) => http.get<{ title: string }>(`/mock-tests/${id}/duplicate`);

/** A new draft copy with the same sections and questions. */
export const duplicateMockTest = (id: string, input: { title: string }) => http.post<{ _id: string }>(`/mock-tests/${id}/duplicate`, input);

/** 400 when publishing a test with an empty section. */
export const updateMockTest = (id: string, input: Partial<MockTestInput>) => http.patch<MockTestSummary>(`/mock-tests/${id}`, input);

/** 409 once anyone has attempted it, unless `force` (which also deletes their attempts). */
export const deleteMockTest = (id: string, force = false) => http.delete(`/mock-tests/${id}${force ? '?force=1' : ''}`);

/** Removes a section with its questions: `moveTo` moves them to another section first; otherwise all go to the Bin together. */
export const deleteSection = (testId: string, sectionId: string, moveTo?: string) =>
  http.delete<{ moved: number; to: string } | { binItemId: string; label: string }>(
    `/mock-tests/${testId}/sections/${sectionId}${moveTo ? `?moveTo=${encodeURIComponent(moveTo)}` : ''}`,
  );

/** Admin: everyone's attempts at the test, newest first. */
export const listTestAttempts = (id: string) => http.get<AdminAttempt[]>(`/mock-tests/${id}/attempts`);

export const createQuestion = (testId: string, input: QuestionInput) => http.post<AdminQuestion>(`/mock-tests/${testId}/questions`, input);

export const updateQuestion = (testId: string, questionId: string, input: Partial<QuestionInput>) =>
  http.patch<AdminQuestion>(`/mock-tests/${testId}/questions/${questionId}`, input);

export const deleteQuestion = (testId: string, questionId: string) => http.delete(`/mock-tests/${testId}/questions/${questionId}`);

export const reorderQuestions = (testId: string, order: { id: string; sectionId: string }[]) =>
  http.patch<void>(`/mock-tests/${testId}/questions/order`, { order });

export const importQuestions = (testId: string, file: { csv: string } | { json: string }) =>
  http.post<ImportResult>(`/mock-tests/${testId}/questions/import`, file);

export const getLeaderboard = (testId: string) => http.get<Leaderboard>(`/mock-tests/${testId}/leaderboard`);

/** The signed-in student's paid tests and series (free tests aren't listed). */
export const getMockTestAccess = () => http.get<MockTestAccess>('/me/mock-test-access');

export const listTestSeries = () => http.get<TestSeries[]>('/test-series');

/** By id or slug; null when it isn't published. */
export const getTestSeries = (idOrSlug: string) => http.get<TestSeries | null>(`/test-series/${idOrSlug}`);

export const createTestSeries = (input: TestSeriesInput) => http.post<TestSeries>('/test-series', input);

export const updateTestSeries = (id: string, input: Partial<TestSeriesInput>) => http.patch<TestSeries>(`/test-series/${id}`, input);

export const deleteTestSeries = (id: string) => http.delete<BinReceipt>(`/test-series/${id}`);

export const saveTestSeriesOrder = (ids: string[]) => http.put<void>('/test-series/order', { ids });

export const listLiveTests = () => http.get<LiveTest[]>('/live-tests');

/** Null when there's no such live test (or it isn't published). */
export const getLiveTest = (id: string) => http.get<LiveTest | null>(`/live-tests/${id}`);

export const createLiveTest = (input: LiveTestInput) => http.post<LiveTest>('/live-tests', input);

export const updateLiveTest = (id: string, input: Partial<LiveTestInput>) => http.patch<LiveTest>(`/live-tests/${id}`, input);

export const deleteLiveTest = (id: string) => http.delete<BinReceipt>(`/live-tests/${id}`);

/** The live rank list; empty until the live test ends. */
export const getLiveLeaderboard = (id: string) => http.get<Leaderboard>(`/live-tests/${id}/leaderboard`);

/** Ids of the live tests the signed-in student asked to be reminded about. */
export const listMyLiveRegistrations = () => http.get<string[]>('/me/live-registrations');

export const registerForLiveTest = (id: string) => http.post<void>(`/me/live-registrations/${id}`);

export const unregisterFromLiveTest = (id: string) => http.delete(`/me/live-registrations/${id}`);

/** Several of a series' tests scheduled at once. */
export const createLiveTestsBulk = (input: LiveTestBulkInput) => http.post<LiveTest[]>('/live-tests/bulk', input);

/** A series' overall live rank (its ended live tests' scores added up). */
export const getSeriesLiveRank = (seriesId: string) => http.get<SeriesLiveRank>(`/live-series/${seriesId}/live-rank`);

export const listLiveSeries = () => http.get<LiveSeries[]>('/live-series');

/** By id or slug; null when it isn't published. */
export const getLiveSeries = (idOrSlug: string) => http.get<LiveSeries | null>(`/live-series/${idOrSlug}`);

export const createLiveSeries = (input: LiveSeriesInput) => http.post<LiveSeries>('/live-series', input);

export const updateLiveSeries = (id: string, input: Partial<LiveSeriesInput>) => http.patch<LiveSeries>(`/live-series/${id}`, input);

export const deleteLiveSeries = (id: string) => http.delete<BinReceipt>(`/live-series/${id}`);

export const saveLiveSeriesOrder = (ids: string[]) => http.put<void>('/live-series/order', { ids });

// ---- Educators' tests and their review ----------------------------------

/** The signed-in educator's own tests (with their review and any proposed changes). */
export const listMyTests = () => http.get<MockTestSummary[]>('/educator/mock-tests');

/** "Make changes" to their published test: the id of their private working copy. */
export const reviseTest = (id: string) => http.post<{ _id: string }>(`/educator/mock-tests/${id}/revise`);

export const submitTest = (id: string) => http.post<void>(`/educator/mock-tests/${id}/submit`);

export const withdrawTest = (id: string) => http.post<void>(`/educator/mock-tests/${id}/withdraw`);

/** An admin: send an educator's submission back with a note, or apply proposed changes to the published test. */
export const reviewTest = (id: string, input: { action: 'return'; note: string } | { action: 'apply' }) =>
  http.post<{ _id: string }>(`/mock-tests/${id}/review`, input);

export const getTestStats = (id: string) => http.get<TestStats>(`/educator/mock-tests/${id}/stats`);
