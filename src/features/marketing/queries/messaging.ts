import { useQuery } from '@tanstack/react-query';
import * as messagingService from '@/features/marketing/services/messaging';
import { useAuth } from '@/features/auth';
import type { AnnouncementInput, ContactPrefs } from '@/features/marketing/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

export function useMyContact() {
  const { user, isSignedIn } = useAuth();
  return useQuery({ queryKey: keys.contact.mine(user?._id), queryFn: messagingService.getMyContact, enabled: isSignedIn });
}

// Opting in or out changes who the admin can message.
export const useUpdateMyContact = () =>
  useApiMutation((input: Partial<ContactPrefs>) => messagingService.updateMyContact(input), [keys.contact.all, keys.messages.all, keys.followUps.all]);

export const useUnsubscribe = () => useApiMutation(({ u, t }: { u: string; t: string }) => messagingService.unsubscribe(u, t), [keys.contact.all]);

// Checkouts are started and paid all over the app, so these refetch on every visit.
export const useFollowUps = (days: string) =>
  useQuery({ queryKey: keys.followUps.list(days), queryFn: () => messagingService.listFollowUps(days), refetchOnMount: 'always' });

export const useSendReminder = () => useApiMutation(messagingService.sendReminder, [keys.followUps.all, keys.messages.all]);

export const useMessages = () => useQuery({ queryKey: keys.messages.overview, queryFn: messagingService.getMessages, refetchOnMount: 'always' });

export const useAnnounceCourse = () => useApiMutation((input: AnnouncementInput) => messagingService.announceCourse(input), [keys.messages.all]);
