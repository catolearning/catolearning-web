'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { notFound, useRouter } from 'next/navigation';
import { RequireRole } from '@/features/auth';
import { usePaymentErrors } from '@/features/enrollments/hooks/usePaymentErrors';
import { useCheckout } from '@/features/enrollments/queries/enrollments';
import { CouponField, UpdatesOptIn, useCouponFromLink } from '@/features/marketing';
import { materialPath, materialPrice, useMyStudyMaterials, useStudyMaterial, type StudyMaterial } from '@/features/materials';
import { track } from '@/shared/lib/analytics';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import PaymentSuccess from '@/features/enrollments/components/PaymentSuccess';
import CheckoutFaq from '@/features/enrollments/components/CheckoutFaq';
import OrderSummary from '@/features/enrollments/components/OrderSummary';
import PaymentMethodPicker from '@/features/enrollments/components/PaymentMethodPicker';
import type { PaymentMethod } from '@/features/enrollments/types';
// The same layout as a test series' checkout.
import styles from '@/features/enrollments/views/TestCheckoutView/TestCheckoutView.module.css';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Checkout for a study material. The server prices it and refuses one the student already has; what
// it opens follows from the paid payment itself (no enrollment).
export default function MaterialCheckoutView({ materialId, coupon }: { materialId: string; coupon?: string }) {
  const query = useStudyMaterial(materialId);
  const mine = useMyStudyMaterials();
  return (
    <RequireRole role="student">
      <QueryState queries={[query, mine]} spinnerSize="lg">
        {(material) => (material ? <Checkout material={material} owned={mine.owns(material._id)} initialCoupon={coupon} /> : notFound())}
      </QueryState>
    </RequireRole>
  );
}

function Checkout({ material, owned, initialCoupon }: { material: StudyMaterial; owned: boolean; initialCoupon?: string }) {
  const router = useRouter();
  const toast = useToast();
  const checkout = useCheckout();
  const paymentErrors = usePaymentErrors();
  const [method, setMethod] = useState<PaymentMethod>('card');
  const [paid, setPaid] = useState(false);
  const price = materialPrice(material);
  const page = materialPath(material);
  const couponState = useCouponFromLink(material._id, { enabled: !owned, linkCode: initialCoupon, kind: 'studyMaterial' });
  const { coupon } = couponState;

  useEffect(() => {
    if (owned && !paid) router.replace(page);
  }, [owned, paid, page, router]);

  // For ads: checkout opened (does nothing without cookie consent).
  useEffect(() => {
    if (!owned) track({ name: 'begin_checkout', item: { id: material._id, name: material.title, price } });
  }, [material._id]); // eslint-disable-line react-hooks/exhaustive-deps -- once per material

  if (paid) return <PaymentSuccess title={material.title} detail="Every PDF in it is yours to read." start={{ href: page, label: 'Start reading' }} />;
  if (owned) return null;

  const handlePay = () =>
    checkout.mutate(
      { item: { studyMaterialId: material._id }, method, couponCode: coupon?.code },
      {
        onSuccess: ({ paymentId }) => {
          track({ name: 'purchase', transactionId: paymentId, coupon: coupon?.code, item: { id: material._id, name: material.title, price: coupon ? coupon.amount : price } });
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
          price={material.price}
          discount={material.discount ? { label: `Discount (${material.discount}%)`, amount: material.price - price } : null}
          back={{ href: page, label: 'Back to the study material' }}
          isPaying={checkout.isPending}
          onPay={handlePay}
          coupon={coupon}
          couponField={<CouponField applied={coupon} error={couponState.error} isChecking={couponState.isChecking} onApply={couponState.apply} onRemove={couponState.remove} />}
          methodField={<PaymentMethodPicker value={method} onChange={setMethod} />}
          className={styles.summary}
        />

        <div className={styles.main}>
          <div className={styles.details}>
            <div className={styles.product}>
              {material.thumbnail && <Image src={material.thumbnail} alt="" width={1280} height={720} sizes="96px" className={styles.thumbnail} />}
              <div>
                <p className={styles.productTitle}>{material.title}</p>
                <p className={styles.muted}>{`${plural(material.documentCount, 'PDF')} in ${plural(material.content.length, 'module')}`}</p>
              </div>
            </div>
            <ul className={styles.sections}>
              {material.content.map((mod) => (
                <li key={mod.moduleId}>
                  <span>{mod.title}</span>
                  <span className={styles.muted}>{plural(mod.submodules.reduce((n, s) => n + s.items.length, 0), 'PDF')}</span>
                </li>
              ))}
            </ul>
            <p className={styles.muted}>Read on the site on any device; PDFs added later are included too. They can&apos;t be downloaded or printed.</p>
            <UpdatesOptIn className={styles.optIn} />
          </div>
          <CheckoutFaq product={{ kind: 'studyMaterial' }} />
        </div>
      </div>
    </div>
  );
}
