'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { notFound, useRouter } from 'next/navigation';
import { useAuth, useSignInModal } from '@/features/auth';
import { CouponField, useCouponFromLink } from '@/features/marketing';
import BundlePurchaseCard from '@/features/courses/components/BundlePurchaseCard';
import BuyBar from '@/features/courses/components/BuyBar';
import { bundleSaving, ownsWholeBundle } from '@/features/courses/lib/bundles';
import { calculateRating, discountedPrice } from '@/features/courses/lib/courseStats';
import { teaserOf } from '@/features/courses/lib/courseText';
import { useBundle } from '@/features/courses/queries/bundles';
import type { Bundle, Course } from '@/features/courses/types';
import { track } from '@/shared/lib/analytics';
import { formatDurationShort, formatPrice } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import QueryState from '@/shared/ui/QueryState';
import StarRating from '@/shared/ui/StarRating';
import { IconClock, IconCourses, IconVideo } from '@/shared/ui/icons';
import { useToast } from '@/shared/ui/Toast';
import styles from './BundleDetailsView.module.css';

const plural = (count: number, word: string) => `${count.toLocaleString('en-IN')} ${word}${count === 1 ? '' : 's'}`;
const lessonsOf = (course: Course) => course.courseContent.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent));
const minutesOf = (course: Course) => lessonsOf(course).reduce((total, lesson) => total + lesson.lessonDuration, 0);
/** The header shows this much of the description; "About this bundle" only appears when there's more. */
const SUBTITLE_CHARS = 220;

// A bundle's public page, laid out like a course's: the header and the
// purchase card first, then each course in it, the price against buying
// them one by one, and the full description. Wide screens pin the card on
// the right; phones get the same buy bar once the card's button scrolls away.
export default function BundleDetailsView({ slug }: { slug: string }) {
  const bundleQuery = useBundle(slug);
  return (
    <QueryState queries={[bundleQuery]} spinnerSize="lg">
      {(bundle) => (bundle ? <BundleDetails bundle={bundle} /> : notFound())}
    </QueryState>
  );
}

function BundleHeader({ bundle }: { bundle: Bundle }) {
  const ratings = bundle.courses.flatMap((c) => c.courseRatings);
  const rating = calculateRating({ courseRatings: ratings });
  const minutes = bundle.courses.reduce((total, c) => total + minutesOf(c), 0);
  const lessons = bundle.courses.reduce((total, c) => total + lessonsOf(c).length, 0);
  const educators = [...new Map(bundle.courses.flatMap((c) => (c.educator ? [[c.educator._id, c.educator] as const] : []))).values()];
  const saving = bundleSaving(bundle);

  return (
    <header className={styles.header}>
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <Link href="/course-list">Courses</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page" className={styles.crumbCurrent}>
          {bundle.title}
        </span>
      </nav>

      <div className={styles.badges}>
        <Badge tone="info">{`Bundle · ${bundle.courses.length} courses`}</Badge>
        {saving > 0 && !ownsWholeBundle(bundle) && <Badge tone="success">{`Save ${saving}%`}</Badge>}
        {ownsWholeBundle(bundle) && <Badge tone="success">You have every course</Badge>}
      </div>

      <h1 className={styles.title}>{bundle.title}</h1>
      <p className={styles.subtitle}>{teaserOf(bundle.description || bundle.courses.map((c) => c.courseTitle).join(', '), SUBTITLE_CHARS)}</p>

      <div className={styles.meta}>
        {ratings.length > 0 && (
          <span className={styles.rating}>
            <strong>{rating.toFixed(1)}</strong>
            <StarRating rating={rating} size="sm" />
            <span>({`${plural(ratings.length, 'rating')} across these courses`})</span>
          </span>
        )}
        {educators.length > 0 && (
          <span className={styles.byline}>
            <span className={styles.avatars}>
              {educators.slice(0, 3).map((e) => (
                <Image key={e._id} src={e.imageUrl} alt="" width={28} height={28} className={styles.avatar} />
              ))}
            </span>
            <span>By {educators.map((e) => e.name).join(', ')}</span>
          </span>
        )}
      </div>

      <p className={styles.facts}>
        <span>
          <IconCourses className={styles.factIcon} />
          {plural(bundle.courses.length, 'course')}
        </span>
        {minutes > 0 && (
          <span>
            <IconClock className={styles.factIcon} />
            {formatDurationShort(minutes)} of video
          </span>
        )}
        {lessons > 0 && (
          <span>
            <IconVideo className={styles.factIcon} />
            {plural(lessons, 'lesson')}
          </span>
        )}
      </p>
    </header>
  );
}

function CourseRow({ course, index, owned }: { course: Course; index: number; owned: boolean }) {
  const lessons = lessonsOf(course);
  const rating = calculateRating(course);
  return (
    <li className={styles.courseRow}>
      <span className={styles.number} aria-hidden="true">
        {index + 1}
      </span>
      <Link href={`/course/${course.slug}`} className={styles.courseLink}>
        <Image src={course.courseThumbnail} alt="" width={1056} height={594} sizes="(min-width: 640px) 176px, 112px" className={styles.courseThumb} />
        <div className={styles.courseBody}>
          <h3 className={styles.courseTitle}>{course.courseTitle}</h3>
          {course.educator && <span className={styles.courseMuted}>{course.educator.name}</span>}
          <span className={styles.courseFacts}>
            {lessons.length > 0 && `${plural(lessons.length, 'lesson')} · ${formatDurationShort(minutesOf(course))}`}
            {course.courseRatings.length > 0 ? (
              <span className={styles.courseRating}>
                <strong>{rating.toFixed(1)}</strong>
                <StarRating rating={rating} size="sm" />
              </span>
            ) : (
              <Badge tone="success">New</Badge>
            )}
          </span>
        </div>
      </Link>
      <span className={styles.coursePrice}>
        {owned ? (
          <Badge tone="success">You have this</Badge>
        ) : (
          <>
            <span className="sr-only">On its own: </span>
            {formatPrice(discountedPrice(course))}
          </>
        )}
      </span>
    </li>
  );
}

