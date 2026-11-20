'use client';

import { useEffect, useRef, useState } from 'react';
import { notFound, useRouter } from 'next/navigation';
import { useToast } from '@/shared/ui/Toast';
import { useAuth, useSignInModal } from '@/features/auth';
import { LINK_REFRESH_MS, useCourse } from '@/features/courses/queries/courses';
import { useMyEnrollments } from '@/features/enrollments';
import { CouponField, useCouponFromLink } from '@/features/marketing';
import QueryState from '@/shared/ui/QueryState';
import CourseHeader from '@/features/courses/components/CourseHeader';
import CourseSyllabus from '@/features/courses/components/CourseSyllabus';
import PurchaseCard from '@/features/courses/components/PurchaseCard';
import CourseEducator from '@/features/courses/components/CourseEducator';
import BuyBar from '@/features/courses/components/BuyBar';
import BundleOffers from '@/features/courses/components/BundleOffers';
import { plainText } from '@/features/courses/lib/courseText';
import cx from '@/shared/lib/cx';
import { track } from '@/shared/lib/analytics';
import { discountedPrice } from '@/features/courses/lib/courseStats';
import type { Course, Lesson } from '@/features/courses/types';
import styles from './CourseDetailsView.module.css';
import { educatorsOf } from '@/features/courses/lib/educators';

/** The header's subtitle shows this much of the description; "About" only appears when there's more. */
const SUBTITLE_CHARS = 220;
/** Longer descriptions start folded, with Show more. */
const FOLD_CHARS = 700;

// A course's public page. Phones: title and facts, the purchase card, then
// the content, the description and the educator, with a buy bar once the
// card's button has scrolled away. Wide screens: the same on the left and
// the purchase card pinned on the right. Enrolling hands off to checkout.
export default function CourseDetailsView({ courseId }: { courseId: string }) {
  // Keeps free-preview links fresh on a page left open.
  const courseQuery = useCourse(courseId, { refreshEveryMs: LINK_REFRESH_MS });

  return (
    <QueryState queries={[courseQuery]} spinnerSize="lg">
      {(course) => (course ? <CourseDetails course={course} /> : notFound())}
    </QueryState>
  );
}

function CourseDetails({ course }: { course: Course }) {
  const toast = useToast();
  const router = useRouter();
  const { isSignedIn, role } = useAuth();
  const { open: openSignIn } = useSignInModal();
  const { isEnrolledIn, enrollmentIn } = useMyEnrollments();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const purchaseRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLElement | null>(null);
  const [showBuyBar, setShowBuyBar] = useState(false);

  // Enrollment only means anything for a signed-in student; a signed-out
  // visitor (or an admin previewing this page) was never enrolled.
  const isEnrolled = isEnrolledIn(course._id);
  const expiresAt = enrollmentIn(course._id)?.expiresAt ?? null;
  // A code from the link (?coupon=, or a friend's referral link) is checked on arrival; a typed one on Apply.
  const couponState = useCouponFromLink(course._id, { enabled: course.isPublished && !isEnrolled });
  const { coupon } = couponState;
  const canPreview = (lesson: Lesson) => lesson.isPreviewFree && !course.isComingSoon && Boolean(lesson.lessonUrl);
  const firstPreview = course.courseContent.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent)).find(canPreview);
  const description = plainText(course.courseDescription);

  // For ads: a course page seen (does nothing without cookie consent).
  useEffect(() => {
    track({ name: 'view_item', item: { id: course._id, name: course.courseTitle, price: discountedPrice(course) } });
  }, [course]);

  // The buy bar appears once the card's button is above the screen (scrolled past), not before it's been seen.
  useEffect(() => {
    const cta = ctaRef.current;
    if (!cta || course.isComingSoon) return;
    const observer = new IntersectionObserver(([entry]) => setShowBuyBar(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    observer.observe(cta);
    return () => observer.disconnect();
  }, [course.isComingSoon, isEnrolled]);

  // Previews play in the purchase card, which can be off-screen (above the
  // content on phones, or scrolled past): bring it into view.
  const playPreview = (url: string | null) => {
    setPreviewUrl(url);
    const card = purchaseRef.current?.getBoundingClientRect();
    if (card && (card.top < 0 || card.top > window.innerHeight * 0.5)) {
      purchaseRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleEnroll = () => {
    // The applied coupon goes on to checkout, which prices it again for this student.
    const checkout = `/checkout/${course._id}${coupon ? `?coupon=${encodeURIComponent(coupon.code)}` : ''}`;
    if (!isSignedIn) {
      // Back from Google, the student lands on checkout instead of pressing Enroll again.
      openSignIn({ reason: 'enroll in this course', next: checkout });
      return;
    }
    if (role !== 'student') {
      toast.info('Switch to a student account to enroll');
      return;
    }
    router.push(checkout);
  };

  return (
    <div className={styles.page}>
      <div className={styles.backdrop} />

      <div className={styles.layout}>
        <CourseHeader course={course} isEnrolled={isEnrolled} />

        <aside className={styles.aside} aria-label="Enroll">
          <PurchaseCard
            ref={purchaseRef}
            ctaRef={ctaRef}
            course={course}
            previewUrl={previewUrl}
            isEnrolled={isEnrolled}
            accessUntil={isEnrolled ? expiresAt : null}
            accessEnded={isEnrolled ? null : expiresAt}
            onEnroll={handleEnroll}
            onPreview={firstPreview ? () => playPreview(firstPreview.lessonUrl) : undefined}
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
          />
        </aside>

        <div className={styles.main}>
          {/* A coming-soon course may have no curriculum yet, and its previews stay closed until launch. */}
          {course.courseContent.length > 0 && (
            <CourseSyllabus
              course={course}
              actionLabel="Preview"
              canPlay={canPreview}
              onPlay={(lesson) => playPreview(lesson.lessonUrl)}
              className={styles.section}
            />
          )}

          {/* The header already shows a short description in full. */}
          {description.length > SUBTITLE_CHARS && (
            <section className={styles.section} aria-labelledby="about-heading">
              <h2 id="about-heading" className={styles.sectionTitle}>
                About this course
              </h2>
              <div className={cx(styles.about, description.length > FOLD_CHARS && !aboutOpen && styles.folded)}>
                {/* .rich-text (styles/globals.css) owns this block's type */}
                <div className="rich-text" dangerouslySetInnerHTML={{ __html: course.courseDescription }} />
              </div>
              {description.length > FOLD_CHARS && (
                <button type="button" className={styles.showMore} aria-expanded={aboutOpen} onClick={() => setAboutOpen((open) => !open)}>
                  {aboutOpen ? 'Show less' : 'Show more'}
                </button>
              )}
            </section>
          )}

          {course.educator && <CourseEducator educators={educatorsOf(course)} className={styles.section} />}

          {course.isPublished && <BundleOffers courseId={course._id} className={styles.section} />}
        </div>
      </div>

      {!course.isComingSoon && (
        <BuyBar
          price={isEnrolled ? undefined : (coupon?.amount ?? discountedPrice(course))}
          originalPrice={course.coursePrice}
          visible={showBuyBar}
          action={isEnrolled ? { label: 'Go to course', href: `/player/${course._id}` } : { label: 'Enroll now', onClick: handleEnroll }}
        />
      )}
    </div>
  );
}
