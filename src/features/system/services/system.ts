import type { HistoryRange, ServerHealth, ServerHistory } from '@/features/system/types';
import { http } from '@/api/http';

export const getServerHealth = () => http.get<ServerHealth>('/system/health');

export const getServerHistory = (range: HistoryRange) => http.get<ServerHistory>('/system/history', { range });
