// Public API of the courses feature — other code imports from '@/features/courses' only.
export type * from './types';
export { default as CourseCard } from './components/CourseCard';
export { default as CourseSyllabus, type LessonPosition } from './components/CourseSyllabus';
export { LINK_REFRESH_MS, useCourse, useCourses, usePlatformStats } from './queries/courses';
export { calculateCourseDuration, calculateNoOfLessons, calculateRating, discountedPrice } from './lib/courseStats';
