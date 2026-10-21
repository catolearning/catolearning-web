import type { AdminDashboard } from '@/features/dashboard/types';
import { http } from '@/api/http';

export const getAdminDashboard = () => http.get<AdminDashboard>('/dashboard/admin');
