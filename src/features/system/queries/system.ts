import { keepPreviousData, useQuery } from '@tanstack/react-query';
import * as service from '@/features/system/services/system';
import type { BunnyRange, HistoryRange } from '@/features/system/types';
import { keys } from '@/shared/query/keys';

// Live numbers refresh every 15s while the page is open and visible (not in a background tab).
export const useServerHealth = () => useQuery({ queryKey: keys.system.health, queryFn: service.getServerHealth, refetchInterval: 15_000 });

// DigitalOcean records a point a minute; the server caches its answer for a minute too.
export const useServerHistory = (range: HistoryRange) =>
  useQuery({ queryKey: keys.system.history(range), queryFn: () => service.getServerHistory(range), refetchInterval: 60_000, placeholderData: keepPreviousData });

// Bunny's numbers change slowly, and the server caches them for five minutes.
export const useBunnyStats = (range: BunnyRange) =>
  useQuery({ queryKey: keys.system.bunny(range), queryFn: () => service.getBunnyStats(range), placeholderData: keepPreviousData, staleTime: 5 * 60_000 });

// The bill changes slowly; the server caches it ten minutes.
export const useServerBilling = () => useQuery({ queryKey: keys.system.billing, queryFn: service.getServerBilling, staleTime: 10 * 60_000 });

// Checked when the Dashboard opens, then every 10 minutes.
// Checks run every minute, so a minute's refresh keeps the status current while the page is open.
export const useUptime = () => useQuery({ queryKey: keys.system.uptime, queryFn: service.getUptime, refetchInterval: 60_000 });

export const useAdminAlerts = () => useQuery({ queryKey: keys.system.alerts, queryFn: service.getAdminAlerts, refetchInterval: 10 * 60_000 });
