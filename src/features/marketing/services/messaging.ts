import type {
  AnnouncementInput,
  ContactInput,
  ContactPrefs,
  FollowUpList,
  MessagesOverview,
  MessageTemplate,
  OutboundMessage,
  RenderedEmail,
  TemplateFields,
  TemplateKind,
} from '@/features/marketing/types';
import { http } from '@/api/http';
import { pageQuery, type RemotePage, type RemoteParams } from '@/shared/data-table/Pagination';

export const getMyContact = () => http.get<ContactPrefs>('/me/contact');

export const updateMyContact = (input: ContactInput) => http.patch<ContactPrefs>('/me/contact', input);

/** `u` and `t` come from the email's unsubscribe link. */
export const unsubscribe = (u: string, t: string) => http.post<{ ok: true }>(`/unsubscribe?${new URLSearchParams({ u, t })}`, {});

export const listFollowUps = (days: string) => http.get<FollowUpList>(`/marketing/follow-ups?days=${encodeURIComponent(days)}`);

export const sendReminder = (paymentId: string) => http.post<void>(`/marketing/follow-ups/${paymentId}/remind`, {});

export const getMessages = () => http.get<MessagesOverview>('/marketing/messages');

/** One page of the messages sent, searched and filtered by the server. */
export const getSentMessages = (params: RemoteParams) => http.get<RemotePage<OutboundMessage>>(`/marketing/messages/sent${pageQuery(params)}`);

export const announceCourse = (input: AnnouncementInput) => http.post<{ recipients: number }>('/marketing/announcements', input);

export const getSentEmail = (id: string) => http.get<RenderedEmail>(`/marketing/messages/${id}`);

export const listTemplates = () => http.get<MessageTemplate[]>('/message-templates');

export const saveTemplate = (kind: TemplateKind, fields: TemplateFields) => http.put<MessageTemplate>(`/message-templates/${kind}`, fields);

export const resetTemplate = (kind: TemplateKind) => http.delete<MessageTemplate>(`/message-templates/${kind}`);

export const previewTemplate = (kind: TemplateKind, fields: TemplateFields) =>
  http.post<RenderedEmail & { problem: string | null }>(`/message-templates/${kind}/preview`, fields);

export const sendTestTemplate = (kind: TemplateKind, fields: TemplateFields) => http.post<{ sentTo: string }>(`/message-templates/${kind}/test`, fields);
