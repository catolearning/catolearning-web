import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth';
import * as announcementService from '@/features/home/services/announcement';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

/** The hero's announcement as visitors see it (null when there's none). */
export const useAnnouncement = () => {
  const { role, isReady } = useAuth();
  // Admins get the stored row from the same route, so the hero keys by role and treats it like a visitor's.
  return useQuery({
    queryKey: keys.announcement.view(role),
    queryFn: async () => {
      const data = await announcementService.getAnnouncement();
      if (data && 'active' in data) return (data as { active: boolean }).active && data.text ? { text: data.text, href: data.href } : null;
      return data;
    },
    enabled: isReady,
  });
};

/** Admins: the stored announcement, to edit. */
export const useAnnouncementForEditing = () =>
  useQuery({ queryKey: keys.announcement.view('admin-edit'), queryFn: announcementService.getAnnouncementForEditing });

export const useSaveAnnouncement = () => useApiMutation(announcementService.saveAnnouncement, [keys.announcement.all]);
