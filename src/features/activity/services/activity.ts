import type { ActivityFilters, ActivityPage, PresenceEntry } from '@/features/activity/types';
import { http } from '@/api/http';

// Empty filters are left out of the query string.
// `pageNo` is the page of results; `page` filters by the admin page changed.
export const listActivity = ({ search, userId, page, action, range }: ActivityFilters, pageNo: number, size: number) =>
  http.get<ActivityPage>('/activity', {
    search: search || undefined,
    user: userId || undefined,
    page: page || undefined,
    action: action || undefined,
    range,
    pageNo,
    size,
  });

/** This tab's heartbeat; answers with everyone in the panel now. */
export const sendPresence = (tabId: string, path: string, editing: boolean) =>
  http.get<PresenceEntry[]>('/presence', { tab: tabId, path, editing: editing ? '1' : undefined });

export const leavePresence = (tabId: string) => http.get<PresenceEntry[]>('/presence', { tab: tabId, leave: '1' });
