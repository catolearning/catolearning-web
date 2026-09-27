import type { Student, StudentInput } from '@/features/people/types';
import { http } from '@/api/http';

export const listStudents = () => http.get<Student[]>('/students');

export const createStudent = (input: StudentInput) => http.post<Student>('/students', input);

export const updateStudent = (id: string, input: Partial<StudentInput>) => http.patch<Student>(`/students/${id}`, input);

export const deleteStudent = (id: string) => http.delete(`/students/${id}`);