// What the courses cost one by one against the bundle: plain sums, no urgency.
function PriceBreakdown({ bundle }: { bundle: Bundle }) {
  const owned = bundle.ownedCourseIds.length > 0;
  return (
    <section className={styles.section} aria-labelledby="breakdown">
      <h2 id="breakdown" className={styles.sectionTitle}>
        Price breakdown
      </h2>
      <table className={styles.breakdown}>
        <thead className="sr-only">
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Price</th>
          </tr>
        </thead>
        <tbody>
          {bundle.courses.map((c) => (
            <tr key={c._id}>
              <th scope="row">{c.courseTitle}</th>
              <td>{formatPrice(discountedPrice(c))}</td>
            </tr>
          ))}
          <tr className={styles.subtotal}>
            <th scope="row">Bought one by one</th>
            <td>{formatPrice(bundle.separatePrice)}</td>
          </tr>
          <tr className={styles.total}>
            <th scope="row">Bundle price</th>
            <td>{formatPrice(bundle.price)}</td>
          </tr>
          {bundle.separatePrice > bundle.price && (
            <tr className={styles.saved}>
              <th scope="row">You save</th>
              <td>{`${formatPrice(bundle.separatePrice - bundle.price)} (${bundleSaving(bundle)}%)`}</td>
            </tr>
          )}
          {owned && !ownsWholeBundle(bundle) && (
            <tr className={styles.total}>
              <th scope="row">Your price, without the courses you have</th>
              <td>{formatPrice(bundle.myPrice)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}

function BundleDetails({ bundle }: { bundle: Bundle }) {
  const toast = useToast();
  const router = useRouter();
  const { isSignedIn, role } = useAuth();
  const { open: openSignIn } = useSignInModal();
  const ctaRef = useRef<HTMLElement | null>(null);
  const [showBuyBar, setShowBuyBar] = useState(false);
  const ownsAll = ownsWholeBundle(bundle);
  // A code from the link (?coupon=, or a friend's referral link) is checked on arrival; a typed one on Apply.
  const couponState = useCouponFromLink(bundle._id, { enabled: !ownsAll, kind: 'bundle' });
  const { coupon } = couponState;

  // For ads: a bundle page seen (does nothing without cookie consent).
  useEffect(() => {
    track({ name: 'view_item', item: { id: bundle._id, name: bundle.title, price: bundle.price } });
  }, [bundle._id, bundle.title, bundle.price]);

  // The buy bar appears once the card's button is above the screen (scrolled past).
  useEffect(() => {
    const cta = ctaRef.current;
    if (!cta) return;
    const observer = new IntersectionObserver(([entry]) => setShowBuyBar(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    observer.observe(cta);
    return () => observer.disconnect();
  }, [ownsAll]);

  const enroll = () => {
    // The applied coupon goes on to checkout, which prices it again for this student.
    const checkout = `/checkout/bundle/${bundle._id}${coupon ? `?coupon=${encodeURIComponent(coupon.code)}` : ''}`;
    if (!isSignedIn) return openSignIn({ reason: 'enroll in this bundle', next: checkout });
    if (role !== 'student') return toast.info('Switch to a student account to enroll');
    router.push(checkout);
  };

  return (
    <div className={styles.page}>
      <div className={styles.backdrop} />

      <div className={styles.layout}>
        <BundleHeader bundle={bundle} />

        <aside className={styles.aside} aria-label="Enroll">
          <BundlePurchaseCard
            bundle={bundle}
            onEnroll={enroll}
            ctaRef={ctaRef}
            coupon={coupon}
            couponField={
              <CouponField applied={coupon} error={couponState.error} isChecking={couponState.isChecking} onApply={couponState.apply} onRemove={couponState.remove} />
            }
          />
        </aside>

        <div className={styles.main}>
          <section className={styles.section} aria-labelledby="included">
            <h2 id="included" className={styles.sectionTitle}>
              Courses in this bundle
            </h2>
            <ol className={styles.courseList}>
              {bundle.courses.map((course, i) => (
                <CourseRow key={course._id} course={course} index={i} owned={bundle.ownedCourseIds.includes(course._id)} />
              ))}
            </ol>
          </section>

          <PriceBreakdown bundle={bundle} />

          {bundle.description.length > SUBTITLE_CHARS && (
            <section className={styles.section} aria-labelledby="about">
              <h2 id="about" className={styles.sectionTitle}>
                About this bundle
              </h2>
              <p className={styles.about}>{bundle.description}</p>
            </section>
          )}
        </div>
      </div>

      <BuyBar
        price={ownsAll ? undefined : (coupon?.amount ?? bundle.myPrice)}
        originalPrice={bundle.ownedCourseIds.length ? bundle.price : bundle.separatePrice}
        visible={showBuyBar}
        action={ownsAll ? { label: 'Go to My learning', href: '/my-enrollments' } : { label: 'Enroll now', onClick: enroll }}
      />
    </div>
  );
}
