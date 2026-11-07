'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useAuth } from '@/features/auth';
import { useCourses } from '@/features/courses';
import { useMyEnrollments } from '@/features/enrollments/queries/enrollments';
import { useMyProgress } from '@/features/enrollments/queries/progress';
import { pickContinue } from '@/features/enrollments/lib/continueLearning';
import ProgressBar from '@/shared/ui/ProgressBar';
import { IconPlay } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import styles from './ContinueLearning.module.css';

const minutesLeft = (seconds: number) => {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes} min`;
};

// One tap back into learning: the lesson a student should watch next (see
// pickContinue), with how far into it and the course they are. Renders
// nothing for anyone but a student with an unfinished course, so it can sit
// on any page.
export default function ContinueLearning({ className }: { className?: string }) {
  const { role } = useAuth();
  const enrollmentsQuery = useMyEnrollments();
  const coursesQuery = useCourses();
  const progressQuery = useMyProgress();
  if (role !== 'student' || !enrollmentsQuery.data || !coursesQuery.data || !progressQuery.data) return null;

  const enrolled = new Set(enrollmentsQuery.data.map((e) => e.courseId));
  const pick = pickContinue(
    coursesQuery.data.filter((c) => enrolled.has(c._id)),
    progressQuery.data
  );
  if (!pick) return null;

  const { course, lesson, lessonCount, percent, watchedSeconds, totalSeconds, started } = pick;
  const href = `/player/${course._id}?lesson=${encodeURIComponent(lesson.lessonId)}`;
  const midLesson = watchedSeconds > 0;
  const action = midLesson ? 'Resume' : started ? 'Play next lesson' : 'Start course';

  return (
    <section className={cx(styles.card, className)} aria-labelledby="continue-heading">
      <Link href={href} className={styles.thumb} tabIndex={-1} aria-hidden="true">
        <Image src={course.courseThumbnail} alt="" width={1056} height={594} sizes="(min-width: 640px) 240px, 100vw" className={styles.image} />
        <span className={styles.play}>
          <IconPlay className={styles.playIcon} />
        </span>
        {midLesson && (
          <span className={styles.lessonTrack}>
            <span className={styles.lessonFill} style={{ transform: `scaleX(${Math.min(1, watchedSeconds / totalSeconds)})` }} />
          </span>
        )}
      </Link>

      <div className={styles.body}>
        <p className={styles.kicker}>{started ? 'Continue learning' : 'Start learning'}</p>
        <h2 id="continue-heading" className={styles.title}>
          {course.courseTitle}
        </h2>
        <p className={styles.lesson}>
          Lesson {lesson.number} of {lessonCount} · {lesson.lessonTitle}
        </p>
        <div className={styles.progress}>
          <ProgressBar percent={percent} className={styles.progressBar} />
          <span className={styles.progressText}>{percent}% of the course done</span>
        </div>
      </div>

      <Link href={href} className={styles.action}>
        <IconPlay className={styles.actionIcon} />
        <span>
          {action}
          <span className={styles.actionMeta}>
            {midLesson ? `${minutesLeft(totalSeconds - watchedSeconds)} left` : minutesLeft(totalSeconds)}
          </span>
        </span>
      </Link>
    </section>
  );
}
