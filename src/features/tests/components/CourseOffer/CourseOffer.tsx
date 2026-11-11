'use client';

import Image from 'next/image';
import { discountedPrice, useCourse } from '@/features/courses';
import { useMyEnrollments } from '@/features/enrollments';
import type { MockTestSummary } from '@/features/tests/types';
import { formatPrice } from '@/shared/lib/format';
import Button from '@/shared/ui/Button';
import styles from './CourseOffer.module.css';

// The course an admin linked to this test, shown under the score. Students
// already enrolled don't see it. The link carries the test's coupon and
// tags the visit so the marketing report credits the mock test.
export default function CourseOffer({ test }: { test: MockTestSummary }) {
  const courseQuery = useCourse(test.courseId ?? '');
  const enrollmentsQuery = useMyEnrollments();
  const course = courseQuery.data;
  if (!course || (!course.isPublished && !course.isComingSoon) || enrollmentsQuery.isEnrolledIn(course._id)) return null;

  const params = new URLSearchParams({ utm_source: 'mock-test', utm_medium: 'result', utm_campaign: test.slug });
  if (test.couponCode && course.isPublished) params.set('coupon', test.couponCode);
  const price = discountedPrice(course);

  return (
    <section className={styles.offer} aria-labelledby="course-offer">
      <Image src={course.courseThumbnail} alt="" width={1056} height={594} sizes="(min-width: 640px) 200px, 100vw" className={styles.thumbnail} />
      <div className={styles.body}>
        <p className={styles.kicker}>Prepare with the full course</p>
        <h2 id="course-offer" className={styles.title}>
          {course.courseTitle}
        </h2>
        {course.educator?.name && <p className={styles.muted}>{course.educator.name}</p>}
        <p className={styles.price}>
          {course.isComingSoon ? 'Coming soon' : formatPrice(price)}
          {course.isPublished && test.couponCode && <span className={styles.muted}>{` · use ${test.couponCode} at checkout`}</span>}
        </p>
        <Button href={`/course/${course.slug}?${params}`} size="sm" className={styles.action}>
          See the course
        </Button>
      </div>
    </section>
  );
}
