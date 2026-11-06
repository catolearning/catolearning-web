import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import * as logsService from '@/features/logs/services/logs';
import type { LogFilters } from '@/features/logs/types';
import { keys } from '@/shared/query/keys';

export const useLogs = (filters: LogFilters) =>
  useInfiniteQuery({
    queryKey: keys.logs.list(filters),
    queryFn: ({ pageParam }) => logsService.listLogs(filters, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });

export const useLogStats = (filters: LogFilters) => useQuery({ queryKey: keys.logs.stats(filters), queryFn: () => logsService.getLogStats(filters) });
