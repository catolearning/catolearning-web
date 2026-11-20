'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { notFound, useRouter } from 'next/navigation';
import { calculateNoOfLessons, discountedPrice, useBundle, type Bundle } from '@/features/courses';
import { RequireRole } from '@/features/auth';
import { usePaymentErrors } from '@/features/enrollments/hooks/usePaymentErrors';
import { useCheckout } from '@/features/enrollments/queries/enrollments';
import { CouponField, UpdatesOptIn, useCouponFromLink } from '@/features/marketing';
import { track } from '@/shared/lib/analytics';
import { formatPrice } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import PaymentSuccess from '@/features/enrollments/components/PaymentSuccess';
import OrderSummary from '@/features/enrollments/components/OrderSummary';
import PaymentMethodPicker from '@/features/enrollments/components/PaymentMethodPicker';
import CheckoutFaq from '@/features/enrollments/components/CheckoutFaq';
import type { PaymentMethod } from '@/features/enrollments/types';
import styles from './BundleCheckoutView.module.css';

// Checkout for a bundle: one payment enrolls the student in each of its
// courses. The server prices it (courses they already have come off), so the
// summary only shows the price.
export default function BundleCheckoutView({ bundleId, coupon }: { bundleId: string; coupon?: string }) {
  return (
    <RequireRole role="student">
      <Loader bundleId={bundleId} coupon={coupon} />
    </RequireRole>
  );
}

function Loader({ bundleId, coupon }: { bundleId: string; coupon?: string }) {
  const bundleQuery = useBundle(bundleId);
  return (
    <QueryState queries={[bundleQuery]} spinnerSize="lg">
      {(bundle) => (bundle ? <Checkout bundle={bundle} initialCoupon={coupon} /> : notFound())}
    </QueryState>
  );
}

function Checkout({ bundle, initialCoupon }: { bundle: Bundle; initialCoupon?: string }) {
  const router = useRouter();
  const toast = useToast();
  const checkout = useCheckout();
  const paymentErrors = usePaymentErrors();
  const [method, setMethod] = useState<PaymentMethod>('card');
  const [paid, setPaid] = useState(false);
  const ownsAll = bundle.ownedCourseIds.length >= bundle.courses.length;
  const couponState = useCouponFromLink(bundle._id, { enabled: !ownsAll, linkCode: initialCoupon, kind: 'bundle' });
  const { coupon } = couponState;

  // Nothing left to buy: back to their courses.
  useEffect(() => {
    if (ownsAll && !paid) router.replace('/my-enrollments');
  }, [ownsAll, paid, router]);

  // For ads: checkout opened (does nothing without cookie consent).
  useEffect(() => {
    if (!ownsAll) track({ name: 'begin_checkout', item: { id: bundle._id, name: bundle.title, price: bundle.myPrice } });
  }, [bundle._id]); // eslint-disable-line react-hooks/exhaustive-deps -- once per bundle

  if (paid) return <PaymentSuccess title={bundle.title} detail={`You're enrolled in all ${bundle.courses.length} courses. They're waiting in My learning.`} />;
  if (ownsAll) return null;

  const owned = bundle.ownedCourseIds.length;
  const handlePay = () =>
    checkout.mutate(
      { item: { bundleId: bundle._id }, method, couponCode: coupon?.code },
      {
        onSuccess: ({ paymentId }) => {
          const price = coupon ? coupon.amount : bundle.myPrice;
          track({ name: 'purchase', transactionId: paymentId, coupon: coupon?.code, item: { id: bundle._id, name: bundle.title, price } });
          setPaid(true);
        },
        onError: (error) => {
          if (paymentErrors.handle(error)) return;
          toast.error(error.message);
          if (coupon && error.message.includes(coupon.code)) couponState.reject(error.message);
        },
      }
    );

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Checkout</h1>
      {paymentErrors.panel}
      <div className={styles.layout}>
        <OrderSummary
          price={bundle.separatePrice}
          discount={{ label: owned ? 'Bundle saving and courses you have' : 'Bundle saving', amount: Math.max(0, bundle.separatePrice - bundle.myPrice) }}
          back={{ href: `/bundles/${bundle.slug}`, label: 'Back to bundle' }}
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
            <p className={styles.bundleTitle}>{bundle.title}</p>
            <ul className={styles.courses}>
              {bundle.courses.map((course) => (
                <li key={course._id} className={styles.course}>
                  <Image src={course.courseThumbnail} alt="" width={1056} height={594} sizes="96px" className={styles.thumbnail} />
                  <div className={styles.courseText}>
                    <p className={styles.courseTitle}>{course.courseTitle}</p>
                    <p className={styles.muted}>
                      {bundle.ownedCourseIds.includes(course._id) ? 'You already have this course' : `${calculateNoOfLessons(course)} lesson${calculateNoOfLessons(course) === 1 ? '' : 's'} · ${formatPrice(discountedPrice(course))} on its own`}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <UpdatesOptIn className={styles.optIn} />
          </div>
          <CheckoutFaq product={{ kind: 'bundle' }} />
        </div>
      </div>
    </div>
  );
}
