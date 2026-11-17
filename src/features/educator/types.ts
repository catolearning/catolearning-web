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
  /** The other educators teaching it (main and co-educators) and the approved collections they can use, usable in it too. */
  colleagueMedia: {
    educator: { _id: Id; name: string };
    videoCollections: { _id: Id; name: string; videos: Video[] }[];
    fileCollections: { _id: Id; name: string; files: LibraryFile[] }[];
  }[];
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

/** What an admin lets an educator do in the Video and File Libraries. */
export interface EducatorAbilities {
  canCreateCollections: boolean;
  canUpload: boolean;
  canEditOwnUploads: boolean;
  /** Their uploads wait for an admin's approval before anyone can use them. */
  uploadsNeedApproval: boolean;
}

/** Their own upload's approval shows to them; others' items reach them only once approved. */
type Mine = { uploadedByMe: boolean };

/** What an educator sees of the Video and File Libraries: collections they made or were given. */
export interface EducatorLibrary {
  abilities: EducatorAbilities;
  /** False when the server has no Bunny keys: video uploads would fail. */
  uploadsReady: boolean;
  videoCollections: { _id: Id; name: string; createdByMe: boolean; canUpload: boolean; videos: (Video & Mine)[] }[];
  fileCollections: { _id: Id; name: string; createdByMe: boolean; canUpload: boolean; files: (LibraryFile & Mine)[] }[];
}
