'use client';

import Link from 'next/link';
import { Fragment, useState } from 'react';
import { useCourseAnalytics } from '@/features/courses/queries/courses';
import type { LessonAnalytics } from '@/features/courses/types';
import cx from '@/shared/lib/cx';
import QueryState from '@/shared/ui/QueryState';
import styles from './CourseAnalyticsView.module.css';

const clock = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
};
const at = (fraction: number, length: number) => `${Math.round(fraction * 100)}% in (${clock(fraction * length)})`;

// Bunny's retention curve: how many viewers are still watching through the video.
function Retention({ points, large = false }: { points: number[]; large?: boolean }) {
  if (points.length < 2) return <span className={styles.muted}>—</span>;
  const w = large ? 600 : 120;
  const h = large ? 140 : 28;
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${((i / (points.length - 1)) * w).toFixed(1)},${(h - (p / 100) * h).toFixed(1)}`).join('');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={large ? styles.curveLarge : styles.curve} role="img" aria-label="Viewers still watching through the video">
      {large && <line x1="0" x2={w} y1={h / 2} y2={h / 2} className={styles.half} />}
      <path d={`${d}L${w},${h}L0,${h}Z`} className={styles.area} />
      <path d={d} className={styles.line} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// One lesson opened: its retention curve, large, with what it means in plain words.
function Detail({ l, students }: { l: LessonAnalytics; students: number | null }) {
  return (
    <div className={styles.detail}>
      <Retention points={l.retention} large />
      <div className={styles.axis}>
        <span>Start</span>
        <span>Middle</span>
        <span>End</span>
      </div>
      <ul className={styles.facts}>
        <li>{l.averageRetention != null ? `A viewer watches about ${l.averageRetention}% of this video (${clock((l.averageRetention / 100) * l.lengthSeconds)} of ${clock(l.lengthSeconds)}).` : 'No viewing data from Bunny yet.'}</li>
        <li>{l.dropOffAt != null ? `Fewer than half the viewers are still watching ${at(l.dropOffAt, l.lengthSeconds)}: that's where to look for what loses them.` : l.retention.length ? 'Most viewers watch to the end.' : ''}</li>
        <li>
          {students != null && l.completed != null
            ? `${l.completed} of ${students} student${students === 1 ? '' : 's'} completed it (${l.completionRate}%).`
            : `${l.completionRate}% of the course's students completed it.`}
        </li>
      </ul>
    </div>
  );
}

// For each lesson of a course, Bunny's views and retention next to our completions. Click a lesson to
// see its retention curve. Admins open it from the course editor; educators from their panel, for
// their own courses only (scope 'educator').
export default function CourseAnalyticsView({ courseId, scope = 'admin' }: { courseId: string; scope?: 'admin' | 'educator' }) {
  const query = useCourseAnalytics(courseId, scope);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <QueryState queries={[query]}>
      {(data) => {
        const watched = data.lessons.filter((l) => l.averageRetention != null);
        const weakest = [...watched].sort((a, b) => a.averageRetention! - b.averageRetention!)[0];
        return (
          <div className={styles.page}>
            <div className={styles.head}>
              <div>
                <Link href={scope === 'educator' ? '/educator' : `/admin/courses/${courseId}`} className={styles.back}>
                  {scope === 'educator' ? '← Back to your dashboard' : '← Back to the course'}
                </Link>
                <h2 className={styles.title}>{`Lesson analytics: ${data.courseTitle}`}</h2>
                <p className={styles.muted}>
                  {`${data.students != null ? `${data.students} student${data.students === 1 ? '' : 's'} · ` : ''}${data.lessons.length} lessons. Views and retention come from Bunny (every viewer, previews and admins included); completions are this course's students.`}
                </p>
              </div>
              {weakest && weakest.averageRetention! < 60 && (
                <p className={styles.tip}>{`Lowest retention: “${weakest.lessonTitle}” (viewers watch about ${weakest.averageRetention}%).`}</p>
              )}
            </div>
            {data.error && <p className={styles.error}>{`Bunny: ${data.error}. Completions still show.`}</p>}
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Lesson</th>
                    <th scope="col">Length</th>
                    <th scope="col">Views</th>
                    <th scope="col">Retention</th>
                    <th scope="col">Watched</th>
                    <th scope="col">Drop-off</th>
                    <th scope="col">Completed</th>
                  </tr>
                </thead>
                <tbody>
                  {data.lessons.map((l, i) => {
                    const isOpen = open === l.lessonId;
                    const newSection = i === 0 || data.lessons[i - 1].moduleTitle !== l.moduleTitle;
                    return (
                      <Fragment key={l.lessonId}>
                        {newSection && (
                          <tr className={styles.section}>
                            <th scope="rowgroup" colSpan={7}>
                              {l.moduleTitle}
                            </th>
                          </tr>
                        )}
                        <tr className={cx(styles.row, isOpen && styles.rowOpen)} onClick={() => setOpen(isOpen ? null : l.lessonId)}>
                          <th scope="row">
                            <button type="button" className={styles.lessonButton} aria-expanded={isOpen} onClick={(e) => (e.stopPropagation(), setOpen(isOpen ? null : l.lessonId))}>
                              <span className={styles.lessonTitle}>{l.lessonTitle}</span>
                              <span className={styles.muted}>{l.submoduleTitle}</span>
                            </button>
                          </th>
                          <td>{l.videoId ? clock(l.lengthSeconds) : 'No video'}</td>
                          <td>{l.views.toLocaleString('en-IN')}</td>
                          <td>
                            <Retention points={l.retention} />
                          </td>
                          <td className={cx(l.averageRetention != null && l.averageRetention < 40 && styles.low)}>{l.averageRetention == null ? '—' : `${l.averageRetention}%`}</td>
                          <td>{l.dropOffAt == null ? '—' : `${Math.round(l.dropOffAt * 100)}%`}</td>
                          <td>
                            <span className={styles.completion}>
                              <span className={styles.track}>
                                <span className={styles.fill} style={{ transform: `scaleX(${l.completionRate / 100})` }} />
                              </span>
                              {l.completed != null ? `${l.completed} · ${l.completionRate}%` : `${l.completionRate}%`}
                            </span>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className={styles.detailRow}>
                            <td colSpan={7}>
                              <Detail l={l} students={data.students} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className={styles.muted}>
              Watched: on average, how much of the video a viewer sees. Drop-off: how far in fewer than half the viewers are left. Completed: students who ticked the lesson
              off (90% watched, or marked done).
            </p>
          </div>
        );
      }}
    </QueryState>
  );
}
