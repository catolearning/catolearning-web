'use client';

import { usePlatformStats } from '@/features/courses';
import styles from './SocialProof.module.css';

// Ratings are only worth showing once a few students have rated.
const MIN_RATINGS = 5;

const CheckIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={styles.check} aria-hidden="true">
    <path
      fillRule="evenodd"
      d="M16.7 5.3a1 1 0 010 1.4l-7.5 7.5a1 1 0 01-1.4 0l-3.5-3.5a1 1 0 111.4-1.4L8.5 12l6.8-6.8a1 1 0 011.4 0z"
      clipRule="evenodd"
    />
  </svg>
);

// Only what the platform offers today (no doubt support until it exists).
const FEATURES = ['Free lesson previews', 'Free UGC NET mock tests', 'Learn on any device'];

/** "290+" for big numbers, the exact count for small ones. */
const roundDown = (n: number) => (n >= 20 ? `${Math.floor(n / 10) * 10}+` : String(n));

// The hero's proof: real numbers from published courses (GET /api/stats/platform),
// each shown only when it's there. No stock faces, no empty stars.
const SocialProof = () => {
  const { data: stats } = usePlatformStats();
  const hours = stats ? Math.floor(stats.totalMinutes / 60) : 0;
  const items = stats
    ? [
        stats.totalStudents > 0 && { value: roundDown(stats.totalStudents), label: stats.totalStudents === 1 ? 'student enrolled' : 'students enrolled' },
        hours > 0 && { value: roundDown(hours), label: 'hours of video lessons' },
        stats.ratingCount >= MIN_RATINGS && { value: `${stats.averageRating} ★`, label: `from ${stats.ratingCount} ratings` },
      ].filter((item) => !!item)
    : [];

  return (
    <div className={styles.root}>
      {/* Keeps its height while the numbers load, so nothing below moves. */}
      <dl className={styles.stats}>
        {items.map((item) => (
          <div key={item.label} className={styles.stat}>
            <dt className={styles.label}>{item.label}</dt>
            <dd className={styles.value}>{item.value}</dd>
          </div>
        ))}
      </dl>
      <ul className={styles.features}>
        {FEATURES.map((feature) => (
          <li key={feature}>
            <CheckIcon />
            {feature}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default SocialProof;
