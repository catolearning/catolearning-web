import type { AdminDashboard, InstructorDashboard } from '@/features/dashboard/types';
import { http } from '@/api/http';

export const getAdminDashboard = () => http.get<AdminDashboard>('/dashboard/admin');

export const getInstructorDashboard = (educatorId: string) => http.get<InstructorDashboard>(`/dashboard/instructor/${educatorId}`);
