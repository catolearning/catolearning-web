'use client';

import Image from 'next/image';
import { assets } from '@/assets/assets';
import { usePlatformStats } from '@/features/courses';
import styles from './SocialProof.module.css';

// A handful of real avatar assets used purely as faces in the cluster — the
// "+N" bubble at the end covers the rest of the real (computed) student count.
const AVATARS = [
  assets.profile_img_1,
  assets.profile_img2,
  assets.profile_img_2,
  assets.profile_img3,
  assets.profile_img_3,
  assets.profile_img,
];

const CheckIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={styles.check}>
    <path
      fillRule="evenodd"
      d="M16.7 5.3a1 1 0 010 1.4l-7.5 7.5a1 1 0 01-1.4 0l-3.5-3.5a1 1 0 111.4-1.4L8.5 12l6.8-6.8a1 1 0 011.4 0z"
      clipRule="evenodd"
    />
  </svg>
);

const StarIcon = ({ filled }: { filled: boolean }) => (
  <svg viewBox="0 0 20 20" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" className={styles.star}>
    <path
      strokeWidth={filled ? 0 : 1.2}
      d="M10 1.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"
    />
  </svg>
);

// Only what the platform offers today (no doubt support until it exists).
const TRUST_BADGES = ['Expert-Led Faculty', 'Syllabus-Mapped Content', 'Free Lesson Previews', 'Free UGC NET Mock Tests', 'Learn on Any Device'];

const SocialProof = () => {
  // Placeholder numbers for the moment before stats load, so the hero
  // doesn't jump; the real ones replace them in place.
  const { data: stats } = usePlatformStats();
  const { totalStudents, averageRating } = stats ?? { totalStudents: 0, averageRating: '0.0' };
  const overflowCount = Math.max(totalStudents - AVATARS.length, 0);
  const filledStars = Math.round(Number(averageRating));

  return (
    <div className={styles.root}>
      <div className={styles.avatars}>
        {AVATARS.map((src, i) => (
          <Image key={i} src={src} alt="" width={200} height={200} className={styles.avatar} />
        ))}
        <div className={styles.overflow}>+{overflowCount}</div>
      </div>

      <p className={styles.students}>
        <span className={styles.studentsCount}>{totalStudents}+ students</span> preparing with Catolearning
      </p>
      <div className={styles.rating}>
        {[...Array(5)].map((_, i) => (
          <StarIcon key={i} filled={i < filledStars} />
        ))}
        <span className={styles.ratingLabel}>{averageRating} average rating</span>
      </div>

      <div className={styles.badges}>
        {TRUST_BADGES.map((badge) => (
          <div key={badge} className={styles.badge}>
            <CheckIcon />
            {badge}
          </div>
        ))}
      </div>
    </div>
  );
};

export default SocialProof;
