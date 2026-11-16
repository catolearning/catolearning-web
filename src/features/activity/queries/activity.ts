import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import * as activityService from '@/features/activity/services/activity';
import type { ActivityFilters } from '@/features/activity/types';
import { keys } from '@/shared/query/keys';

export const useActivity = (filters: ActivityFilters) =>
  useInfiniteQuery({
    queryKey: keys.activity.list(filters),
    queryFn: ({ pageParam }) => activityService.listActivity(filters, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });

/** How often an open panel tab reports in; the server forgets a tab after 45s without one. */
export const PRESENCE_EVERY_MS = 20_000;

// The heartbeat is the query itself: a new page or starting to type sends one at once (a new key),
// then every PRESENCE_EVERY_MS while the tab is in view (TanStack pauses polling in background tabs).
export const usePresenceQuery = (tabId: string, path: string, editing: boolean, enabled = true) =>
  useQuery({
    queryKey: keys.presence(path, editing),
    queryFn: () => activityService.sendPresence(tabId, path, editing),
    refetchInterval: PRESENCE_EVERY_MS,
    staleTime: 0,
    retry: false,
    enabled,
  });
