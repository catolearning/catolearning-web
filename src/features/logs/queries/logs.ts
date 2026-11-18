import { keepPreviousData, useQuery } from '@tanstack/react-query';
import * as logsService from '@/features/logs/services/logs';
import type { LogFilters } from '@/features/logs/types';
import { keys } from '@/shared/query/keys';

// `refreshMs` polls while set; TanStack pauses polling while the tab is in the background.
// One numbered page; it stays on screen while the next one loads.
export const useLogs = (filters: LogFilters, page: number, size: number, refreshMs: number | false = false) =>
  useQuery({
    queryKey: keys.logs.list({ ...filters, page, size }),
    refetchInterval: refreshMs,
    queryFn: () => logsService.listLogs(filters, page, size),
    placeholderData: keepPreviousData,
  });

export const useLogStats = (filters: LogFilters, refreshMs: number | false = false) =>
  useQuery({ queryKey: keys.logs.stats(filters), queryFn: () => logsService.getLogStats(filters), refetchInterval: refreshMs });
