'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter, notFound } from 'next/navigation';
import { calculateCourseDuration, calculateNoOfLessons, useCourse, type Course } from '@/features/courses';
import { RequireRole } from '@/features/auth';
import { useCheckout, useMyEnrollments } from '@/features/enrollments/queries/enrollments';
import { useToast } from '@/shared/ui/Toast';
import QueryState from '@/shared/ui/QueryState';
import OrderSummary from '@/features/enrollments/components/OrderSummary';
import PaymentMethodPicker from '@/features/enrollments/components/PaymentMethodPicker';
import CheckoutIncludes from '@/features/enrollments/components/CheckoutIncludes';
import CheckoutFaq from '@/features/enrollments/components/CheckoutFaq';
import type { PaymentMethod } from '@/features/enrollments/types';
import styles from './CheckoutView.module.css';

export default function CheckoutView({ courseId }: { courseId: string }) {
  return (
    <RequireRole role="student">
      <CheckoutLoader courseId={courseId} />
    </RequireRole>
  );
}

function CheckoutLoader({ courseId }: { courseId: string }) {
  const courseQuery = useCourse(courseId);
  const enrollmentsQuery = useMyEnrollments();

  return (
    <QueryState queries={[courseQuery, enrollmentsQuery]} spinnerSize="lg">
      {(course) => (course && !course.isComingSoon ? <CheckoutContent course={course} alreadyEnrolled={enrollmentsQuery.isEnrolledIn(course._id)} /> : notFound())}
    </QueryState>
  );
}

function CheckoutContent({ course, alreadyEnrolled }: { course: Course; alreadyEnrolled: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const checkout = useCheckout();
  const [method, setMethod] = useState<PaymentMethod>('card');

  // Covers a visitor landing here directly (e.g. a stale link) for a
  // course they already own.
  useEffect(() => {
    if (alreadyEnrolled) router.replace('/my-enrollments');
  }, [alreadyEnrolled, router]);

  if (alreadyEnrolled) return null;

  // The price is computed server-side at checkout; the summary only shows it.
  const handlePay = () =>
    checkout.mutate(
      { courseId: course._id, method },
      {
        onSuccess: () => {
          toast.success('Payment successful — you are enrolled!');
          router.replace('/my-enrollments');
        },
        onError: (error) => toast.error(error.message),
      }
    );

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Checkout</h1>
      <div className={styles.layout}>
        {/* Order summary + Pay button go first on mobile — it's the part that
            matters most when everything's stacked in one column. */}
        <OrderSummary course={course} isPaying={checkout.isPending} onPay={handlePay} className={styles.summary} />

        <div className={styles.main}>
          <div className={styles.details}>
            <div className={styles.course}>
              <Image src={course.courseThumbnail} alt="" width={1056} height={594} className={styles.thumbnail} />
              <div className={styles.courseText}>
                <p className={styles.courseTitle}>{course.courseTitle}</p>
                <p className={styles.muted}>{course.educator?.name}</p>
                <p className={styles.stats}>
                  {calculateNoOfLessons(course)} lessons · {calculateCourseDuration(course)}
                </p>
              </div>
            </div>

            <PaymentMethodPicker value={method} onChange={setMethod} />
          </div>
          <CheckoutIncludes course={course} />
          <CheckoutFaq />
        </div>
      </div>
    </div>
  );
}
