// What the educator panel receives from the API. Educators see counts only: no money, no student names.

import type { Course, CourseInput, CourseReviewInfo } from '@/features/courses';
import type { LibraryFile } from '@/features/files';
import type { Video } from '@/features/library';
import type { Id } from '@/shared/types';

export interface EducatorCourseSummary {
  _id: Id;
  courseTitle: string;
  slug: string;
  courseThumbnail: string;
  isPublished: boolean;
  isComingSoon: boolean;
  lessonCount: number;
  studentCount: number;
  /** Null until a student rates it. */
  rating: { average: number; count: number } | null;
  review: CourseReviewInfo;
  /** They teach it with another educator, who is its main one. */
  isCoEducator: boolean;
}

/** What an educator writes in a course; price, URL, educator and publishing stay with admins. */
export type EducatorCourseInput = Pick<CourseInput, 'courseTitle' | 'courseDescription' | 'courseThumbnail' | 'courseContent'>;

/** One of their courses in the editor: the live course, and their changes waiting for review (listed courses only). */
export interface EducatorCourse {
  course: Course;
  pendingEdit: EducatorCourseInput | null;
  /** The other educators teaching it (main and co-educators) and their uploads, to use in its lessons. */
  colleagueMedia: { educator: { _id: Id; name: string }; videos: Video[]; files: LibraryFile[] }[];
}

export interface EducatorProfile {
  _id: Id;
  name: string;
  imageUrl: string;
  bio: string;
}

/** What an educator may change about themselves (their sign-in email stays with admins). */
export type EducatorProfileInput = Omit<EducatorProfile, '_id'>;

export interface EducatorOverview {
  profile: EducatorProfile;
  courses: EducatorCourseSummary[];
}

/** Their own videos and PDFs; each collection is made on their first upload (null until then). */
export interface EducatorMedia {
  library: { _id: Id; name: string } | null;
  videos: Video[];
  collection: { _id: Id; name: string } | null;
  files: LibraryFile[];
  /** False when the server has no Bunny keys: video uploads would fail. */
  uploadsReady: boolean;
  /** Their team, if they're in one: each teammate's uploads, to use in lessons (not to rename or delete). */
  team: { name: string; members: { educator: { _id: Id; name: string }; videos: Video[]; files: LibraryFile[] }[] } | null;
}

