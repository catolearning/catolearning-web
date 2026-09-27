'use client';

import { useState, type Dispatch, type SetStateAction } from 'react';
import Image from 'next/image';
import { assets } from '@/assets/assets';
import { thumbnailFor } from '@/features/library/lib/bunny';
import { calculateModuleTime } from '@/features/courses/lib/courseStats';
import cx from '@/shared/lib/cx';
import { formatLessonClock } from '@/shared/lib/format';
import type { Course, Lesson, Submodule } from '@/features/courses/types';
import styles from './CourseSyllabus.module.css';

const Chevron = ({ open, small = false }: { open: boolean; small?: boolean }) => (
  <Image
    src={assets.down_arrow_icon}
    alt="arrow icon"
    width={small ? 8 : 10}
    height={small ? 6 : 7}
    className={cx(styles.chevron, open && styles.chevronOpen)}
  />
);

// One row per lesson inside a submodule. Thumbnail-forward, YouTube
// playlist style: a colour swatch from the lesson's saved videoMeta (or a
// stable default) with a duration badge in the corner and an optional
// completed checkmark, the whole thumbnail clickable when playable.
interface LessonItemProps {
  lesson: Lesson;
  completed: boolean;
  actionLabel: string;
  onPlay?: () => void;
}

function LessonItem({ lesson, completed, actionLabel, onPlay }: LessonItemProps) {
  return (
    <li className={styles.lesson}>
      <div onClick={onPlay} className={cx(styles.thumb, onPlay && styles.clickable)} style={{ backgroundImage: thumbnailFor(lesson.videoMeta) }}>
        {completed && (
          <span className={styles.tick}>
            <Image src={assets.blue_tick_icon} alt="completed" width={14} height={14} className={styles.tickIcon} />
          </span>
        )}
        <span className={styles.clock}>{formatLessonClock(lesson.lessonDuration)}</span>
      </div>
      <div className={styles.lessonText}>
        <p className={styles.lessonTitle}>{lesson.lessonTitle}</p>
        {onPlay && (
          <p onClick={onPlay} className={styles.action}>
            {actionLabel}
          </p>
        )}
      </div>
    </li>
  );
}

// "Course Structure": module accordion, each holding submodules of lessons.
// Shared by the course page (free-preview lessons, "Preview") and the
// player (every lesson with a URL, "Watch", collapsible submodules and
// completed ticks).
/** 1-based position of a lesson, shown as "module.submodule.lesson". */
export interface LessonPosition {
  module: number;
  submodule: number;
  lesson: number;
}

type OpenState = Record<string, boolean>;

interface CourseSyllabusProps {
  course: Course;
  actionLabel: string;
  /** Whether a lesson gets the play action. */
  canPlay: (lesson: Lesson) => boolean;
  onPlay: (lesson: Lesson, position: LessonPosition) => void;
  completedLessonIds?: string[];
  collapsibleSubmodules?: boolean;
  /** Initially expanded modules (by index) and submodules (by "mIndex-sIndex"). */
  defaultOpen?: { modules: OpenState; submodules: OpenState } | null;
  className?: string;
}

export default function CourseSyllabus({
  course,
  actionLabel,
  canPlay,
  onPlay,
  completedLessonIds = [],
  collapsibleSubmodules = false,
  defaultOpen,
  className,
}: CourseSyllabusProps) {
  const [openModules, setOpenModules] = useState<OpenState>(defaultOpen?.modules ?? {});
  const [openSubmodules, setOpenSubmodules] = useState<OpenState>(defaultOpen?.submodules ?? {});
  const toggle = (setter: Dispatch<SetStateAction<OpenState>>, key: string | number) =>
    setter((prev) => ({ ...prev, [key]: !prev[key] }));

  const renderLessons = (submodule: Submodule, mIndex: number, sIndex: number) => (
    <ul className={styles.lessons}>
      {submodule.submoduleContent.map((lesson, i) => (
        <LessonItem
          key={i}
          lesson={lesson}
          completed={completedLessonIds.includes(lesson.lessonId)}
          actionLabel={actionLabel}
          onPlay={canPlay(lesson) ? () => onPlay(lesson, { module: mIndex + 1, submodule: sIndex + 1, lesson: i + 1 }) : undefined}
        />
      ))}
    </ul>
  );

  return (
    <div className={cx(styles.syllabus, className)}>
      <h2 className={styles.heading}>Course Structure</h2>
      <div className={styles.modules}>
        {course.courseContent.map((module, mIndex) => {
          const lessonCount = module.moduleContent.reduce((sum, sub) => sum + sub.submoduleContent.length, 0);
          const open = Boolean(openModules[mIndex]);

          return (
            <div key={mIndex} className={styles.module}>
              <div className={styles.moduleHeader} onClick={() => toggle(setOpenModules, mIndex)}>
                <div className={styles.moduleHeading}>
                  <Chevron open={open} />
                  <p className={styles.moduleTitle}>{module.moduleTitle}</p>
                </div>
                <p className={styles.moduleMeta}>
                  {lessonCount} lessons - {calculateModuleTime(module)}
                </p>
              </div>

              <div className={cx(styles.collapse, open && styles.expanded)}>
                <div className={styles.submodules}>
                  {module.moduleContent.map((submodule, sIndex) => {
                    const subKey = `${mIndex}-${sIndex}`;
                    const subOpen = Boolean(openSubmodules[subKey]);

                    return (
                      <div key={sIndex} className={styles.submodule}>
                        {collapsibleSubmodules ? (
                          <>
                            <div className={styles.submoduleHeader} onClick={() => toggle(setOpenSubmodules, subKey)}>
                              <Chevron open={subOpen} small />
                              <p className={styles.submoduleTitle}>{submodule.submoduleTitle}</p>
                            </div>
                            <div className={cx(styles.collapse, subOpen && styles.expanded)}>
                              {renderLessons(submodule, mIndex, sIndex)}
                            </div>
                          </>
                        ) : (
                          <>
                            <p className={styles.submoduleTitle}>{submodule.submoduleTitle}</p>
                            {renderLessons(submodule, mIndex, sIndex)}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
