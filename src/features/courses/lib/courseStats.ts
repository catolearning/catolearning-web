// Pure, stateless computations over course/module/submodule shapes. These
// never touch React or data fetching, so they can be imported directly
// wherever a course/module/submodule is already in hand. Course content is
// three levels deep: modules > submodules > lessons.
import type { Course, Lesson, Module, Submodule } from '@/features/courses/types';
import { formatDuration } from '@/shared/lib/format';

const sumLessonMinutes = (lessons: Lesson[]) => lessons.reduce((total, lesson) => total + lesson.lessonDuration, 0);
const sumModuleMinutes = (module: Module) => module.moduleContent.reduce((total, sub) => total + sumLessonMinutes(sub.submoduleContent), 0);

export const calculateSubmoduleTime = (submodule: Submodule) => formatDuration(sumLessonMinutes(submodule.submoduleContent));

export const calculateModuleTime = (module: Module) => formatDuration(sumModuleMinutes(module));

export const calculateCourseDuration = (course: Course) =>
  formatDuration(course.courseContent.reduce((total, module) => total + sumModuleMinutes(module), 0));

export const calculateRating = (course: Pick<Course, 'courseRatings'>) => {
  if (!course.courseRatings || course.courseRatings.length === 0) return 0;
  const total = course.courseRatings.reduce((sum, r) => sum + r.rating, 0);
  // One decimal (4.6), not rounded down to a whole star count.
  return Math.round((total / course.courseRatings.length) * 10) / 10;
};

export const calculateNoOfLessons = (course: Course) =>
  course.courseContent.reduce(
    (total, module) => total + module.moduleContent.reduce((subTotal, sub) => subTotal + (sub.submoduleContent?.length ?? 0), 0),
    0
  );

// Price after the course's percentage discount (unrounded).
export const discountedPrice = (course: Pick<Course, 'coursePrice' | 'discount'>) =>
  course.coursePrice - ((course.discount || 0) * course.coursePrice) / 100;

/** A course is a draft, listed as coming soon, or published. */
export const courseStatus = (course: Pick<Course, 'isPublished' | 'isComingSoon'>) =>
  course.isPublished
    ? ({ label: 'Published', tone: 'success' } as const)
    : course.isComingSoon
      ? ({ label: 'Coming soon', tone: 'info' } as const)
      : ({ label: 'Draft', tone: 'neutral' } as const);
