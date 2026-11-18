// Public API of the people feature — other code imports from '@/features/people' only.
export type * from './types';
export { useEducators } from './queries/educators';
export { useStudents } from './queries/students';
export { PHONE_FIELDS, allPhonesText, phonesToText, readablePhone } from './lib/phones';
export { studentLookup } from './lib/studentLookup';
