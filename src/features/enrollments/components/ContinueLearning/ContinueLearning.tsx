'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useAuth } from '@/features/auth';
import { hasEnded } from '@/features/courses';
import { useMyCourses, useMyEnrollments } from '@/features/enrollments/queries/enrollments';
import { useMyProgress } from '@/features/enrollments/queries/progress';
import { pickContinue } from '@/features/enrollments/lib/continueLearning';
import { IconClock, IconPlay } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import styles from './ContinueLearning.module.css';

/** Up to this many lessons get one segment each; longer courses get a smooth bar. */
const MAX_SEGMENTS = 24;

const minutes = (seconds: number) => {
  const total = Math.max(1, Math.round(seconds / 60));
  return total >= 60 ? `${Math.floor(total / 60)}h ${total % 60}m` : `${total} min`;
};

// One tap back into learning: the lesson a student should watch next (see
// pickContinue), as the page's hero. The course artwork tints it softly,
// the thumbnail shows how far into the lesson they are, and a strip shows
// every lesson of the course. Renders nothing for anyone but a student with
// an unfinished course, so it can sit on any page.
export default function ContinueLearning({ className }: { className?: string }) {
  const { role } = useAuth();
  const enrollmentsQuery = useMyEnrollments();
  const coursesQuery = useMyCourses();
  const progressQuery = useMyProgress();
  if (role !== 'student' || !enrollmentsQuery.data || !coursesQuery.data || !progressQuery.data) return null;

  const enrolled = new Set(enrollmentsQuery.data.filter((e) => !hasEnded(e.expiresAt)).map((e) => e.courseId));
  const pick = pickContinue(
    coursesQuery.data.filter((c) => enrolled.has(c._id)),
    progressQuery.data
  );
  if (!pick) return null;

  const { course, lesson, lessonCount, percent, doneCount, states, watchedSeconds, totalSeconds, started } = pick;
  const href = `/player/${course._id}?lesson=${encodeURIComponent(lesson.lessonId)}`;
  const midLesson = watchedSeconds > 0;
  const timeLabel = midLesson ? `${minutes(totalSeconds - watchedSeconds)} left` : minutes(totalSeconds);
  const action = midLesson ? 'Resume lesson' : started ? 'Play next lesson' : 'Start course';

  return (
    // The whole card is the link: one big target, and the button inside is only its visual cue.
    <Link href={href} className={cx(styles.card, className)} aria-label={`${action}: ${lesson.lessonTitle}, ${course.courseTitle}`}>
      <Image src={course.courseThumbnail} alt="" fill sizes="(min-width: 1024px) 1100px, 100vw" className={styles.glow} aria-hidden="true" />

      <div className={styles.inner}>
      <div className={styles.thumb}>
        <Image src={course.courseThumbnail} alt="" width={1056} height={594} sizes="(min-width: 640px) 300px, 100vw" className={styles.image} />
        <span className={styles.play} aria-hidden="true">
          <IconPlay className={styles.playIcon} />
        </span>
        <span className={styles.timeChip}>{timeLabel}</span>
        {midLesson && (
          <span className={styles.lessonTrack} aria-hidden="true">
            <span className={styles.lessonFill} style={{ transform: `scaleX(${Math.min(1, watchedSeconds / totalSeconds)})` }} />
          </span>
        )}
      </div>

      <div className={styles.body}>
        <p className={styles.kicker}>
          <span className={styles.badge}>{started ? 'Continue learning' : 'Start learning'}</span>
          <span className={styles.module}>{lesson.moduleTitle}</span>
        </p>
        <h2 className={styles.title}>{course.courseTitle}</h2>
        <p className={styles.lesson}>
          <span className={styles.lessonNumber}>Lesson {lesson.number}</span> {lesson.lessonTitle}
        </p>

        <div className={styles.progress}>
          {lessonCount <= MAX_SEGMENTS ? (
            <span className={styles.segments} aria-hidden="true">
              {states.map((state, i) => (
                <span key={i} className={cx(styles.segment, styles[state])} />
              ))}
            </span>
          ) : (
            <span className={styles.bar} aria-hidden="true">
              <span className={styles.barFill} style={{ transform: `scaleX(${percent / 100})` }} />
            </span>
          )}
          <span className={styles.progressText}>
            {doneCount} of {lessonCount} lessons · {percent}%
          </span>
        </div>
      </div>

      <span className={styles.action} aria-hidden="true">
        <IconPlay className={styles.actionIcon} />
        {action}
        <span className={styles.actionMeta}>
          <IconClock className={styles.clockIcon} />
          {timeLabel}
        </span>
      </span>
      </div>
    </Link>
  );
}
