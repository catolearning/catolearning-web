'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter, notFound } from 'next/navigation';
import { calculateCourseDuration, calculateNoOfLessons, discountedPrice, useCourse, type Course } from '@/features/courses';
import { track } from '@/shared/lib/analytics';
import { RequireRole } from '@/features/auth';
import { usePaymentErrors } from '@/features/enrollments/hooks/usePaymentErrors';
import { useCheckout, useMyEnrollments } from '@/features/enrollments/queries/enrollments';
import { useToast } from '@/shared/ui/Toast';
import QueryState from '@/shared/ui/QueryState';
import PaymentSuccess from '@/features/enrollments/components/PaymentSuccess';
import OrderSummary from '@/features/enrollments/components/OrderSummary';
import PaymentMethodPicker from '@/features/enrollments/components/PaymentMethodPicker';
import CheckoutIncludes from '@/features/enrollments/components/CheckoutIncludes';
import CheckoutFaq from '@/features/enrollments/components/CheckoutFaq';
import { CouponField, UpdatesOptIn, useCouponFromLink } from '@/features/marketing';
import type { PaymentMethod } from '@/features/enrollments/types';
import styles from './CheckoutView.module.css';

// `coupon` comes from a shared link (/course/<slug>?coupon=CODE → /checkout/<id>?coupon=CODE).
export default function CheckoutView({ courseId, coupon }: { courseId: string; coupon?: string }) {
  return (
    <RequireRole role="student">
      <CheckoutLoader courseId={courseId} coupon={coupon} />
    </RequireRole>
  );
}

function CheckoutLoader({ courseId, coupon }: { courseId: string; coupon?: string }) {
  const courseQuery = useCourse(courseId);
  const enrollmentsQuery = useMyEnrollments();

  return (
    <QueryState queries={[courseQuery, enrollmentsQuery]} spinnerSize="lg">
      {(course) => (course && !course.isComingSoon ? <CheckoutContent course={course} alreadyEnrolled={enrollmentsQuery.isEnrolledIn(course._id)} initialCoupon={coupon} /> : notFound())}
    </QueryState>
  );
}

function CheckoutContent({ course, alreadyEnrolled, initialCoupon }: { course: Course; alreadyEnrolled: boolean; initialCoupon?: string }) {
  const router = useRouter();
  const toast = useToast();
  const checkout = useCheckout();
  const paymentErrors = usePaymentErrors();
  const [method, setMethod] = useState<PaymentMethod>('card');
  const [paid, setPaid] = useState(false);
  const couponState = useCouponFromLink(course._id, { enabled: !alreadyEnrolled, linkCode: initialCoupon });
  const { coupon } = couponState;

  // Covers a visitor landing here directly (e.g. a stale link) for a
  // course they already own.
  useEffect(() => {
    if (alreadyEnrolled && !paid) router.replace('/my-enrollments');
  }, [alreadyEnrolled, paid, router]);

  // For ads: checkout opened, once per course (does nothing without cookie consent).
  useEffect(() => {
    if (!alreadyEnrolled) track({ name: 'begin_checkout', item: { id: course._id, name: course.courseTitle, price: discountedPrice(course) } });
  }, [alreadyEnrolled, course._id]); // eslint-disable-line react-hooks/exhaustive-deps -- once per course

  if (paid) return <PaymentSuccess title={course.courseTitle} detail="You're enrolled. Every lesson is ready to watch." start={{ href: `/player/${course._id}`, label: 'Start learning' }} />;
  if (alreadyEnrolled) return null;

  // The price is computed server-side at checkout; the summary only shows it.
  const handlePay = () =>
    checkout.mutate(
      { item: { courseId: course._id }, method, couponCode: coupon?.code },
      {
        onSuccess: ({ paymentId }) => {
          const price = coupon ? coupon.amount : discountedPrice(course);
          track({ name: 'purchase', transactionId: paymentId, coupon: coupon?.code, item: { id: course._id, name: course.courseTitle, price } });
          setPaid(true);
        },
        onError: (error) => {
          if (paymentErrors.handle(error)) return;
          toast.error(error.message);
          // The code may have run out meanwhile; the summary goes back to the full price.
          if (coupon && error.message.includes(coupon.code)) couponState.reject(error.message);
        },
      }
    );

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Checkout</h1>
      {paymentErrors.panel}
      <div className={styles.layout}>
        {/* Order summary + Pay button go first on mobile — it's the part that
            matters most when everything's stacked in one column. */}
        <OrderSummary
          price={course.coursePrice}
          discount={{ label: `Discount (${course.discount}%)`, amount: (course.discount * course.coursePrice) / 100 }}
          back={{ href: `/course/${course.slug}`, label: 'Back to course' }}
          isPaying={checkout.isPending}
          onPay={handlePay}
          coupon={coupon}
          couponField={
            <CouponField
              applied={coupon}
              error={couponState.error}
              isChecking={couponState.isChecking}
              onApply={couponState.apply}
              onRemove={couponState.remove}
            />
          }
          methodField={<PaymentMethodPicker value={method} onChange={setMethod} />}
          className={styles.summary}
        />

        <div className={styles.main}>
          <div className={styles.details}>
            <div className={styles.course}>
              <Image src={course.courseThumbnail} alt="" width={1056} height={594} className={styles.thumbnail} />
              <div className={styles.courseText}>
                <p className={styles.courseTitle}>{course.courseTitle}</p>
                <p className={styles.muted}>{course.educator?.name}</p>
                <p className={styles.stats}>
                  {`${calculateNoOfLessons(course)} lesson${calculateNoOfLessons(course) === 1 ? '' : 's'} · ${calculateCourseDuration(course)}`}
                </p>
              </div>
            </div>

            <UpdatesOptIn className={styles.optIn} />
          </div>
          <CheckoutIncludes course={course} />
          <CheckoutFaq product={{ kind: 'course', validityMonths: course.validityMonths }} />
        </div>
      </div>
    </div>
  );
}
