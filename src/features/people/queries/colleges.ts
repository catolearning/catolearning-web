import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth';
import * as collegesService from '@/features/people/services/colleges';
import type { CollegeInput, CollegeStudentsInput } from '@/features/people/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// Colleges are shown on student rows (and the Bin holds deleted ones).
const AFFECTED = [keys.colleges.all, keys.students.all, keys.bin.all];

export const useColleges = () => useQuery({ queryKey: keys.colleges.list, queryFn: collegesService.listColleges });

export const useCollege = (id: string) => useQuery({ queryKey: keys.colleges.detail(id), queryFn: () => collegesService.getCollege(id) });

export const useCollegeStudents = (id: string) => useQuery({ queryKey: keys.colleges.students(id), queryFn: () => collegesService.listCollegeStudents(id) });

// Adding can make student accounts, which show on the dashboard's counts too.
export const useAddCollegeStudents = (id: string) =>
  useApiMutation((input: CollegeStudentsInput) => collegesService.addCollegeStudents(id, input), [...AFFECTED, keys.dashboard.all]);

export const useRemoveCollegeStudents = (id: string) => useApiMutation((studentIds: string[]) => collegesService.removeCollegeStudents(id, studentIds), AFFECTED);

export const useCreateCollege = () => useApiMutation((input: CollegeInput) => collegesService.createCollege(input), AFFECTED);

export const useUpdateCollege = () =>
  useApiMutation(({ id, input }: { id: string; input: Partial<CollegeInput> }) => collegesService.updateCollege(id, input), AFFECTED);

export const useDeleteCollege = () => useApiMutation(collegesService.deleteCollege, AFFECTED);

export const useCollegeInvite = (code: string) =>
  useQuery({ queryKey: keys.colleges.invite(code), queryFn: () => collegesService.getCollegeInvite(code), retry: false });

export const useMyCollege = () => {
  const { user } = useAuth();
  return useQuery({ queryKey: keys.colleges.mine(user?._id), queryFn: collegesService.getMyCollege, enabled: Boolean(user) });
};

export const useJoinCollege = () => useApiMutation(collegesService.joinCollege, [keys.colleges.all]);
