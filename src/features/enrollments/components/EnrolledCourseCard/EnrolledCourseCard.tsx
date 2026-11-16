import Image from 'next/image';
import Link from 'next/link';
import { hasEnded, type Course } from '@/features/courses';
import { formatDate, formatDurationShort } from '@/shared/lib/format';
import { IconPlay } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import styles from './EnrolledCourseCard.module.css';

export type CourseStatus = 'progress' | 'new' | 'completed';

export const STATUS_LABEL: Record<CourseStatus, string> = { progress: 'In progress', new: 'Not started', completed: 'Completed' };
const ACTION: Record<CourseStatus, string> = { progress: 'Continue', new: 'Start course', completed: 'Watch again' };
const STATUS_CLASS: Record<CourseStatus, string> = { progress: styles.statusProgress, new: styles.statusNew, completed: styles.statusCompleted };

interface EnrolledCourseCardProps {
  course: Course;
  status: CourseStatus;
  doneCount: number;
  lessonCount: number;
  /** When the student's access ends (null: never). */
  expiresAt: string | null;
}

// One of the student's courses: where they are in it and the one thing to
// do next. The thumbnail and main button open the player (which resumes the
// last lesson); "Course details" opens the course's page.
// Once the course's validity has run out, the card says so and leads to the course page to renew.
export default function EnrolledCourseCard({ course, status, doneCount, lessonCount, expiresAt }: EnrolledCourseCardProps) {
  const percent = lessonCount ? Math.round((doneCount / lessonCount) * 100) : 0;
  const minutes = course.courseContent.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent)).reduce((t, l) => t + l.lessonDuration, 0);
  const ended = hasEnded(expiresAt);
  const coursePage = `/course/${course.slug}`;
  const playerHref = ended ? coursePage : `/player/${course._id}`;

  return (
    <article className={styles.card}>
      <Link href={playerHref} className={styles.thumb} tabIndex={-1} aria-hidden="true">
        <Image src={course.courseThumbnail} alt="" width={1056} height={594} sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw" className={styles.image} />
        <span className={styles.play}>
          <IconPlay className={styles.playIcon} />
        </span>
      </Link>

      <div className={styles.body}>
        <p className={cx(styles.status, ended ? styles.statusNew : STATUS_CLASS[status])}>{ended ? 'Access ended' : STATUS_LABEL[status]}</p>
        <h3 className={styles.title}>{course.courseTitle}</h3>
        <p className={styles.meta}>
          {course.educator?.name}
          {course.educator && ' · '}
          {formatDurationShort(minutes)}
          {expiresAt && (ended ? ` · Ended ${formatDate(expiresAt)}` : ` · Access until ${formatDate(expiresAt)}`)}
        </p>

        <div className={styles.progress}>
          <span className={styles.track} aria-hidden="true">
            <span className={cx(styles.fill, status === 'completed' && styles.fillDone)} style={{ transform: `scaleX(${percent / 100})` }} />
          </span>
          <span className={styles.progressText}>
            {doneCount} of {lessonCount} lessons · {percent}%
          </span>
        </div>

        <div className={styles.actions}>
          <Link href={playerHref} className={styles.primary}>
            {!ended && <IconPlay className={styles.actionIcon} />}
            {ended ? 'Renew access' : ACTION[status]}
            <span className="sr-only">: {course.courseTitle}</span>
          </Link>
          <Link href={coursePage} className={styles.secondary}>
            Course details
            <span className="sr-only"> for {course.courseTitle}</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
