import { http } from '@/api/http';
import type { EducatorOverview, EducatorProfile, EducatorProfileInput } from '@/features/educator/types';

/** `as`: an admin looking at that educator's panel (read only). */
export const getOverview = (as?: string) => http.get<EducatorOverview>(`/educator/overview${as ? `?as=${encodeURIComponent(as)}` : ''}`);

export const updateProfile = (input: EducatorProfileInput) => http.patch<EducatorProfile>('/educator/profile', input);
