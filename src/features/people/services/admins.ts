import type { Admin } from '@/features/people/types';
import { http } from '@/api/http';

export const listAdmins = () => http.get<Admin[]>('/admins');

/** Promotes the account with this email, or creates it for their first Google sign-in. */
export const addAdmin = (email: string) => http.post<Admin>('/admins', { email });

/** Makes them a student again. 409 for yourself and for ADMIN_EMAILS admins. */
export const removeAdmin = (id: string) => http.delete(`/admins/${id}`);
