import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import * as messagingService from '@/features/marketing/services/messaging';
import { useAuth } from '@/features/auth';
import type { RemoteParams } from '@/shared/data-table/Pagination';
import type { AnnouncementInput, ContactInput, TemplateFields, TemplateKind } from '@/features/marketing/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

export function useMyContact() {
  const { user, isSignedIn } = useAuth();
  return useQuery({ queryKey: keys.contact.mine(user?._id), queryFn: messagingService.getMyContact, enabled: isSignedIn });
}

// Opting in or out changes who the admin can message.
export const useUpdateMyContact = () =>
  useApiMutation((input: ContactInput) => messagingService.updateMyContact(input), [keys.contact.all, keys.messages.all, keys.followUps.all]);

export const useUnsubscribe = () => useApiMutation(({ u, t }: { u: string; t: string }) => messagingService.unsubscribe(u, t), [keys.contact.all]);

// Checkouts are started and paid all over the app, so these refetch on every visit.
export const useFollowUps = (days: string) =>
  useQuery({ queryKey: keys.followUps.list(days), queryFn: () => messagingService.listFollowUps(days), refetchOnMount: 'always' });

export const useSendReminder = () => useApiMutation(messagingService.sendReminder, [keys.followUps.all, keys.messages.all]);

export const useMessages = () => useQuery({ queryKey: keys.messages.overview, queryFn: messagingService.getMessages, refetchOnMount: 'always' });

// The page stays on screen while the next one loads.
export const useSentMessages = (params: RemoteParams) =>
  useQuery({ queryKey: keys.messages.sent(params), queryFn: () => messagingService.getSentMessages(params), placeholderData: keepPreviousData, refetchOnMount: 'always' });

export const useAnnounceCourse = () => useApiMutation((input: AnnouncementInput) => messagingService.announceCourse(input), [keys.messages.all]);

// ---- Email templates -------------------------------------------------------------

export const useSentEmail = (id: string | null) =>
  useQuery({ queryKey: keys.messages.email(id ?? ''), queryFn: () => messagingService.getSentEmail(id!), enabled: Boolean(id), staleTime: Infinity });

export const useMessageTemplates = () => useQuery({ queryKey: keys.messages.templates, queryFn: messagingService.listTemplates });

export const useSaveTemplate = () =>
  useApiMutation(({ kind, fields }: { kind: TemplateKind; fields: TemplateFields }) => messagingService.saveTemplate(kind, fields), [keys.messages.templates]);

export const useResetTemplate = () => useApiMutation((kind: TemplateKind) => messagingService.resetTemplate(kind), [keys.messages.templates]);

export const useSendTestTemplate = () =>
  useApiMutation(({ kind, fields }: { kind: TemplateKind; fields: TemplateFields }) => messagingService.sendTestTemplate(kind, fields), []);

/** The email as students would get it, re-rendered on the server a moment after typing stops. */
export function useTemplatePreview(kind: TemplateKind, fields: TemplateFields) {
  const [settled, setSettled] = useState(fields);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(fields), 350);
    return () => clearTimeout(timer);
  }, [fields]);
  return useQuery({
    queryKey: [...keys.messages.templates, 'preview', kind, settled],
    queryFn: () => messagingService.previewTemplate(kind, settled),
    placeholderData: keepPreviousData,
  });
}
