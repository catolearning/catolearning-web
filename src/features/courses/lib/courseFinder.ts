import type { Course } from '@/features/courses/types';
import { discountedPrice } from './courseStats';
import { plainText } from './courseText';

export type SortKey = 'recommended' | 'newest' | 'price-low' | 'price-high' | 'longest';

export const SORT_LABELS: Record<SortKey, string> = {
  recommended: 'Recommended',
  newest: 'Newest',
  'price-low': 'Price: low to high',
  'price-high': 'Price: high to low',
  longest: 'Most content',
};

export interface Filters {
  query: string;
  educatorId: string;
  previewOnly: boolean;
  sort: SortKey;
}

const lessonsOf = (course: Course) => course.courseContent.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent));

export const hasFreePreview = (course: Course) => !course.isComingSoon && lessonsOf(course).some((l) => l.isPreviewFree);

// Everything a search can match: title, educator, description and every
// lesson title, so "elasticity" finds the course that teaches it.
const searchText = (course: Course) =>
  [course.courseTitle, course.educator?.name ?? '', plainText(course.courseDescription), ...lessonsOf(course).map((l) => l.lessonTitle)].join(' ').toLowerCase();

const minutesOf = (course: Course) => lessonsOf(course).reduce((total, l) => total + l.lessonDuration, 0);

/** The courses matching every filter, sorted. Recommended is the admins' order as it is (coming soon wherever they put them);
 * the other sorts put coming-soon courses last, since they can't be bought yet. */
export function findCourses(courses: Course[], { query, educatorId, previewOnly, sort }: Filters): Course[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matched = courses.filter((course) => {
    if (educatorId && course.educator?._id !== educatorId) return false;
    if (previewOnly && !hasFreePreview(course)) return false;
    if (!words.length) return true;
    const text = searchText(course);
    return words.every((word) => text.includes(word));
  });

  const compare: Record<SortKey, (a: Course, b: Course) => number> = {
    // The server's order: the catalogue as admins arranged it (Change order).
    recommended: () => 0,
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    'price-low': (a, b) => discountedPrice(a) - discountedPrice(b),
    'price-high': (a, b) => discountedPrice(b) - discountedPrice(a),
    longest: (a, b) => minutesOf(b) - minutesOf(a),
  };
  if (sort === 'recommended') return matched;
  return [...matched].sort((a, b) => Number(a.isComingSoon) - Number(b.isComingSoon) || compare[sort](a, b));
}
