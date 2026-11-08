'use client';

import { usePlatformStats } from '@/features/courses';
import styles from './SocialProof.module.css';

/** Student numbers show once they say something good; below that, the catalogue speaks instead. */
const SHOW_STUDENTS_FROM = 50;
const SHOW_RATING_FROM = 5;

const CheckIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={styles.check} aria-hidden="true">
    <path
      fillRule="evenodd"
      d="M16.7 5.3a1 1 0 010 1.4l-7.5 7.5a1 1 0 01-1.4 0l-3.5-3.5a1 1 0 111.4-1.4L8.5 12l6.8-6.8a1 1 0 011.4 0z"
      clipRule="evenodd"
    />
  </svg>
);

const StarIcon = ({ filled }: { filled: boolean }) => (
  <svg viewBox="0 0 20 20" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" className={styles.star} aria-hidden="true">
    <path strokeWidth={filled ? 0 : 1.2} d="M10 1.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" />
  </svg>
);

// Only what the platform really offers today (no mock tests or doubt
// support until they exist).
const TRUST_BADGES = ['Expert-led faculty', 'Syllabus-mapped lessons', 'Free lesson previews', 'Learn on any device'];

// Under the hero's buttons: real numbers only. Students and ratings appear
// once there are enough to mean something; until then, the size of the
// catalogue. The line keeps its height while loading, so nothing shifts.
const SocialProof = () => {
  const { data: stats } = usePlatformStats();
  const showStudents = (stats?.totalStudents ?? 0) >= SHOW_STUDENTS_FROM;
  const showRating = (stats?.ratingCount ?? 0) >= SHOW_RATING_FROM;
  const hours = Math.floor((stats?.totalMinutes ?? 0) / 60);
  const rating = Number(stats?.averageRating ?? 0);

  return (
    <div className={styles.root}>
      <div className={styles.proof} aria-live="polite">
        {stats &&
          (showStudents || showRating ? (
            <>
              {showStudents && (
                <p className={styles.students}>
                  <span className={styles.studentsCount}>{stats.totalStudents.toLocaleString('en-IN')}+ students</span> preparing with CatoLearning
                </p>
              )}
              {showRating && (
                <p className={styles.rating}>
                  {[...Array(5)].map((_, i) => (
                    <StarIcon key={i} filled={i < Math.round(rating)} />
                  ))}
                  <span className={styles.ratingLabel}>
                    {stats.averageRating} from {stats.ratingCount.toLocaleString('en-IN')} ratings
                  </span>
                </p>
              )}
            </>
          ) : (
            stats.totalCourses > 0 && (
              <p className={styles.students}>
                <span className={styles.studentsCount}>
                  {stats.totalCourses} course{stats.totalCourses === 1 ? '' : 's'}
                </span>
                {hours > 0 && (
                  <>
                    {' · '}
                    <span className={styles.studentsCount}>{hours}+ hours</span> of video lessons
                  </>
                )}
              </p>
            )
          ))}
      </div>

      <ul className={styles.badges}>
        {TRUST_BADGES.map((badge) => (
          <li key={badge} className={styles.badge}>
            <CheckIcon />
            {badge}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default SocialProof;
