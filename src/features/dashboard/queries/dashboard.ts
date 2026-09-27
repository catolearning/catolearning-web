import { useQuery } from '@tanstack/react-query';
import * as dashboardService from '@/features/dashboard/services/dashboard';
import { keys } from '@/shared/query/keys';

export const useAdminDashboard = () => useQuery({ queryKey: keys.dashboard.admin, queryFn: dashboardService.getAdminDashboard });

export const useInstructorDashboard = (educatorId: string) =>
  useQuery({ queryKey: keys.dashboard.instructor(educatorId), queryFn: () => dashboardService.getInstructorDashboard(educatorId) });
