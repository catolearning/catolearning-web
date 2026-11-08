'use client';

import { useState } from 'react';
import { thumbnailStyle } from '@/features/library';
import cx from '@/shared/lib/cx';
import { formatDurationShort, formatLessonClock } from '@/shared/lib/format';
import { IconChevronDown, IconPlay } from '@/shared/ui/icons';
import type { Course, Lesson, Module } from '@/features/courses/types';
import styles from './CourseSyllabus.module.css';

const lessonsIn = (module: Module) => module.moduleContent.flatMap((sub) => sub.submoduleContent);
const minutesIn = (lessons: Lesson[]) => lessons.reduce((total, lesson) => total + lesson.lessonDuration, 0);
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

interface LessonItemProps {
  lesson: Lesson;
  actionLabel: string;
  onPlay?: () => void;
}

// One lesson: a thumbnail swatch from its saved videoMeta (or a stable
// default) with its length, the title (up to two lines), and the play action
// for lessons that can be watched here (free previews).
function LessonItem({ lesson, actionLabel, onPlay }: LessonItemProps) {
  return (
    <li className={styles.lesson}>
      {/* A mouse shortcut; the button below is the accessible control. */}
      <span onClick={onPlay} className={cx(styles.thumb, onPlay && styles.clickable)} style={thumbnailStyle(lesson.videoMeta)} aria-hidden="true">
        <span className={styles.clock}>{formatLessonClock(lesson.lessonDuration)}</span>
      </span>
      <div className={styles.lessonText}>
        <p className={styles.lessonTitle}>{lesson.lessonTitle}</p>
        {onPlay && (
          <button type="button" onClick={onPlay} className={styles.action} aria-label={`${actionLabel}: ${lesson.lessonTitle}`}>
            <IconPlay className={styles.actionIcon} />
            {actionLabel}
          </button>
        )}
      </div>
    </li>
  );
}

interface CourseSyllabusProps {
  course: Course;
  actionLabel: string;
  /** Whether a lesson gets the play action. */
  canPlay: (lesson: Lesson) => boolean;
  onPlay: (lesson: Lesson) => void;
  className?: string;
}

// "Course Structure" on a course's page, Udemy style: a summary line with
// Expand all, then one section per module (the first open) listing its
// submodules' lessons. Sections open to their full height (no max-height
// cap, which cut long modules off), and only fade in, so nothing animates
// layout.
export default function CourseSyllabus({ course, actionLabel, canPlay, onPlay, className }: CourseSyllabusProps) {
  const modules = course.courseContent;
  const [open, setOpen] = useState<Set<number>>(() => new Set(modules.length ? [0] : []));
  const allOpen = modules.length > 0 && open.size === modules.length;
  const allLessons = modules.flatMap(lessonsIn);

  const toggle = (index: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  return (
    <section className={cx(styles.syllabus, className)} aria-labelledby="syllabus-heading">
      <h2 id="syllabus-heading" className={styles.heading}>
        Course Structure
      </h2>
      <div className={styles.summary}>
        <p>
          {plural(modules.length, 'section')} · {plural(allLessons.length, 'lesson')} · {formatDurationShort(minutesIn(allLessons))} total
        </p>
        {modules.length > 1 && (
          <button type="button" className={styles.expandAll} onClick={() => setOpen(allOpen ? new Set() : new Set(modules.map((_, i) => i)))}>
            {allOpen ? 'Collapse all' : 'Expand all'}
          </button>
        )}
      </div>

      <div className={styles.modules}>
        {modules.map((module, mIndex) => {
          const lessons = lessonsIn(module);
          const isOpen = open.has(mIndex);
          const panelId = `syllabus-module-${mIndex}`;
          return (
            <div key={module.moduleId} className={styles.module}>
              <h3 className={styles.moduleHeading}>
                <button type="button" className={styles.moduleHeader} aria-expanded={isOpen} aria-controls={panelId} onClick={() => toggle(mIndex)}>
                  <IconChevronDown className={cx(styles.chevron, isOpen && styles.chevronOpen)} />
                  <span className={styles.moduleText}>
                    <span className={styles.moduleTitle}>{module.moduleTitle}</span>
                    <span className={styles.moduleMeta}>
                      {plural(lessons.length, 'lesson')} · {formatDurationShort(minutesIn(lessons))}
                    </span>
                  </span>
                </button>
              </h3>
              <div id={panelId} hidden={!isOpen} className={styles.panel}>
                {module.moduleContent.map((submodule) => (
                  <div key={submodule.submoduleId} className={styles.submodule}>
                    <p className={styles.submoduleTitle}>{submodule.submoduleTitle}</p>
                    <ul className={styles.lessons}>
                      {submodule.submoduleContent.map((lesson) => (
                        <LessonItem
                          key={lesson.lessonId}
                          lesson={lesson}
                          actionLabel={actionLabel}
                          onPlay={canPlay(lesson) ? () => onPlay(lesson) : undefined}
                        />
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
