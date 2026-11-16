import type { College, CollegeInput, CollegeInvite, CollegeStudentsAdded, CollegeStudentsInput, Student } from '@/features/people/types';
import type { BinReceipt } from '@/features/bin';
import { http } from '@/api/http';

export const listColleges = () => http.get<College[]>('/colleges');

export const getCollege = (id: string) => http.get<College>(`/colleges/${id}`);

export const listCollegeStudents = (id: string) => http.get<Student[]>(`/colleges/${id}/students`);

export const addCollegeStudents = (id: string, input: CollegeStudentsInput) => http.post<CollegeStudentsAdded>(`/colleges/${id}/add-students`, input);

export const removeCollegeStudents = (id: string, studentIds: string[]) =>
  http.post<{ name: string; removed: number }>(`/colleges/${id}/remove-students`, { studentIds });

export const createCollege = (input: CollegeInput) => http.post<College>('/colleges', input);

export const updateCollege = (id: string, input: Partial<CollegeInput>) => http.patch<College>(`/colleges/${id}`, input);

export const deleteCollege = (id: string) => http.delete<BinReceipt>(`/colleges/${id}`);

export const getCollegeInvite = (code: string) => http.get<CollegeInvite>(`/colleges/join/${encodeURIComponent(code)}`);

type MyCollege = { college: { _id: string; name: string; place: string; code: string } | null };

export const getMyCollege = () => http.get<MyCollege>('/me/college');

export const joinCollege = (code: string) => http.post<MyCollege>('/me/college', { code });
