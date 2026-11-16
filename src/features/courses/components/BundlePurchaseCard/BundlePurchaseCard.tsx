import type { ReactNode, Ref } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { CouponPreview } from '@/features/marketing';
import { ownsWholeBundle } from '@/features/courses/lib/bundles';
import { validityLabel } from '@/features/courses/lib/validity';
import type { Bundle } from '@/features/courses/types';
import cx from '@/shared/lib/cx';
import { formatDurationShort, formatPrice } from '@/shared/lib/format';
import { IconCheck, IconLock } from '@/shared/ui/icons';
import styles from './BundlePurchaseCard.module.css';

/** At most this many covers are fanned out; more show as "+N". */
const COVERS = 3;

interface BundlePurchaseCardProps {
  bundle: Bundle;
  onEnroll: () => void;
  /** The main button, watched by the phone's buy bar. */
  ctaRef?: Ref<HTMLElement | null>;
  /** A checked coupon's price (the server prices it again at checkout). */
  coupon?: CouponPreview | null;
  couponField?: ReactNode;
}

// The buying side of a bundle's page, built like a course's PurchaseCard:
// its courses' covers fanned out, the price against buying them one by one,
// one button, and what the bundle honestly includes, computed from its courses.
export default function BundlePurchaseCard({ bundle, onEnroll, ctaRef, coupon, couponField }: BundlePurchaseCardProps) {
  const ownsAll = ownsWholeBundle(bundle);
  const owned = bundle.ownedCourseIds.length;
  const toBuy = bundle.courses.length - owned;
  const price = coupon ? coupon.amount : bundle.myPrice;
  // Against the courses bought one by one (or, owning some, against the bundle's usual price).
  const compareAt = owned ? bundle.price : bundle.separatePrice;
  const percentOff = compareAt > price ? Math.round((1 - price / compareAt) * 100) : 0;

  const lessons = bundle.courses.flatMap((c) => c.courseContent.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent)));
  const minutes = lessons.reduce((total, lesson) => total + lesson.lessonDuration, 0);
  const documents = lessons.reduce((total, lesson) => total + (lesson.attachments?.length ?? 0), 0);
  // Stated only when every course has the same limit; mixed or no limits say nothing.
  const validities = new Set(bundle.courses.map((c) => c.validityMonths));
  const validity = validities.size === 1 ? [...validities][0] : null;
  const includes = [
    `${bundle.courses.length} complete courses`,
    lessons.length > 0 && `${formatDurationShort(minutes)} of on-demand video`,
    lessons.length > 0 && `${lessons.length} lessons`,
    documents > 0 && `${documents} PDF${documents === 1 ? '' : 's'} of notes and slides`,
    validity && `${validityLabel(validity)} of access to every course`,
    'Watch on phone, tablet or laptop',
  ].filter(Boolean) as string[];

  const covers = bundle.courses.slice(0, COVERS);
  const more = bundle.courses.length - covers.length;

  return (
    <div className={styles.card}>
      <div className={cx(styles.media, styles[`fan${covers.length}`])} aria-hidden="true">
        {covers.map((course, i) => (
          // The first cover is the page's largest image: load it right away.
          <Image
            key={course._id}
            className={styles.cover}
            src={course.courseThumbnail}
            alt=""
            width={1056}
            height={594}
            sizes="(min-width: 1280px) 240px, 60vw"
            loading={i === 0 ? 'eager' : 'lazy'}
            fetchPriority={i === 0 ? 'high' : 'auto'}
          />
        ))}
        {more > 0 && <span className={styles.more}>{`+${more} more`}</span>}
      </div>

      <div className={styles.body}>
        {ownsAll ? (
          <p className={styles.owned}>
            <IconCheck className={styles.ownedIcon} />
            You have every course in this bundle.
          </p>
        ) : (
          <>
            <div className={styles.pricing}>
              <p className={styles.price}>{formatPrice(price)}</p>
              {percentOff > 0 && (
                <>
                  <p className={styles.originalPrice}>
                    <span className="sr-only">{owned ? 'Usual bundle price ' : 'Bought separately '}</span>
                    {formatPrice(compareAt)}
                  </p>
                  <p className={styles.discount}>{percentOff}% off</p>
                </>
              )}
            </div>
            <p className={styles.saving}>
              {owned
                ? `You already have ${owned} of these courses, so their share of the price is taken off.`
                : bundle.separatePrice > bundle.price
                  ? `${formatPrice(bundle.separatePrice - bundle.price)} less than buying the ${bundle.courses.length} courses one by one`
                  : `${bundle.courses.length} courses in one payment`}
            </p>
            {couponField && <div className={styles.coupon}>{couponField}</div>}
          </>
        )}

        {ownsAll ? (
          <Link href="/my-enrollments" className={styles.cta} ref={ctaRef as Ref<HTMLAnchorElement>}>
            Go to my courses
          </Link>
        ) : (
          <>
            <button type="button" onClick={onEnroll} className={styles.cta} ref={ctaRef as Ref<HTMLButtonElement>}>
              {owned ? `Enroll in the other ${toBuy} course${toBuy === 1 ? '' : 's'}` : `Enroll in all ${bundle.courses.length} courses`}
            </button>
            <p className={styles.note}>
              <IconLock className={styles.noteIcon} />
              Secure payment via Razorpay · <Link href="/refund-policy">Refund policy</Link>
            </p>
          </>
        )}

        <div className={styles.includes}>
          <h2 className={styles.includesTitle}>This bundle includes</h2>
          <ul className={styles.includesList}>
            {includes.map((item) => (
              <li key={item}>
                <IconCheck className={styles.check} />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
