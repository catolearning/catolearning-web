import type { StudentInput } from '@/features/people/types';
import { db, mockRequest } from '@/api/mock/db';
import { toStudent } from '@/api/mock/relations';

// Backend: GET /students, POST /students, PATCH /students/:id,
// DELETE /students/:id.

export const listStudents = () => mockRequest(() => db.all('students').map(toStudent));

export const createStudent = (input: StudentInput) =>
  mockRequest(() => toStudent(db.insert('students', { ...input, joinedAt: new Date().toISOString() })));

export const updateStudent = (id: string, input: Partial<StudentInput>) => mockRequest(() => toStudent(db.update('students', id, input)));

export const deleteStudent = (id: string) => mockRequest(() => db.remove('students', id));
