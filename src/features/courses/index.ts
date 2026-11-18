// Public API of the courses feature — other code imports from '@/features/courses' only.
export type * from './types';
export { default as CourseCard } from './components/CourseCard';
export { default as RateCourse } from './components/RateCourse';
export { LINK_REFRESH_MS, useCourse, useCourses, usePlatformStats } from './queries/courses';
export { calculateCourseDuration, calculateNoOfLessons, calculateRating, courseStatus, discountedPrice } from './lib/courseStats';
export { bundleMetadata, courseJsonLd, courseMetadata, fetchPublicBundle, fetchPublicCourse, jsonLdHtml } from './lib/courseSeo';
export { default as BundleCard } from './components/BundleCard';
export { useBundle, useBundles } from './queries/bundles';
export { default as BuyBar } from './components/BuyBar';
export { plainText, teaserOf } from './lib/courseText';
export { hasEnded, validityLabel } from './lib/validity';
export { CourseForm, readBackup, removeBackup, writeBackup, type CourseDraft, type SaveAs } from './components/CourseForm/client';
export { DuplicateCourseDialog } from './components/DuplicateCourse';
