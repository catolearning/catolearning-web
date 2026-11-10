import { pointerWithin, closestCenter, type CollisionDetection } from '@dnd-kit/core';
import { assets } from '@/assets/assets';
import type { VideoMeta } from '@/features/library';
import { formatDuration } from '@/shared/lib/format';
import type { Course, Lesson, LessonAttachment } from '@/features/courses/types';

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
  /** A non-Bunny URL from older (seed) lessons, kept as is until a video is picked. */
  lessonUrl: string | null;
  /** PDFs shown with the lesson. Optional: drafts saved before documents existed lack it. */
  attachments?: LessonAttachment[];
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
// prefixed with the submodule's. Bunny lessons carry no URL: the server
// builds (and signs, if enabled) it each time the course is loaded.
// The lesson id is the editor's stable key, never its position: student
// progress is stored by lesson id, so it must survive reordering.
export const serializeLesson = (lesson: EditorLesson, order: number): Lesson => {
  const lessonUrl = lesson.bunnyVideo?.videoId ? null : lesson.lessonUrl;
  return {
    lessonId: lesson.lessonKey,
    lessonOrder: order,
    lessonTitle: lesson.lessonTitle,
    lessonDuration: Number(lesson.lessonDuration) || 0,
    lessonUrl,
    isPreviewFree: Boolean(lesson.isPreviewFree),
    videoMeta: lesson.bunnyVideo ?? undefined,
    ...(lesson.attachments?.length && { attachments: lesson.attachments }),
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
  lessonUrl: l.videoMeta?.videoId ? null : l.lessonUrl,
  attachments: l.attachments ?? [],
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
