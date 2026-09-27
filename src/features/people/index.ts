// Public API of the people feature — other code imports from '@/features/people' only.
export type * from './types';
export { default as EducatorFooter } from './components/EducatorFooter';
export { useEducators } from './queries/educators';
export { useStudents } from './queries/students';
