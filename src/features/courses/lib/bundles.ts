import type { Bundle } from '@/features/courses/types';

/** Percent saved against buying the courses one by one; 0 when it's no cheaper. */
export const bundleSaving = (b: Pick<Bundle, 'price' | 'separatePrice'>) =>
  b.separatePrice > b.price ? Math.round((1 - b.price / b.separatePrice) * 100) : 0;

/** The signed-in student already has every course in it. */
export const ownsWholeBundle = (b: Pick<Bundle, 'courses' | 'ownedCourseIds'>) => b.courses.length > 0 && b.ownedCourseIds.length >= b.courses.length;
