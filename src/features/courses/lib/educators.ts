import type { Course } from '@/features/courses/types';

/** Everyone teaching a course: its main educator, then its co-educators in order. */
export const educatorsOf = (course: Pick<Course, 'educator' | 'coEducators'>) => [...(course.educator ? [course.educator] : []), ...(course.coEducators ?? [])];

/** "A", "A and B", "A, B and C". */
export function namesOf(people: { name: string }[]) {
  const names = people.map((p) => p.name);
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
