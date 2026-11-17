'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { thumbnailStyle, LibraryVideoField } from '@/features/library';
import { IconGrip, IconTrash, IconVideo } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import { formatLessonClock } from '@/shared/lib/format';
import LessonDocuments from '../LessonDocuments';
import type { EditorLesson } from '../courseFormUtils';
import type { CurriculumActions } from '../useCurriculum';
import { useCourseFormMode } from '../formMode';
import styles from './LessonRow.module.css';

// Lessons are the leaf row: smaller everything, a numbered badge, lighter
// grip, indented under the submodule's rail. Also a drop target for a video
// or PDF dragged out of a pool panel (isDraggingPoolVideo/File + isOver highlights it)
// — useCurriculum's handleDragEnd is what actually applies the drop.
interface LessonRowProps {
  lesson: EditorLesson;
  index: number;
  moduleId: string;
  submoduleId: string;
  actions: CurriculumActions;
  isDraggingPoolVideo: boolean;
  isDraggingPoolFile: boolean;
}

export default function LessonRow({ lesson, index, moduleId, submoduleId, actions, isDraggingPoolVideo, isDraggingPoolFile }: LessonRowProps) {
  const mode = useCourseFormMode();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging, isOver } = useSortable({
    id: lesson.lessonKey,
    data: { type: 'lesson', moduleId, submoduleId },
  });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const dropTarget = (isDraggingPoolVideo || isDraggingPoolFile) && isOver;
  const update = (patch: Partial<EditorLesson>) => actions.updateLesson(moduleId, submoduleId, lesson.lessonKey, patch);

  return (
    <div ref={setNodeRef} style={style} className={cx(styles.row, dropTarget && styles.dropTarget)}>
      <div className={styles.main}>
        <button type="button" {...attributes} {...listeners} className={styles.grip} aria-label="Drag to reorder lesson">
          <IconGrip className={styles.smallIcon} />
        </button>
        <span className={styles.index}>{index + 1}</span>
        <div className={styles.thumb} style={lesson.bunnyVideo ? thumbnailStyle(lesson.bunnyVideo) : undefined}>
          {lesson.bunnyVideo ? (
            <span className={styles.clock}>{formatLessonClock(lesson.lessonDuration)}</span>
          ) : (
            <span className={styles.noVideo}>
              <IconVideo className={styles.smallIcon} />
            </span>
          )}
        </div>
        <input
          value={lesson.lessonTitle}
          onChange={(e) => update({ lessonTitle: e.target.value })}
          placeholder="Lesson title"
          className={styles.title}
        />
        <label className={styles.preview}>
          <input type="checkbox" checked={lesson.isPreviewFree} onChange={(e) => update({ isPreviewFree: e.target.checked })} />
          Free preview
        </label>
        <button
          type="button"
          onClick={() => actions.removeLesson(moduleId, submoduleId, lesson.lessonKey)}
          className={styles.remove}
          aria-label="Remove lesson"
        >
          <IconTrash className={styles.smallIcon} />
        </button>
      </div>
      {/* Picking from the shared Video Library is admins'; an educator's lesson keeps the video it has. */}
      {mode === 'admin' ? (
        <div className={styles.video}>
          <LibraryVideoField video={lesson.bunnyVideo} onChange={(video) => actions.setLessonVideo(moduleId, submoduleId, lesson.lessonKey, video)} />
        </div>
      ) : (
        <p className={styles.videoNote}>{lesson.bunnyVideo ? `Video: ${lesson.bunnyVideo.fileName}` : 'No video yet: drag one from Your videos onto this lesson.'}</p>
      )}
      <LessonDocuments attachments={lesson.attachments ?? []} onChange={(attachments) => update({ attachments })} />
    </div>
  );
}
