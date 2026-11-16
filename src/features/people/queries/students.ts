import { useQuery } from '@tanstack/react-query';
import * as studentsService from '@/features/people/services/students';
import type { StudentInput } from '@/features/people/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// Student names/avatars are embedded on enrollment, payment and dashboard rows.
// A student's college changes the Colleges page's counts.
const AFFECTED = [keys.students.all, keys.enrollments.all, keys.payments.all, keys.dashboard.all, keys.colleges.all];

export const useStudents = () => useQuery({ queryKey: keys.students.list, queryFn: studentsService.listStudents });

export const useCreateStudent = () => useApiMutation((input: StudentInput) => studentsService.createStudent(input), AFFECTED);

export const useUpdateStudent = () =>
  useApiMutation(({ id, input }: { id: string; input: Partial<StudentInput> }) => studentsService.updateStudent(id, input), AFFECTED);

export const useDeleteStudent = () => useApiMutation(studentsService.deleteStudent, AFFECTED);
