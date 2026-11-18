import type { Admin, EnrollmentAlert, EnrollmentAlerts, StaffRole, StaffRoleInput } from '@/features/people/types';
import { http } from '@/api/http';

export const listAdmins = () => http.get<Admin[]>('/admins');

/** Promotes the account with this email (full, or limited to a role), or creates it for their first Google sign-in. */
export const addAdmin = ({ email, staffRoleId }: { email: string; staffRoleId: string | null }) => http.post<Admin>('/admins', { email, staffRoleId });

/** Makes them a student again. 409 for yourself and for ADMIN_EMAILS admins. */
export const removeAdmin = (id: string) => http.delete(`/admins/${id}`);

/** A role limits them to its pages; null makes them a full admin. */
export const setAdminRole = (id: string, staffRoleId: string | null) => http.patch<Admin>(`/admins/${id}`, { staffRoleId });

export const listStaffRoles = () => http.get<StaffRole[]>('/staff-roles');

export const createStaffRole = (input: StaffRoleInput) => http.post<StaffRole>('/staff-roles', input);

export const updateStaffRole = (id: string, input: StaffRoleInput) => http.patch<StaffRole>(`/staff-roles/${id}`, input);

/** 409 while someone has the role. */
export const deleteStaffRole = (id: string) => http.delete(`/staff-roles/${id}`);

/** Staff & roles → Enrollment emails: each admin and how they hear about new enrollments. */
export const listEnrollmentAlerts = () => http.get<EnrollmentAlerts>('/enrollment-alerts');

export const setEnrollmentAlert = (userId: string, input: Pick<EnrollmentAlert, 'mode' | 'courseIds'>) => http.put(`/enrollment-alerts/${userId}`, input);
