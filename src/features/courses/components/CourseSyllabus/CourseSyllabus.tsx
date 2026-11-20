'use client';

import { useId, useState, type ReactNode } from 'react';
import cx from '@/shared/lib/cx';
import { formatDurationShort } from '@/shared/lib/format';
import { IconChevronDown, IconClose, IconPlay, IconSearch, IconVideo } from '@/shared/ui/icons';
import type { Course, Lesson, Module } from '@/features/courses/types';
import styles from '@/shared/ui/ProductPage/syllabus.module.css';

/** Courses longer than this get a lesson search. */
const SEARCH_FROM_LESSONS = 10;

const lessonsIn = (module: Module) => module.moduleContent.flatMap((sub) => sub.submoduleContent);
const minutesIn = (lessons: Lesson[]) => lessons.reduce((total, lesson) => total + lesson.lessonDuration, 0);
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** The title with each match of the search marked. */
function highlight(text: string, query: string): ReactNode {
  if (!query) return text;
  const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
  return parts.map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part));
}

interface LessonRowProps {
  lesson: Lesson;
  query: string;
  actionLabel: string;
  onPlay?: () => void;
}

// One compact row: an icon, the title (wrapping, never cut), the length on
// the right. A lesson that can be watched here (a free preview) is a whole
// clickable row with a blue play icon and a "Preview" pill.
function LessonRow({ lesson, query, actionLabel, onPlay }: LessonRowProps) {
  const content = (
    <>
      <span className={cx(styles.lessonIcon, onPlay && styles.lessonIconPlay)} aria-hidden="true">
        {onPlay ? <IconPlay /> : <IconVideo />}
      </span>
      <span className={styles.lessonMain}>
        <span className={styles.lessonTitle}>{highlight(lesson.lessonTitle, query)}</span>
        {onPlay && <span className={styles.previewPill}>{actionLabel}</span>}
      </span>
      <span className={styles.lessonTime}>{formatDurationShort(lesson.lessonDuration)}</span>
    </>
  );
  return (
    <li>
      {onPlay ? (
        <button type="button" className={cx(styles.lesson, styles.playable)} onClick={onPlay} aria-label={`${actionLabel}: ${lesson.lessonTitle}`}>
          {content}
        </button>
      ) : (
        <div className={styles.lesson}>{content}</div>
      )}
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

// "Course content" on a course's page: a summary (sections, lessons, length,
// free previews), a lesson search on longer courses, then numbered sections
// (the first open) with compact lesson rows. Sections open to their full
// height (a max-height cap once cut long ones off) and only fade in.
export default function CourseSyllabus({ course, actionLabel, canPlay, onPlay, className }: CourseSyllabusProps) {
  const modules = course.courseContent;
  const ids = useId();
  const [open, setOpen] = useState<Set<number>>(() => new Set(modules.length ? [0] : []));
  const [query, setQuery] = useState('');
  const allLessons = modules.flatMap(lessonsIn);
  const previewCount = allLessons.filter(canPlay).length;

  const search = query.trim().toLowerCase();
  const matches = (lesson: Lesson) => !search || lesson.lessonTitle.toLowerCase().includes(search);
  const matchCount = search ? allLessons.filter(matches).length : 0;
  const allOpen = modules.length > 0 && open.size === modules.length;

  const toggle = (index: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  return (
    <section className={cx(styles.syllabus, className)} aria-labelledby={`${ids}-heading`}>
      <div className={styles.head}>
        <h2 id={`${ids}-heading`} className={styles.heading}>
          Course content
        </h2>
        <p className={styles.summary}>
          <span>{plural(modules.length, 'section')}</span>
          <span>{plural(allLessons.length, 'lesson')}</span>
          <span>{formatDurationShort(minutesIn(allLessons))} total</span>
          {previewCount > 0 && <span className={styles.summaryPreview}>{plural(previewCount, 'free preview')}</span>}
        </p>
      </div>

      <div className={styles.tools}>
        {allLessons.length > SEARCH_FROM_LESSONS && (
          <label className={styles.search}>
            <IconSearch className={styles.searchIcon} />
            <span className="sr-only">Search lessons</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search lessons" className={styles.searchInput} />
            {query && (
              <button type="button" className={styles.clear} onClick={() => setQuery('')} aria-label="Clear search">
                <IconClose />
              </button>
            )}
          </label>
        )}
        {search ? (
          <p className={styles.matchCount} role="status">
            {matchCount ? `${plural(matchCount, 'lesson')} found` : 'No lessons found'}
          </p>
        ) : (
          modules.length > 1 && (
            <button type="button" className={styles.expandAll} onClick={() => setOpen(allOpen ? new Set() : new Set(modules.map((_, i) => i)))}>
              {allOpen ? 'Collapse all' : 'Expand all'}
            </button>
          )
        )}
      </div>

      {search && !matchCount ? (
        <p className={styles.empty}>
          Nothing matches “{query.trim()}”.{' '}
          <button type="button" className={styles.expandAll} onClick={() => setQuery('')}>
            Show all lessons
          </button>
        </p>
      ) : (
        <div className={styles.modules}>
          {modules.map((module, mIndex) => {
            const lessons = lessonsIn(module);
            const found = lessons.filter(matches);
            if (search && !found.length) return null;
            // While searching, every section with a match is open.
            const isOpen = search ? true : open.has(mIndex);
            const panelId = `${ids}-module-${mIndex}`;
            return (
              <div key={module.moduleId} className={cx(styles.module, isOpen && styles.moduleOpen)}>
                <h3 className={styles.moduleHeading}>
                  <button type="button" className={styles.moduleHeader} aria-expanded={isOpen} aria-controls={panelId} onClick={() => toggle(mIndex)} disabled={Boolean(search)}>
                    <span className={styles.moduleNumber} aria-hidden="true">
                      {mIndex + 1}
                    </span>
                    <span className={styles.moduleText}>
                      <span className={styles.moduleTitle}>{module.moduleTitle}</span>
                      <span className={styles.moduleMeta}>
                        {search ? `${found.length} of ${plural(lessons.length, 'lesson')}` : plural(lessons.length, 'lesson')} ·{' '}
                        {formatDurationShort(minutesIn(lessons))}
                      </span>
                    </span>
                    {!search && <IconChevronDown className={cx(styles.chevron, isOpen && styles.chevronOpen)} />}
                  </button>
                </h3>
                <div id={panelId} hidden={!isOpen} className={styles.panel}>
                  {module.moduleContent.map((submodule) => {
                    const shown = submodule.submoduleContent.filter(matches);
                    if (!shown.length) return null;
                    return (
                      <div key={submodule.submoduleId} className={styles.submodule}>
                        <p className={styles.submoduleTitle}>{submodule.submoduleTitle}</p>
                        <ul className={styles.lessons}>
                          {shown.map((lesson) => (
                            <LessonRow
                              key={lesson.lessonId}
                              lesson={lesson}
                              query={search}
                              actionLabel={actionLabel}
                              onPlay={canPlay(lesson) ? () => onPlay(lesson) : undefined}
                            />
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
