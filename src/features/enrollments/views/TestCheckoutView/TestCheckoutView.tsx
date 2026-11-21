'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { notFound, useRouter } from 'next/navigation';
import { RequireRole } from '@/features/auth';
import { usePaymentErrors } from '@/features/enrollments/hooks/usePaymentErrors';
import { useCheckout } from '@/features/enrollments/queries/enrollments';
import { CouponField, UpdatesOptIn, useCouponFromLink } from '@/features/marketing';
import { seriesPrice, useLiveSeries, useMockTestAccess, useTestSeries, type LiveSeries, type TestSeries } from '@/features/tests';
import type { ProductKind } from '@/features/marketing';
import type { ReactNode } from 'react';
import { track } from '@/shared/lib/analytics';
import QueryState from '@/shared/ui/QueryState';
import Spinner from '@/shared/ui/Spinner';
import { useToast } from '@/shared/ui/Toast';
import PaymentSuccess from '@/features/enrollments/components/PaymentSuccess';
import CheckoutFaq from '@/features/enrollments/components/CheckoutFaq';
import OrderSummary from '@/features/enrollments/components/OrderSummary';
import PaymentMethodPicker from '@/features/enrollments/components/PaymentMethodPicker';
import type { PaymentMethod } from '@/features/enrollments/types';
import styles from './TestCheckoutView.module.css';

// Checkout for a test series or a live test series. The server prices it and refuses one the
// student already has; what it opens follows from the paid payment itself (no enrollment).
export default function TestCheckoutView({ seriesId, coupon, live = false }: { seriesId: string; coupon?: string; live?: boolean }) {
  return <RequireRole role="student">{live ? <LiveCheckout id={seriesId} coupon={coupon} /> : <SeriesCheckout id={seriesId} coupon={coupon} />}</RequireRole>;
}

function SeriesCheckout({ id, coupon }: { id: string; coupon?: string }) {
  const query = useTestSeries(id);
  const access = useMockTestAccess();
  // Wait for what the student owns, so an owner is sent on without the pay form flashing first.
  if (access.isPending) return <Spinner size="lg" />;
  return (
    <QueryState queries={[query]} spinnerSize="lg">
      {(series) => (series ? <Checkout kind="testSeries" series={series} page={`/mock-tests/series/${series.slug}`} owned={access.ownsSeries(series._id)} initialCoupon={coupon} details={<SeriesDetails series={series} />} /> : notFound())}
    </QueryState>
  );
}

function LiveCheckout({ id, coupon }: { id: string; coupon?: string }) {
  const query = useLiveSeries(id);
  const access = useMockTestAccess();
  // Wait for what the student owns, so an owner is sent on without the pay form flashing first.
  if (access.isPending) return <Spinner size="lg" />;
  return (
    <QueryState queries={[query]} spinnerSize="lg">
      {(series) =>
        series ? (
          <Checkout
            kind="liveSeries"
            series={series}
            page={`/mock-tests/live-series/${series.slug}`}
            owned={series.price === 0 || access.ownsLiveSeries(series._id)}
            initialCoupon={coupon}
            details={<LiveDetails series={series} />}
          />
        ) : (
          notFound()
        )
      }
    </QueryState>
  );
}

function SeriesDetails({ series }: { series: TestSeries }) {
  return (
    <>
      <p className={styles.muted}>{`${series.tests.length} mock tests in ${series.content.length} section${series.content.length === 1 ? '' : 's'}`}</p>
    </>
  );
}

const dateOf = (iso: string) => new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function LiveDetails({ series }: { series: LiveSeries }) {
  return <p className={styles.muted}>{`${series.lives.length} live test${series.lives.length === 1 ? '' : 's'}${series.lives.length ? `, from ${dateOf(series.lives[0].startsAt)}` : ''}`}</p>;
}

type Product = Pick<TestSeries, '_id' | 'title' | 'slug' | 'price' | 'discount' | 'thumbnail'>;

function Checkout({
  kind,
  series,
  page,
  owned,
  initialCoupon,
  details,
}: {
  kind: Extract<ProductKind, 'testSeries' | 'liveSeries'>;
  series: Product & ({ content: TestSeries['content'] } | { lives: LiveSeries['lives'] });
  page: string;
  owned: boolean;
  initialCoupon?: string;
  details: ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const checkout = useCheckout();
  const paymentErrors = usePaymentErrors();
  const [method, setMethod] = useState<PaymentMethod>('card');
  const [paid, setPaid] = useState(false);
  const price = seriesPrice(series);
  const couponState = useCouponFromLink(series._id, { enabled: !owned, linkCode: initialCoupon, kind });
  const { coupon } = couponState;

  useEffect(() => {
    if (owned && !paid) router.replace(page);
  }, [owned, paid, page, router]);

  // For ads: checkout opened (does nothing without cookie consent).
  useEffect(() => {
    if (!owned) track({ name: 'begin_checkout', item: { id: series._id, name: series.title, price } });
  }, [series._id]); // eslint-disable-line react-hooks/exhaustive-deps -- once per series

  if (paid) {
    return kind === 'liveSeries' ? (
      <PaymentSuccess title={series.title} detail="You can join every live test in the series." start={{ href: page, label: 'See the schedule' }} />
    ) : (
      <PaymentSuccess title={series.title} detail="Every test in the series is yours." start={{ href: page, label: 'Start practicing' }} />
    );
  }
  if (owned) return null;

  const handlePay = () =>
    checkout.mutate(
      { item: kind === 'liveSeries' ? { liveSeriesId: series._id } : { testSeriesId: series._id }, method, couponCode: coupon?.code },
      {
        onSuccess: ({ paymentId }) => {
          track({ name: 'purchase', transactionId: paymentId, coupon: coupon?.code, item: { id: series._id, name: series.title, price: coupon ? coupon.amount : price } });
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
          price={series.price}
          discount={series.discount ? { label: `Discount (${series.discount}%)`, amount: series.price - price } : null}
          back={{ href: page, label: kind === 'liveSeries' ? 'Back to the live series' : 'Back to the series' }}
          isPaying={checkout.isPending}
          onPay={handlePay}
          coupon={coupon}
          couponField={
            <CouponField applied={coupon} error={couponState.error} isChecking={couponState.isChecking} onApply={couponState.apply} onRemove={couponState.remove} />
          }
          methodField={<PaymentMethodPicker value={method} onChange={setMethod} />}
          className={styles.summary}
        />

        <div className={styles.main}>
          <div className={styles.details}>
            <div className={styles.product}>
              {series.thumbnail && <Image src={series.thumbnail} alt="" width={1280} height={720} sizes="96px" className={styles.thumbnail} />}
              <div>
                <p className={styles.productTitle}>{series.title}</p>
                {details}
              </div>
            </div>
            {'content' in series ? (
              <ul className={styles.sections}>
                {series.content.map((section) => (
                  <li key={section.sectionId}>
                    <span>{section.title}</span>
                    <span className={styles.muted}>{`${section.subsections.reduce((n, s) => n + s.items.length, 0)} tests`}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className={styles.sections}>
                {series.lives.map((live) => (
                  <li key={live._id}>
                    <span>{live.title}</span>
                    <span className={styles.muted}>{dateOf(live.startsAt)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className={styles.muted}>{'content' in series ? 'Tests added to the series later are included too.' : 'Live tests added to the series later are included too, and each paper can be retaken as practice once its live test ends.'}</p>
            <UpdatesOptIn className={styles.optIn} />
          </div>
          <CheckoutFaq product={{ kind }} />
        </div>
      </div>
    </div>
  );
}
