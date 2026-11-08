'use client';

import { useRef, useState } from 'react';
import { notFound, useRouter } from 'next/navigation';
import { useToast } from '@/shared/ui/Toast';
import { useAuth, useSignInModal } from '@/features/auth';
import { LINK_REFRESH_MS, useCourse } from '@/features/courses/queries/courses';
import { useMyEnrollments } from '@/features/enrollments';
import QueryState from '@/shared/ui/QueryState';
import CourseHeader from '@/features/courses/components/CourseHeader';
import CourseSyllabus from '@/features/courses/components/CourseSyllabus';
import PurchaseCard from '@/features/courses/components/PurchaseCard';
import cx from '@/shared/lib/cx';
import type { Course } from '@/features/courses/types';
import styles from './CourseDetailsView.module.css';

// A course's public page: header, module accordion (each holding
// submodules of lessons), lesson preview player, and the enroll button —
// which hands off to the checkout page rather than enrolling directly.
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
  const { isEnrolledIn } = useMyEnrollments();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const purchaseRef = useRef<HTMLDivElement>(null);

  // Previews play in the purchase card, which can be off-screen (above the
  // lesson list on phones, or scrolled past): bring it into view.
  const playPreview = (url: string | null) => {
    setPreviewUrl(url);
    const card = purchaseRef.current?.getBoundingClientRect();
    if (card && (card.top < 0 || card.top > window.innerHeight * 0.5)) {
      purchaseRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Enrollment only means anything for a signed-in student — a signed-out
  // visitor (or an admin previewing this page) was never
  // enrolled in anything.
  const isEnrolled = isEnrolledIn(course._id);

  const handleEnroll = () => {
    if (!isSignedIn) {
      openSignIn();
      return;
    }
    if (role !== 'student') {
      toast.info('Switch to a student account to enroll');
      return;
    }
    if (isEnrolled) {
      toast.warn('Already Enrolled');
      return;
    }
    router.push(`/checkout/${course._id}`);
  };

  return (
    <div className={styles.page}>
      <div className={styles.backdrop} />

      <div className={styles.main}>
        <CourseHeader course={course} />
        {/* A coming-soon course may have no curriculum yet, and its previews stay closed until launch. */}
        {course.courseContent.length > 0 && (
          <CourseSyllabus
            course={course}
            actionLabel="Preview"
            canPlay={(lesson) => lesson.isPreviewFree && !course.isComingSoon}
            onPlay={(lesson) => playPreview(lesson.lessonUrl)}
            className={styles.syllabus}
          />
        )}

        <div className={styles.description}>
          <h2 className={styles.descriptionTitle}>Course Description</h2>
          {/* .rich-text (styles/globals.css) owns this block's type */}
          <div className={cx('rich-text', styles.descriptionBody)} dangerouslySetInnerHTML={{ __html: course.courseDescription }} />
        </div>
      </div>

      <PurchaseCard ref={purchaseRef} course={course} previewUrl={previewUrl} isEnrolled={isEnrolled} onEnroll={handleEnroll} />
    </div>
  );
}
