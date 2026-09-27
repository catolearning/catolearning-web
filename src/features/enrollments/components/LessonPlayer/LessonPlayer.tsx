import LessonEmbed from '@/shared/ui/LessonEmbed';
import cx from '@/shared/lib/cx';
import type { Lesson } from '@/features/courses/types';
import type { LessonPosition } from '@/features/courses/components/CourseSyllabus';
import styles from './LessonPlayer.module.css';

// Video for the selected lesson, titled with its "module.submodule.lesson"
// position, plus the mark-complete toggle.
interface LessonPlayerProps {
  lesson: Lesson & LessonPosition;
  completed: boolean;
  isSaving?: boolean;
  onMarkComplete: () => void;
}

export default function LessonPlayer({ lesson, completed, isSaving = false, onMarkComplete }: LessonPlayerProps) {
  return (
    <div>
      <LessonEmbed className={styles.embed} lessonUrl={lesson.lessonUrl} />
      <div className={styles.bar}>
        <p className={styles.title}>
          {lesson.module}.{lesson.submodule}.{lesson.lesson} {lesson.lessonTitle}
        </p>
        <button type="button" onClick={onMarkComplete} disabled={completed || isSaving} className={cx(styles.complete, completed && styles.completed)}>
          {completed ? 'Completed' : 'Mark Complete'}
        </button>
      </div>
    </div>
  );
}
