'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { notFound, useRouter } from 'next/navigation';
import { RequireRole } from '@/features/auth';
import { useCheckout } from '@/features/enrollments/queries/enrollments';
import { CouponField, UpdatesOptIn, useCouponFromLink } from '@/features/marketing';
import { seriesPrice, useMockTestAccess, useTestSeries, type TestSeries } from '@/features/tests';
import { track } from '@/shared/lib/analytics';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import OrderSummary from '@/features/enrollments/components/OrderSummary';
import PaymentMethodPicker from '@/features/enrollments/components/PaymentMethodPicker';
import type { PaymentMethod } from '@/features/enrollments/types';
import styles from './TestCheckoutView.module.css';

// Checkout for a test series. The server prices it and refuses a series the student already
// has; its tests open to them from the paid payment itself (no enrollment).
export default function TestCheckoutView({ seriesId, coupon }: { seriesId: string; coupon?: string }) {
  const query = useTestSeries(seriesId);
  return (
    <RequireRole role="student">
      <QueryState queries={[query]} spinnerSize="lg">
        {(series) => (series ? <Checkout series={series} initialCoupon={coupon} /> : notFound())}
      </QueryState>
    </RequireRole>
  );
}

function Checkout({ series, initialCoupon }: { series: TestSeries; initialCoupon?: string }) {
  const router = useRouter();
  const toast = useToast();
  const checkout = useCheckout();
  const access = useMockTestAccess();
  const [method, setMethod] = useState<PaymentMethod>('card');
  const page = `/mock-tests/series/${series.slug}`;
  const price = seriesPrice(series);
  const owned = access.isSuccess && access.ownsSeries(series._id);
  const couponState = useCouponFromLink(series._id, { enabled: !owned, linkCode: initialCoupon, kind: 'testSeries' });
  const { coupon } = couponState;

  useEffect(() => {
    if (owned) router.replace(page);
  }, [owned, page, router]);

  // For ads: checkout opened (does nothing without cookie consent).
  useEffect(() => {
    track({ name: 'begin_checkout', item: { id: series._id, name: series.title, price } });
  }, [series._id]); // eslint-disable-line react-hooks/exhaustive-deps -- once per series

  if (owned) return null;

  const handlePay = () =>
    checkout.mutate(
      { item: { testSeriesId: series._id }, method, couponCode: coupon?.code },
      {
        onSuccess: ({ paymentId }) => {
          track({ name: 'purchase', transactionId: paymentId, coupon: coupon?.code, item: { id: series._id, name: series.title, price: coupon ? coupon.amount : price } });
          toast.success('Payment successful. Every test in the series is yours.');
          router.replace(page);
        },
        onError: (error) => {
          toast.error(error.message);
          if (coupon && error.message.includes(coupon.code)) couponState.reject(error.message);
        },
      }
    );

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Checkout</h1>
      <div className={styles.layout}>
        <OrderSummary
          price={series.price}
          discount={series.discount ? { label: `Discount (${series.discount}%)`, amount: series.price - price } : null}
          back={{ href: page, label: 'Back to the series' }}
          isPaying={checkout.isPending}
          onPay={handlePay}
          coupon={coupon}
          couponField={
            <CouponField applied={coupon} error={couponState.error} isChecking={couponState.isChecking} onApply={couponState.apply} onRemove={couponState.remove} />
          }
          className={styles.summary}
        />

        <div className={styles.main}>
          <div className={styles.details}>
            <div className={styles.product}>
              {series.thumbnail && <Image src={series.thumbnail} alt="" width={1280} height={720} sizes="96px" className={styles.thumbnail} />}
              <div>
                <p className={styles.productTitle}>{series.title}</p>
                <p className={styles.muted}>{`${series.tests.length} mock tests in ${series.content.length} section${series.content.length === 1 ? '' : 's'}`}</p>
              </div>
            </div>
            <ul className={styles.sections}>
              {series.content.map((section) => (
                <li key={section.sectionId}>
                  <span>{section.title}</span>
                  <span className={styles.muted}>{`${section.subsections.reduce((n, s) => n + s.items.length, 0)} tests`}</span>
                </li>
              ))}
            </ul>
            <p className={styles.muted}>Tests added to the series later are included too.</p>
            <PaymentMethodPicker value={method} onChange={setMethod} />
            <UpdatesOptIn className={styles.optIn} />
          </div>
        </div>
      </div>
    </div>
  );
}
