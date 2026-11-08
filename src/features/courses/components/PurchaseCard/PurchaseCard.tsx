import type { Ref } from 'react';
import Image from 'next/image';
import { assets } from '@/assets/assets';
import { calculateCourseDuration, calculateRating, calculateNoOfLessons, discountedPrice } from '@/features/courses/lib/courseStats';
import { formatPrice } from '@/shared/lib/format';
import LessonEmbed from '@/shared/ui/LessonEmbed';
import type { Course } from '@/features/courses/types';
import styles from './PurchaseCard.module.css';

const PERKS = [
  'Lifetime access with free updates.',
  'Step-by-step, hands-on project guidance.',
  'Downloadable notes and practice sets.',
  'Quizzes to test your knowledge.',
  'Certificate of completion.',
];

// Sticky-feeling sidebar card on a course page: thumbnail (or the free
// preview player once a preview lesson is clicked), price, quick stats,
// the enroll button and what's included.
interface PurchaseCardProps {
  course: Course;
  /** Free-preview lesson playing in place of the thumbnail. */
  previewUrl: string | null;
  isEnrolled: boolean;
  onEnroll: () => void;
  /** The course page scrolls here when a preview starts. */
  ref?: Ref<HTMLDivElement>;
}

export default function PurchaseCard({ course, previewUrl, isEnrolled, onEnroll, ref }: PurchaseCardProps) {
  return (
    <div ref={ref} className={styles.card}>
      {previewUrl ? (
        <LessonEmbed lessonUrl={previewUrl} autoplay className={styles.player} />
      ) : (
        // Above the fold and the page's largest image: load it right away.
        <Image
          className={styles.thumbnail}
          src={course.courseThumbnail}
          alt=""
          width={1056}
          height={594}
          sizes="(min-width: 768px) 424px, 100vw"
          loading="eager"
          fetchPriority="high"
        />
      )}
      <div className={styles.body}>
        {course.isComingSoon ? (
          <p className={styles.launching}>Coming soon. Enrollment opens when the course launches.</p>
        ) : (
          <div className={styles.deadline}>
            <Image className={styles.clockIcon} src={assets.time_left_clock_icon} alt="time left clock icon" width={15} height={18} />
            <p className={styles.deadlineText}>
              <span className={styles.deadlineStrong}>5 days</span> left at this price!
            </p>
          </div>
        )}

        <div className={styles.pricing}>
          <p className={styles.price}>{formatPrice(discountedPrice(course))}</p>
          {course.discount > 0 && (
            <>
              <p className={styles.originalPrice}>{formatPrice(course.coursePrice)}</p>
              <p className={styles.discount}>{course.discount}% off</p>
            </>
          )}
        </div>

        {calculateNoOfLessons(course) > 0 && (
          <div className={styles.stats}>
            <div className={styles.stat}>
              <Image src={assets.star} alt="star icon" width={18} height={17} />
              <p>{calculateRating(course)}</p>
            </div>
            <div className={styles.divider} />
            <div className={styles.stat}>
              <Image src={assets.time_clock_icon} alt="clock icon" width={18} height={18} />
              <p>{calculateCourseDuration(course)}</p>
            </div>
            <div className={styles.divider} />
            <div className={styles.stat}>
              <Image src={assets.lesson_icon} alt="clock icon" width={21} height={18} />
              <p>{calculateNoOfLessons(course)} lessons</p>
            </div>
          </div>
        )}

        <button type="button" onClick={onEnroll} className={styles.enroll} disabled={course.isComingSoon}>
          {course.isComingSoon ? 'Coming soon' : isEnrolled ? 'Already Enrolled' : 'Enroll Now'}
        </button>

        <div className={styles.perks}>
          <p className={styles.perksTitle}>What&apos;s in the course?</p>
          <ul className={styles.perkList}>
            {PERKS.map((perk) => (
              <li key={perk}>{perk}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
