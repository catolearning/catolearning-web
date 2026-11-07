'use client';

import { useState } from 'react';
import { useAuth } from '@/features/auth';
import { useRateCourse } from '@/features/courses/queries/courses';
import type { Course } from '@/features/courses/types';
import { useToast } from '@/shared/ui/Toast';
import cx from '@/shared/lib/cx';
import styles from './RateCourse.module.css';

const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

const Star = ({ filled }: { filled: boolean }) => (
  <svg viewBox="0 0 24 24" width={28} height={28} aria-hidden="true" className={cx(styles.star, filled && styles.filled)}>
    <path d="m12 3.2 2.7 5.5 6 .9-4.4 4.2 1 6-5.3-2.8-5.3 2.8 1-6-4.4-4.2 6-.9L12 3.2Z" />
  </svg>
);

// Five clickable stars for an enrolled student to rate (or re-rate) the
// course. Their saved rating comes back in course.courseRatings.
export default function RateCourse({ course, className }: { course: Course; className?: string }) {
  const { user } = useAuth();
  const toast = useToast();
  const rate = useRateCourse();
  const saved = course.courseRatings.find((r) => r.userId === user?._id)?.rating ?? 0;
  const [hover, setHover] = useState(0);
  // Shows the pick at once, before the course refetches.
  const [picked, setPicked] = useState(0);
  const current = picked || saved;
  const shown = hover || current;

  const choose = (rating: number) => {
    setPicked(rating);
    rate.mutate(
      { courseId: course._id, rating },
      {
        onSuccess: () => toast.success(saved ? 'Rating updated' : 'Thanks for rating this course'),
        onError: (error) => {
          setPicked(0);
          toast.error(error.message);
        },
      }
    );
  };

  return (
    <div className={cx(styles.rate, className)}>
      <p className={styles.label} id="rate-course-label">
        {current ? 'Your rating' : 'Rate this course'}
      </p>
      <div className={styles.row}>
        <div role="radiogroup" aria-labelledby="rate-course-label" className={styles.stars} onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={current === value}
              aria-label={`${value} star${value > 1 ? 's' : ''}, ${LABELS[value]}`}
              className={styles.button}
              onMouseEnter={() => setHover(value)}
              onFocus={() => setHover(value)}
              onBlur={() => setHover(0)}
              onClick={() => choose(value)}
              disabled={rate.isPending}
            >
              <Star filled={value <= shown} />
            </button>
          ))}
        </div>
        <span className={styles.hint} aria-hidden="true">
          {LABELS[shown]}
        </span>
      </div>
    </div>
  );
}
