'use client';

import { useEffect, useRef, useState } from 'react';
import { IconChevronDown, IconClose, IconPlay } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import { formatDurationShort } from '@/shared/lib/format';
import type { OutlineLesson } from '@/features/enrollments/lib/courseOutline';
import LessonNotes from '@/features/enrollments/components/LessonNotes';
import styles from './CourseContents.module.css';

interface CourseContentsProps {
  courseId: string;
  /** Not enrolled (watching free previews): lessons' notes show locked. */
  notesLocked: boolean;
  lessons: OutlineLesson[];
  modules: string[];
  currentId: string | null;
  completed: Set<string>;
  onPlay: (lesson: OutlineLesson) => void;
  onToggleComplete: (lesson: OutlineLesson, done: boolean) => void;
  /** Hides the panel (theater mode); the button shows on wide screens only. */
  onClose?: () => void;
  className?: string;
}

const Check = () => (
  <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

// The course's lessons beside the video: one collapsible section per module
// (the playing lesson's opens by itself), a tick per lesson that marks it
// done or not, a Notes & slides button under each lesson with PDFs (any
// lesson's, without playing it), and the playing lesson highlighted and kept in view.
export default function CourseContents({ courseId, notesLocked, lessons, modules, currentId, completed, onPlay, onToggleComplete, onClose, className }: CourseContentsProps) {
  const current = lessons.find((l) => l.lessonId === currentId);
  // Sections the student opened or closed themselves; the rest follow the playing lesson.
  const [toggled, setToggled] = useState<Record<number, boolean>>({});
  const isOpen = (index: number) => toggled[index] ?? index === current?.moduleIndex;

  // Keep the playing lesson visible, scrolling only the list (a page scroll
  // would pull a phone away from the video).
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!list || !row || list.scrollHeight <= list.clientHeight) return;
    const top = row.offsetTop - list.offsetTop;
    if (top < list.scrollTop || top + row.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTo({ top: top - list.clientHeight / 3, behavior: 'smooth' });
    }
  }, [currentId]);

  return (
    <nav className={cx(styles.contents, className)} aria-labelledby="course-content-heading">
      <div className={styles.head}>
        <h2 id="course-content-heading" className={styles.heading}>
          Course content
        </h2>
        {onClose && (
          <button type="button" className={styles.close} onClick={onClose} aria-label="Hide course content" title="Hide course content (T)">
            <IconClose />
          </button>
        )}
      </div>
      <div ref={listRef} className={styles.list}>
        {modules.map((title, index) => {
          const moduleLessons = lessons.filter((l) => l.moduleIndex === index);
          const done = moduleLessons.filter((l) => completed.has(l.lessonId)).length;
          const minutes = moduleLessons.reduce((sum, l) => sum + l.lessonDuration, 0);
          const open = isOpen(index);
          const panelId = `module-panel-${index}`;
          return (
            <section key={index} className={styles.module}>
              <h3 className={styles.moduleHeading}>
                <button
                  type="button"
                  className={styles.moduleButton}
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => setToggled((prev) => ({ ...prev, [index]: !open }))}
                >
                  <span className={styles.moduleText}>
                    <span className={styles.moduleTitle}>{title}</span>
                    <span className={styles.moduleMeta}>
                      {done}/{moduleLessons.length} done · {formatDurationShort(minutes)}
                    </span>
                  </span>
                  <IconChevronDown className={cx(styles.chevron, open && styles.chevronOpen)} />
                </button>
              </h3>
              <ul id={panelId} hidden={!open} className={styles.lessons}>
                {moduleLessons.map((lesson, i) => {
                  const isCurrent = lesson.lessonId === currentId;
                  const isDone = completed.has(lesson.lessonId);
                  const showSubmodule = i === 0 || moduleLessons[i - 1].submoduleTitle !== lesson.submoduleTitle;
                  return (
                    <li key={lesson.lessonId}>
                      {showSubmodule && <p className={styles.submodule}>{lesson.submoduleTitle}</p>}
                      <div className={cx(styles.lesson, isCurrent && styles.current)}>
                        <button
                          type="button"
                          className={cx(styles.tick, isDone && styles.tickDone)}
                          aria-pressed={isDone}
                          aria-label={`${isDone ? 'Completed' : 'Mark as complete'}: ${lesson.lessonTitle}`}
                          title={isDone ? 'Mark as not done' : 'Mark as done'}
                          onClick={() => onToggleComplete(lesson, !isDone)}
                        >
                          {isDone && <Check />}
                        </button>
                        <div className={styles.lessonBody}>
                          <button
                            type="button"
                            className={styles.lessonButton}
                            aria-current={isCurrent ? 'true' : undefined}
                            disabled={!lesson.lessonUrl}
                            onClick={() => onPlay(lesson)}
                          >
                            <span className={styles.lessonTitle}>
                              {lesson.number}. {lesson.lessonTitle}
                            </span>
                            <span className={styles.lessonMeta}>
                              {lesson.lessonUrl ? (
                                <>
                                  <IconPlay className={styles.metaIcon} />
                                  {isCurrent ? 'Playing' : formatDurationShort(lesson.lessonDuration)}
                                </>
                              ) : (
                                'Video coming soon'
                              )}
                            </span>
                          </button>
                          {!!lesson.attachments?.length && (
                            <LessonNotes
                              variant="row"
                              className={styles.notes}
                              courseId={courseId}
                              lessonId={lesson.lessonId}
                              documents={lesson.attachments}
                              locked={notesLocked}
                            />
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </nav>
  );
}
