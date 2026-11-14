import type { AttemptDetail, AttemptSave, AttemptSummary, Mistake, SubmittedAttempt } from '@/features/tests/types';
import { http } from '@/api/http';

export const listMyAttempts = () => http.get<AttemptSummary[]>('/me/attempts');

/** Starts the test, or returns the attempt already running: the whole exam, like getAttempt. */
/** `liveTestId` starts it inside a live mock test. */
export const startAttempt = (testId: string, liveTestId?: string) => http.post<AttemptDetail>('/me/attempts', { testId, liveTestId });

export const getAttempt = (id: string) => http.get<AttemptDetail>(`/me/attempts/${id}`);

/** 409 once the attempt is submitted or out of time. */
export const saveAttempt = (id: string, save: AttemptSave, keepalive = false) => http.patch<void>(`/me/attempts/${id}`, save, { keepalive });

export const submitAttempt = (id: string) => http.post<SubmittedAttempt>(`/me/attempts/${id}/submit`);

/** Questions the signed-in student last answered wrong, newest first. */
export const listMyMistakes = () => http.get<Mistake[]>('/me/mistakes');
