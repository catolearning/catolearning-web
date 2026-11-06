import { useQuery } from '@tanstack/react-query';
import * as adminsService from '@/features/people/services/admins';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// Promoting a student takes them off the students list, and removing an admin puts them back.
const AFFECTED = [keys.admins.all, keys.students.all];

export const useAdmins = () => useQuery({ queryKey: keys.admins.list, queryFn: adminsService.listAdmins });

export const useAddAdmin = () => useApiMutation(adminsService.addAdmin, AFFECTED);

export const useRemoveAdmin = () => useApiMutation(adminsService.removeAdmin, AFFECTED);
