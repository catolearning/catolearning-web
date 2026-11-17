import type { CourseInput } from '@/features/courses/types';
import type { CourseDetails } from './DetailsStep';
import { serializeLesson, type EditorModule } from './courseFormUtils';

/** Everything the course editor holds: what autosave stores and restores. */
export interface CourseDraft {
  details: CourseDetails;
  modules: EditorModule[];
}

/** The status a save gives the course: the editor's three submit buttons. */
/** 'submit': an educator's save that also sends the course for review. */
export type SaveAs = 'draft' | 'coming-soon' | 'publish' | 'submit';

export function draftToInput({ details, modules }: CourseDraft, saveAs: SaveAs): CourseInput {
  return {
    courseTitle: details.title,
    slug: details.slug ?? '',
    courseDescription: details.description,
    courseThumbnail: details.thumbnail,
    coursePrice: Number(details.price) || 0,
    discount: Number(details.discount) || 0,
    // Empty (or older drafts without the field) means no end date.
    validityMonths: Number(details.validity) || null,
    isPublished: saveAs === 'publish',
    isComingSoon: saveAs === 'coming-soon',
    educatorId: details.educatorId,
    coEducatorIds: (details.coEducatorIds ?? '').split(',').filter((id) => id && id !== details.educatorId),
    // Order is array position; it only becomes *Order fields here.
    courseContent: modules.map((mod, modIndex) => ({
      moduleId: mod.moduleId,
      moduleOrder: modIndex + 1,
      moduleTitle: mod.moduleTitle,
      moduleContent: mod.submodules.map((sub, subIndex) => ({
        submoduleId: sub.submoduleId,
        submoduleOrder: subIndex + 1,
        submoduleTitle: sub.submoduleTitle,
        submoduleContent: sub.lessons.map((l, lIndex) => serializeLesson(l, lIndex + 1)),
      })),
    })),
  };
}

// A copy of unsaved edits in this browser, so a closed tab or a Back press
// loses nothing: written on every change, removed once the server has them.
// Keyed by course id ('new' until a new course's first autosave).
interface Backup {
  draft: CourseDraft;
  savedAt: number;
}

const backupKey = (courseId: string | undefined) => `course-editor:${courseId ?? 'new'}`;

export function readBackup(courseId: string | undefined): Backup | null {
  try {
    const raw = localStorage.getItem(backupKey(courseId));
    const backup = raw ? (JSON.parse(raw) as Backup) : null;
    return backup?.draft?.details && Array.isArray(backup.draft.modules) ? backup : null;
  } catch {
    return null;
  }
}

export function writeBackup(courseId: string | undefined, draft: CourseDraft) {
  try {
    localStorage.setItem(backupKey(courseId), JSON.stringify({ draft, savedAt: Date.now() } satisfies Backup));
  } catch {
    // Storage full or blocked: the server autosave still runs for drafts.
  }
}

export function removeBackup(courseId: string | undefined) {
  try {
    localStorage.removeItem(backupKey(courseId));
  } catch {
    // Nothing to clean up if storage is blocked.
  }
}
