import { listStudentsPage } from '@/features/people/services/students';
import type { LookupOption } from '@/shared/ui/LookupInput';
import type { Student } from '@/features/people/types';
import { readablePhone } from './phones';

const optionOf = (s: Student): LookupOption => ({
  value: s._id,
  label: s.name || s.email,
  detail: [s.email, readablePhone(s.phone)].filter(Boolean).join(' · '),
});

/**
 * A form's "Student" lookup (RecordDrawer type 'lookup'): the server searches name, email and phone, so
 * the form never loads every student; 20 matches, newest first.
 */
export const studentLookup = {
  search: async (query: string) => (await listStudentsPage({ page: 1, size: 25, q: query })).rows.slice(0, 20).map(optionOf),
  labelOf: async (id: string) => {
    const [student] = (await listStudentsPage({ page: 1, size: 25, q: '', id })).rows;
    return student ? student.name || student.email : 'A deleted student';
  },
  placeholder: 'Type a name, email or phone number…',
  requiredMessage: 'Pick a student from the list',
};
