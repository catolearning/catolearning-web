import type { Student, StudentInput } from '@/features/people/types';
import { http } from '@/api/http';
import { pageQuery, type RemotePage, type RemoteParams } from '@/shared/data-table/Pagination';

export const listStudents = () => http.get<Student[]>('/students');

/** One page of the admin list, searched and filtered by the server. */
export const listStudentsPage = (params: RemoteParams) => http.get<RemotePage<Student>>(`/students${pageQuery(params)}`);

export const createStudent = (input: StudentInput) => http.post<Student>('/students', input);

export const updateStudent = (id: string, input: Partial<StudentInput>) => http.patch<Student>(`/students/${id}`, input);

export const deleteStudent = (id: string) => http.delete(`/students/${id}`);
