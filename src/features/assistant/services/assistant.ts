import type { AssistantChange, AssistantOverview, ConnectRequest } from '@/features/assistant/types';
import { http } from '@/api/http';

export const getOverview = () => http.get<AssistantOverview>('/assistant');
export const getChange = (id: string) => http.get<AssistantChange>(`/assistant/changes/${id}`);
export const approveChange = (id: string) => http.post<AssistantChange>(`/assistant/changes/${id}/approve`);
export const rejectChange = (id: string) => http.post(`/assistant/changes/${id}/reject`);
export const disconnect = (id: string) => http.delete(`/assistant/connections/${id}`);

export const checkConnectRequest = (request: Record<string, string>) => http.get<ConnectRequest>(`/assistant/connect?${new URLSearchParams(request)}`);
/** Where to send the browser next: back to the app, with a code or a "no". */
export const answerConnectRequest = (answer: { request: Record<string, string>; allowed: boolean }) => http.post<{ url: string }>('/assistant/connect', answer);
