import { calculateCourseDuration, calculateNoOfLessons, validityLabel, type Course } from '@/features/courses';
import styles from './CheckoutIncludes.module.css';

// What the buyer gets, from the course's own numbers, so it can't drift from the syllabus.
export default function CheckoutIncludes({ course }: { course: Course }) {
  const chapters = course.courseContent.length;
  const items = [
    `${calculateNoOfLessons(course)} video lesson${calculateNoOfLessons(course) === 1 ? '' : 's'} in ${chapters} chapter${chapters === 1 ? '' : 's'}`,
    `${calculateCourseDuration(course)} of content`,
    ...(course.educator ? [`Taught by ${course.educator.name}`] : []),
    'Instant access as soon as your payment goes through',
    // Stated before paying whenever the course has a limit.
    ...(course.validityMonths ? [`Access for ${validityLabel(course.validityMonths)} from the day you pay`] : []),
    'Watch on your phone, tablet or computer',
    'Your progress is saved, so you can pick up where you left off',
  ];

  return (
    <section className={styles.card} aria-labelledby="checkout-includes">
      <h2 id="checkout-includes" className={styles.heading}>
        What you get
      </h2>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item} className={styles.item}>
            <svg className={styles.check} viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}
