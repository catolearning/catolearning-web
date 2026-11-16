import type { College, CollegeInput, CollegeInvite } from '@/features/people/types';
import type { BinReceipt } from '@/features/bin';
import { http } from '@/api/http';

export const listColleges = () => http.get<College[]>('/colleges');

export const createCollege = (input: CollegeInput) => http.post<College>('/colleges', input);

export const updateCollege = (id: string, input: Partial<CollegeInput>) => http.patch<College>(`/colleges/${id}`, input);

export const deleteCollege = (id: string) => http.delete<BinReceipt>(`/colleges/${id}`);

export const getCollegeInvite = (code: string) => http.get<CollegeInvite>(`/colleges/join/${encodeURIComponent(code)}`);

type MyCollege = { college: { _id: string; name: string; place: string; code: string } | null };

export const getMyCollege = () => http.get<MyCollege>('/me/college');

export const joinCollege = (code: string) => http.post<MyCollege>('/me/college', { code });
