import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import * as logsService from '@/features/logs/services/logs';
import type { LogFilters } from '@/features/logs/types';
import { keys } from '@/shared/query/keys';

// `refreshMs` polls while set; TanStack pauses polling while the tab is in the background.
export const useLogs = (filters: LogFilters, refreshMs: number | false = false) =>
  useInfiniteQuery({
    queryKey: keys.logs.list(filters),
    refetchInterval: refreshMs,
    queryFn: ({ pageParam }) => logsService.listLogs(filters, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });

export const useLogStats = (filters: LogFilters, refreshMs: number | false = false) =>
  useQuery({ queryKey: keys.logs.stats(filters), queryFn: () => logsService.getLogStats(filters), refetchInterval: refreshMs });
