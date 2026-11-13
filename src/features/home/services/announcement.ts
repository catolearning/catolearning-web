import type { Announcement } from '@/features/home/types';
import { http } from '@/api/http';

/** What visitors see: the line and its link, or null while there's nothing to announce. */
export const getAnnouncement = () => http.get<Pick<Announcement, 'text' | 'href'> | null>('/announcement');

/** Admins: the stored announcement, switched on or not. */
export const getAnnouncementForEditing = () => http.get<Announcement>('/announcement');

export const saveAnnouncement = (input: Announcement) => http.put<Announcement>('/announcement', input);
