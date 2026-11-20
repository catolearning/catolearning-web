'use client';

import Link from 'next/link';
import { useContinueLesson } from '@/features/enrollments';
import { IconArrowRight } from '@/shared/ui/icons';
import styles from './HeroActions.module.css';

// The hero's buttons, main action first. A student with a course to carry on gets "Continue learning"
// straight into the lesson they should watch next (useContinueLesson, the Continue learning card's pick)
// and "My learning"; everyone else gets Explore Courses and the free mock tests.
export default function HeroActions() {
  const resume = useContinueLesson();

  return (
    <div className={styles.actions}>
      {resume ? (
        <>
          <Link href={resume.href} className={styles.primary} title={`Continue ${resume.courseTitle}`}>
            Continue learning
            <IconArrowRight className={styles.arrow} />
          </Link>
          <Link href="/my-enrollments" className={styles.secondary}>
            My learning
          </Link>
        </>
      ) : (
        <>
          <Link href="/course-list" className={styles.primary}>
            Explore Courses
            <IconArrowRight className={styles.arrow} />
          </Link>
          <Link href="/mock-tests" className={styles.secondary}>
            Free mock tests
          </Link>
        </>
      )}
    </div>
  );
}
