import type { AdminAlert, BunnyAccountStats, BunnyRange, BunnyStreamStats, HistoryRange, ServerBilling, ServerHealth, ServerHistory, UptimeSummary } from '@/features/system/types';
import { http } from '@/api/http';

export const getServerHealth = () => http.get<ServerHealth>('/system/health');

export const getServerHistory = (range: HistoryRange) => http.get<ServerHistory>('/system/history', { range });

export const getBunnyStats = (range: BunnyRange) => http.get<{ stream: BunnyStreamStats; account: BunnyAccountStats }>('/system/bunny', { range });

export const getServerBilling = () => http.get<ServerBilling>('/system/billing');

export const getAdminAlerts = () => http.get<AdminAlert[]>('/system/alerts');

export const getUptime = () => http.get<UptimeSummary>('/system/uptime');
