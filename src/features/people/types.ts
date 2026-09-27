// Educator and student types as the frontend receives them from the API —
// part of the contract the backend must satisfy.

import type { ISODate, User } from '@/shared/types';

export interface Educator extends User {
  bio?: string;
  courseCount: number;
}

export interface Student extends User {
  joinedAt: ISODate;
  enrollmentCount: number;
}

export type EducatorInput = Omit<Educator, '_id' | 'courseCount'>;
export type StudentInput = Omit<Student, '_id' | 'joinedAt' | 'enrollmentCount'>;
