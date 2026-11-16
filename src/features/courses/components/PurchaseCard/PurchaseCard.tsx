import type { ReactNode, Ref } from 'react';
import type { CouponPreview } from '@/features/marketing';
import Image from 'next/image';
import Link from 'next/link';
import { discountedPrice } from '@/features/courses/lib/courseStats';
import { validityLabel } from '@/features/courses/lib/validity';
import { formatDate, formatDurationShort, formatPrice } from '@/shared/lib/format';
import LessonEmbed from '@/shared/ui/LessonEmbed';
import { IconCheck, IconLock, IconPlay } from '@/shared/ui/icons';
import type { Course } from '@/features/courses/types';
import styles from './PurchaseCard.module.css';

interface PurchaseCardProps {
  course: Course;
  /** Free-preview lesson playing in place of the thumbnail. */
  previewUrl: string | null;
  isEnrolled: boolean;
  /** The student's end of access to this course, when it has one. */
  accessUntil?: string | null;
  /** When the student's earlier access ran out (buying again renews it). */
  accessEnded?: string | null;
  onEnroll: () => void;
  /** Plays the course's first free preview; absent when it has none. */
  onPreview?: () => void;
  /** The course page scrolls here when a preview starts. */
  ref?: Ref<HTMLDivElement>;
  /** The main button, watched by the phone's buy bar. */
  ctaRef?: Ref<HTMLElement | null>;
  /** A checked coupon's price (the server prices it again at checkout). */
  coupon?: CouponPreview | null;
  /** The coupon field, under the price. */
  couponField?: ReactNode;
}

// The buying side of a course's page: the thumbnail (or the free preview
// playing), the price, one button that fits the student's situation, and
// what the course honestly includes, all computed from the course itself.
export default function PurchaseCard({ course, previewUrl, isEnrolled, accessUntil, accessEnded, onEnroll, onPreview, ref, ctaRef, coupon, couponField }: PurchaseCardProps) {
  const price = coupon ? coupon.amount : discountedPrice(course);
  const percentOff = Math.round((1 - price / course.coursePrice) * 100);
  const lessons = course.courseContent.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent));
  const minutes = lessons.reduce((total, lesson) => total + lesson.lessonDuration, 0);
  const previews = lessons.filter((lesson) => lesson.isPreviewFree).length;
  const documents = lessons.reduce((total, lesson) => total + (lesson.attachments?.length ?? 0), 0);

  const includes = [
    lessons.length > 0 && `${formatDurationShort(minutes)} of on-demand video`,
    lessons.length > 0 && `${lessons.length} lesson${lessons.length === 1 ? '' : 's'} in ${course.courseContent.length} section${course.courseContent.length === 1 ? '' : 's'}`,
    previews > 0 && !course.isComingSoon && `${previews} free preview${previews === 1 ? '' : 's'} to try first`,
    documents > 0 && `${documents} PDF${documents === 1 ? '' : 's'} of notes and slides to read in the course`,
    ...(course.includedSeries ?? []).map((s) => `The ${s.title} (${s.testCount} mock test${s.testCount === 1 ? '' : 's'})`),
    // Only a real limit is stated; with none set the card says nothing about it.
    course.validityMonths && `${validityLabel(course.validityMonths)} of access from the day you enroll`,
    'Watch on phone, tablet or laptop',
    'Picks up where you left off',
  ].filter(Boolean) as string[];

  return (
    <div ref={ref} className={styles.card}>
      <div className={styles.media}>
        {previewUrl ? (
          <LessonEmbed lessonUrl={previewUrl} autoplay className={styles.player} />
        ) : (
          <>
            {/* Above the fold and the page's largest image: load it right away. */}
            <Image
              className={styles.thumbnail}
              src={course.courseThumbnail}
              alt=""
              width={1056}
              height={594}
              sizes="(min-width: 1024px) 400px, 100vw"
              loading="eager"
              fetchPriority="high"
            />
            {onPreview && (
              <button type="button" className={styles.previewButton} onClick={onPreview}>
                <span className={styles.previewIcon} aria-hidden="true">
                  <IconPlay />
                </span>
                Preview this course
              </button>
            )}
          </>
        )}
      </div>

      <div className={styles.body}>
        {isEnrolled ? (
          <p className={styles.owned}>
            <IconCheck className={styles.ownedIcon} />
            {accessUntil ? `You own this course. Access until ${formatDate(accessUntil)}.` : 'You own this course.'}
          </p>
        ) : (
          <div className={styles.pricing}>
            <p className={styles.price}>{formatPrice(price)}</p>
            {percentOff > 0 && (
              <>
                <p className={styles.originalPrice}>
                  <span className="sr-only">Original price </span>
                  {formatPrice(course.coursePrice)}
                </p>
                <p className={styles.discount}>{percentOff}% off</p>
              </>
            )}
          </div>
        )}
        {!isEnrolled && accessEnded && <p className={styles.ended}>Your access ended on {formatDate(accessEnded)}. Enroll again to keep learning.</p>}
        {!isEnrolled && !course.isComingSoon && couponField && <div className={styles.coupon}>{couponField}</div>}

        {course.isComingSoon ? (
          <>
            <button type="button" className={styles.cta} disabled ref={ctaRef as Ref<HTMLButtonElement>}>
              Coming soon
            </button>
            <p className={styles.note}>Enrollment opens when the course launches.</p>
          </>
        ) : isEnrolled ? (
          <Link href={`/player/${course._id}`} className={styles.cta} ref={ctaRef as Ref<HTMLAnchorElement>}>
            <IconPlay className={styles.ctaIcon} />
            Go to course
          </Link>
        ) : (
          <>
            <button type="button" onClick={onEnroll} className={styles.cta} ref={ctaRef as Ref<HTMLButtonElement>}>
              Enroll now
            </button>
            <p className={styles.note}>
              <IconLock className={styles.noteIcon} />
              Secure payment via Razorpay · <Link href="/refund-policy">Refund policy</Link>
            </p>
          </>
        )}

        <div className={styles.includes}>
          <h2 className={styles.includesTitle}>This course includes</h2>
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
