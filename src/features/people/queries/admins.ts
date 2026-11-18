import { useQuery } from '@tanstack/react-query';
import * as adminsService from '@/features/people/services/admins';
import type { EnrollmentAlert, StaffRoleInput } from '@/features/people/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// Promoting a student takes them off the students list, and removing an admin puts them back.
const AFFECTED = [keys.admins.all, keys.students.all];

export const useAdmins = () => useQuery({ queryKey: keys.admins.list, queryFn: adminsService.listAdmins });

export const useAddAdmin = () => useApiMutation(adminsService.addAdmin, AFFECTED);

export const useRemoveAdmin = () => useApiMutation(adminsService.removeAdmin, AFFECTED);

export const useSetAdminRole = () => useApiMutation(({ id, staffRoleId }: { id: string; staffRoleId: string | null }) => adminsService.setAdminRole(id, staffRoleId), [keys.admins.all]);

export const useStaffRoles = () => useQuery({ queryKey: keys.admins.roles, queryFn: adminsService.listStaffRoles });

// Admins show their role's name, and roles count their people.
export const useCreateStaffRole = () => useApiMutation((input: StaffRoleInput) => adminsService.createStaffRole(input), [keys.admins.all]);

export const useUpdateStaffRole = () =>
  useApiMutation(({ id, input }: { id: string; input: StaffRoleInput }) => adminsService.updateStaffRole(id, input), [keys.admins.all]);

export const useDeleteStaffRole = () => useApiMutation((id: string) => adminsService.deleteStaffRole(id), [keys.admins.all]);

export const useEnrollmentAlerts = () => useQuery({ queryKey: keys.admins.alerts, queryFn: adminsService.listEnrollmentAlerts });

export const useSetEnrollmentAlert = () =>
  useApiMutation(({ userId, input }: { userId: string; input: Pick<EnrollmentAlert, 'mode' | 'courseIds'> }) => adminsService.setEnrollmentAlert(userId, input), [keys.admins.alerts]);
