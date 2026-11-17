import Image from 'next/image';
import Link from 'next/link';
import { calculateRating } from '@/features/courses/lib/courseStats';
import { plainText, teaserOf } from '@/features/courses/lib/courseText';
import Badge from '@/shared/ui/Badge';
import StarRating from '@/shared/ui/StarRating';
import { formatDurationShort } from '@/shared/lib/format';
import { IconClock, IconVideo } from '@/shared/ui/icons';
import type { Course } from '@/features/courses/types';
import styles from './CourseHeader.module.css';
import { educatorsOf, namesOf } from '@/features/courses/lib/educators';

const plural = (count: number, word: string) => `${count.toLocaleString('en-IN')} ${word}${count === 1 ? '' : 's'}`;

// The top of a course's page: a way back to the course list, the title, a
// short subtitle from the description, then who teaches it and what it
// holds. A course without ratings or students yet says "New course" rather
// than showing zeros.
export default function CourseHeader({ course, isEnrolled }: { course: Course; isEnrolled: boolean }) {
  const rating = calculateRating(course);
  const ratingCount = course.courseRatings.length;
  const lessons = course.courseContent.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent));
  const minutes = lessons.reduce((total, lesson) => total + lesson.lessonDuration, 0);

  return (
    <header className={styles.header}>
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <Link href="/course-list">Courses</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page" className={styles.crumbCurrent}>
          {course.courseTitle}
        </span>
      </nav>

      <div className={styles.badges}>
        {course.isComingSoon && <Badge tone="info">Coming soon</Badge>}
        {isEnrolled && <Badge tone="success">You&apos;re enrolled</Badge>}
        {!course.isComingSoon && !ratingCount && course.enrollmentCount === 0 && <Badge tone="info">New course</Badge>}
      </div>

      <h1 className={styles.title}>{course.courseTitle}</h1>
      <p className={styles.subtitle}>{teaserOf(plainText(course.courseDescription))}</p>

      <div className={styles.meta}>
        {ratingCount > 0 && (
          <span className={styles.rating}>
            <strong>{rating.toFixed(1)}</strong>
            <StarRating rating={rating} size="sm" />
            <span>({plural(ratingCount, 'rating')})</span>
          </span>
        )}
        {course.enrollmentCount > 0 && <span>{plural(course.enrollmentCount, 'student')}</span>}
        {course.educator && (
          <span className={styles.byline}>
            {/* Everyone teaching it, the main educator first, faces overlapping. */}
            <span className={styles.avatars}>
              {educatorsOf(course).map((e) => (
                <Image key={e._id} src={e.imageUrl} alt="" width={28} height={28} className={styles.avatar} />
              ))}
            </span>
            <span>
              By <a href="#educator">{namesOf(educatorsOf(course))}</a>
            </span>
          </span>
        )}
      </div>

      {lessons.length > 0 && (
        <p className={styles.facts}>
          <span>
            <IconClock className={styles.factIcon} />
            {formatDurationShort(minutes)} of video
          </span>
          <span>
            <IconVideo className={styles.factIcon} />
            {plural(lessons.length, 'lesson')} in {plural(course.courseContent.length, 'section')}
          </span>
        </p>
      )}
    </header>
  );
}
