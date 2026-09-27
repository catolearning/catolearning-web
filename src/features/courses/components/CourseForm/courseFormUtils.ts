import { pointerWithin, closestCenter, type CollisionDetection } from '@dnd-kit/core';
import { assets } from '@/assets/assets';
import { bunnyEmbedUrl } from '@/features/library/lib/bunny';
import { formatDuration } from '@/shared/lib/format';
import { getSignedEmbedUrl } from '@/features/library/services/videos';
import type { Course, Lesson } from '@/features/courses/types';
import type { VideoMeta } from '@/features/library/types';

// Helpers for the course editor: id generation, default-title
// renumbering, saved-course <-> editor-state mapping, and header stats.

// Editor-local curriculum state. Order is never stored here — it's array
// position, and only becomes *Order fields when the course is saved.
export interface EditorLesson {
  /** Stable drag-and-drop identity. */
  lessonKey: string;
  lessonTitle: string;
  /** Whole minutes; a string while the number input is being edited. */
  lessonDuration: number | string;
  isPreviewFree: boolean;
  bunnyVideo: VideoMeta | null;
}

export interface EditorSubmodule {
  submoduleId: string;
  submoduleTitle: string;
  lessons: EditorLesson[];
}

export interface EditorModule {
  moduleId: string;
  moduleTitle: string;
  submodules: EditorSubmodule[];
}

// Fallback for lessons that haven't had a video uploaded to Bunny yet — same
// sample every seed lesson uses.
export const SAMPLE_LESSON_URL = 'https://youtu.be/M7lc1UVf-VE';

export const THUMBNAIL_PICKS = [
  assets.course_ies_thumbnail,
  assets.course_upsc_thumbnail,
  assets.course_netset_thumbnail,
  assets.course_hsst_thumbnail,
];

export const genModuleId = () => `module_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// New modules land on top, and modules can also be dragged into any order —
// a static "Module N" title assigned once at creation would drift out of
// sync with actual position (e.g. adding a module above "Module 1" without
// renumbering it would show it as position 2 while still reading "Module
// 1", positions and titles counting in opposite directions). Any module
// whose title still literally reads "Module N" — whether it just got
// created or was already sitting there from earlier/seed data — is treated
// as still on the default numbering and gets renumbered to match its
// current position on every add/remove/reorder. The moment a title is
// edited to anything else it stops matching and is never touched again.
export const isDefaultModuleTitle = (title: string) => /^Module \d+$/.test((title || '').trim());
export const renumberDefaultModuleTitles = (list: EditorModule[]) =>
  list.map((mod, i) => (isDefaultModuleTitle(mod.moduleTitle) ? { ...mod, moduleTitle: `Module ${i + 1}` } : mod));
export const genSubmoduleId = () => `submodule_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const genLessonKey = () => `lesson_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// Turns an editor-local lesson into the shape saved on the course, its id
// prefixed with the submodule's.
export const serializeLesson = async (lesson: EditorLesson, idPrefix: string, order: number): Promise<Lesson> => {
  const video = lesson.bunnyVideo;
  const lessonUrl = video?.videoId
    ? video.signedPlayback?.enabled
      ? await getSignedEmbedUrl(video.videoId, video.signedPlayback.expiresInMinutes)
      : bunnyEmbedUrl(video.videoId)
    : SAMPLE_LESSON_URL;
  return {
    lessonId: `${idPrefix}_lesson${order}`,
    lessonOrder: order,
    lessonTitle: lesson.lessonTitle,
    lessonDuration: Number(lesson.lessonDuration) || 0,
    lessonUrl,
    isPreviewFree: Boolean(lesson.isPreviewFree),
    videoMeta: lesson.bunnyVideo ?? undefined,
  };
};

// Nested sortable lists (submodules inside modules, lessons inside
// submodules) need pointer-accurate resolution to tell "over this specific
// row" from "over the container generally" — pointerWithin gives that,
// falling back to closestCenter so same-list reordering stays as forgiving
// as before.
export const collisionDetectionStrategy: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  return pointerCollisions.length > 0 ? pointerCollisions : closestCenter(args);
};

// Course content is three levels deep: modules, each holding submodules,
// each holding lessons — the leaf level a video actually attaches to. Every
// lesson lives inside a submodule; there's no lesson directly on a module.
export const mapSavedLesson = (l: Lesson): EditorLesson => ({
  // Reuse the existing lessonId as the drag-and-drop identity key — stable
  // across reorders, unique within the course either way.
  lessonKey: l.lessonId,
  lessonTitle: l.lessonTitle,
  lessonDuration: l.lessonDuration,
  isPreviewFree: l.isPreviewFree,
  // Only lessons already backed by a Bunny upload carry a video here — the
  // seed sample-video lessons show the "choose from library" prompt until
  // an educator picks a real one. videoMeta (thumbnail/signed
  // playback/chapters/captions) round-trips from the last save.
  bunnyVideo: l.videoMeta ?? null,
});

export function modulesFromCourse(course: Course | undefined): EditorModule[] {
  if (!course) return [];
  return course.courseContent.map((mod) => ({
    moduleId: mod.moduleId,
    moduleTitle: mod.moduleTitle,
    submodules: mod.moduleContent.map((sub) => ({
      submoduleId: sub.submoduleId,
      submoduleTitle: sub.submoduleTitle,
      lessons: sub.submoduleContent.map(mapSavedLesson),
    })),
  }));
}

// Live lesson-count/duration stats for module and submodule headers —
// computed straight off editor-local state, not the saved course.
export const sumLessonMinutes = (lessons: EditorLesson[]) => lessons.reduce((total, l) => total + (Number(l.lessonDuration) || 0), 0);

export const statsLabel = (lessonCount: number, minutes: number) =>
  `${lessonCount} lesson${lessonCount === 1 ? '' : 's'}${minutes > 0 ? ` · ${formatDuration(minutes)}` : ''}`;

export const submoduleStats = (submodule: EditorSubmodule) => ({ lessonCount: submodule.lessons.length, minutes: sumLessonMinutes(submodule.lessons) });

export const moduleStats = (module: EditorModule) =>
  module.submodules.reduce(
    (acc, s) => ({ lessonCount: acc.lessonCount + s.lessons.length, minutes: acc.minutes + sumLessonMinutes(s.lessons) }),
    { lessonCount: 0, minutes: 0 }
  );
