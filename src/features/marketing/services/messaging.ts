import type { AnnouncementInput, ContactPrefs, FollowUpList, MessagesOverview } from '@/features/marketing/types';
import { http } from '@/api/http';

export const getMyContact = () => http.get<ContactPrefs>('/me/contact');

export const updateMyContact = (input: Partial<ContactPrefs>) => http.patch<ContactPrefs>('/me/contact', input);

/** `u` and `t` come from the email's unsubscribe link. */
export const unsubscribe = (u: string, t: string) => http.post<{ ok: true }>(`/unsubscribe?${new URLSearchParams({ u, t })}`, {});

export const listFollowUps = (days: string) => http.get<FollowUpList>(`/marketing/follow-ups?days=${encodeURIComponent(days)}`);

export const sendReminder = (paymentId: string) => http.post<void>(`/marketing/follow-ups/${paymentId}/remind`, {});

export const getMessages = () => http.get<MessagesOverview>('/marketing/messages');

export const announceCourse = (input: AnnouncementInput) => http.post<{ recipients: number }>('/marketing/announcements', input);
