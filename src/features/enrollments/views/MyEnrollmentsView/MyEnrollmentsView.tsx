'use client';

import { useState } from 'react';
import Link from 'next/link';
import { RequireRole, useAuth } from '@/features/auth';
import { CourseCard, useCourses, type Course } from '@/features/courses';
import QueryState from '@/shared/ui/QueryState';
import Skeleton from '@/shared/ui/Skeleton';
import cx from '@/shared/lib/cx';
import { IconCourses } from '@/shared/ui/icons';
import ContinueLearning from '@/features/enrollments/components/ContinueLearning';
import EnrolledCourseCard, { STATUS_LABEL, type CourseStatus } from '@/features/enrollments/components/EnrolledCourseCard';
import { useMyCourses, useMyEnrollments } from '@/features/enrollments/queries/enrollments';
import { useMyProgress } from '@/features/enrollments/queries/progress';
import { lastLesson } from '@/features/enrollments/lib/playerMemory';
import type { CourseProgress } from '@/features/enrollments/types';
import styles from './MyEnrollmentsView.module.css';
import { ReferralCard, UpdatesOptIn, WhatsAppPrompt } from '@/features/marketing';
import { MyLiveTests, MyTests, ResumeTest, useMyTests } from '@/features/tests';
import { MaterialCards, useMyStudyMaterials, useStudyMaterials } from '@/features/materials';
import { firstName } from '@/shared/lib/names';

/** "Explore more courses" shows at most this many. */
const SUGGESTIONS = 4;

type Filter = 'all' | CourseStatus;

interface Row {
  course: Course;
  status: CourseStatus;
  doneCount: number;
  lessonCount: number;
}

// Where each course stands: finished, started (a lesson done, or opened in
// this browser), or not started yet.
function rowsFor(courses: Course[], progress: CourseProgress[]): Row[] {
  return courses.map((course) => {
    const lessons = course.courseContent.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent));
    const done = new Set(progress.find((p) => p.courseId === course._id)?.lessonCompleted ?? []);
    const doneCount = lessons.filter((l) => done.has(l.lessonId)).length;
    const status: CourseStatus =
      lessons.length > 0 && doneCount === lessons.length ? 'completed' : doneCount > 0 || lastLesson.get(course._id) ? 'progress' : 'new';
    return { course, status, doneCount, lessonCount: lessons.length };
  });
}

export default function MyEnrollmentsView() {
  return (
    <RequireRole role="student">
      <div className={styles.page}>
        <MyEnrollments />
      </div>
    </RequireRole>
  );
}

// The student's learning home, in order of urgency: a test left running, the lesson to pick up next,
// live tests coming up, then everything they own (courses, test series and results, study materials)
// and courses they don't have yet. Someone who owns nothing gets one clear way in.
// Each part loads on its own (with the page's shape held by skeletons), so one slow or failed
// request leaves the rest of the page working.
function MyEnrollments() {
  const { user } = useAuth();
  const enrollmentsQuery = useMyEnrollments();
  // Their own courses come with every lesson; the course list (no lessons) is only for suggestions.
  const myCoursesQuery = useMyCourses();
  const coursesQuery = useCourses();
  const progressQuery = useMyProgress();
  const myTestsQuery = useMyTests();
  // Study materials they have (bought, or with a course).
  const materialsQuery = useStudyMaterials();
  const myMaterialsQuery = useMyStudyMaterials();
  const [filter, setFilter] = useState<Filter>('all');
  const first = firstName(user?.name);

  return (
    <QueryState queries={[enrollmentsQuery, myCoursesQuery, progressQuery]} skeleton={<PageSkeleton />}>
      {(enrollments, myCourses, progress) => {
        const enrolledIds = new Set(enrollments.map((e) => e.courseId));
        const expiresOf = new Map(enrollments.map((e) => [e.courseId, e.expiresAt]));
        const rows = rowsFor(
          myCourses.filter((c) => enrolledIds.has(c._id)),
          progress
        );
        const suggestions = (coursesQuery.data ?? []).filter((c) => !enrolledIds.has(c._id) && c.isPublished).slice(0, SUGGESTIONS);
        const count = (status: CourseStatus) => rows.filter((r) => r.status === status).length;
        const shown = filter === 'all' ? rows : rows.filter((r) => r.status === filter);
        const lessonsDone = rows.reduce((total, r) => total + r.doneCount, 0);
        const filters = (['all', 'progress', 'new', 'completed'] as Filter[]).filter((f) => f === 'all' || count(f) > 0);
        const myTests = myTestsQuery.data;
        const ownedMaterials = (materialsQuery.data ?? []).filter((m) => myMaterialsQuery.data?.materialIds.includes(m._id));
        // Only once everything has loaded can the page say the student owns nothing.
        const allLoaded = Boolean(myTests && materialsQuery.data && myMaterialsQuery.data);
        const ownsNothing = allLoaded && !rows.length && !myTests!.series.length && !myTests!.lives.length && !myTests!.attempts.length && !ownedMaterials.length;
        const hasMistakes = Boolean(myTests?.attempts.some((a) => a.submittedAt && (a.wrong ?? 0) > 0));

        return (
          <>
            <header className={styles.header}>
              <h1 className={styles.title}>My learning</h1>
              {!ownsNothing && (
                <p className={styles.greeting}>
                  {first ? `Welcome back, ${first}. ` : 'Welcome back. '}
                  {rows.length > 0 && (
                    <span className={styles.stats}>
                      {rows.length} course{rows.length === 1 ? '' : 's'} · {lessonsDone} lesson{lessonsDone === 1 ? '' : 's'} completed
                      {count('completed') > 0 && ` · ${count('completed')} finished`}
                    </span>
                  )}
                </p>
              )}
              {hasMistakes && (
                <Link href="/my-mistakes" className={styles.headerLink}>
                  Revise your mistakes
                </Link>
              )}
            </header>

            {myTests && <ResumeTest data={myTests} className={styles.resume} />}

            {/* Once, after a purchase: WhatsApp updates? (only for those who haven't answered) */}
            <WhatsAppPrompt className={styles.section} />

            {ownsNothing ? (
              <div className={styles.empty}>
                <span className={styles.emptyIcon} aria-hidden="true">
                  <IconCourses />
                </span>
                <h2 className={styles.emptyTitle}>Start learning</h2>
                <p className={styles.emptyText}>
                  Everything you enroll in or buy shows up here: courses with the lesson to watch next, test series with your scores, and study materials.
                </p>
                <div className={styles.emptyActions}>
                  <Link href="/course-list" className={styles.emptyButton}>
                    Browse courses
                  </Link>
                  <Link href="/mock-tests" className={styles.emptySecondary}>
                    Try a free mock test
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {rows.length > 0 && <ContinueLearning className={styles.continue} />}

                <QueryState queries={[myTestsQuery]} skeleton={<SectionSkeleton />}>
                  {(tests) => <MyLiveTests data={tests} className={styles.section} />}
                </QueryState>

                {rows.length > 0 && (
                  <section className={styles.section} aria-labelledby="my-courses">
                    <div className={styles.sectionHead}>
                      <h2 id="my-courses" className={styles.sectionTitle}>
                        Your courses
                      </h2>
                      {filters.length > 2 && (
                        <div className={styles.filters} role="group" aria-label="Show courses">
                          {filters.map((f) => (
                            <button
                              key={f}
                              type="button"
                              aria-pressed={filter === f}
                              className={cx(styles.filter, filter === f && styles.filterActive)}
                              onClick={() => setFilter(f)}
                            >
                              {f === 'all' ? 'All' : STATUS_LABEL[f]} <span className={styles.filterCount}>{f === 'all' ? rows.length : count(f)}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className={styles.grid}>
                      {shown.map((row) => (
                        <EnrolledCourseCard key={row.course._id} {...row} expiresAt={expiresOf.get(row.course._id) ?? null} />
                      ))}
                    </div>
                  </section>
                )}

                {myTests && <MyTests data={myTests} courseTitles={new Map(rows.map((r) => [r.course._id, r.course.courseTitle]))} />}

                <QueryState queries={[materialsQuery, myMaterialsQuery]} skeleton={null}>
                  {() =>
                    ownedMaterials.length > 0 && (
                      <section className={styles.section} aria-labelledby="my-materials">
                        <div className={styles.sectionHead}>
                          <h2 id="my-materials" className={styles.sectionTitle}>
                            Your study materials
                          </h2>
                          <Link href="/study-materials" className={styles.seeAll}>
                            See all study materials
                          </Link>
                        </div>
                        <MaterialCards materials={ownedMaterials} Title="h3" />
                      </section>
                    )
                  }
                </QueryState>
              </>
            )}

            <ReferralCard className={styles.section} />
            <UpdatesOptIn variant="card" className={styles.section} />

            {suggestions.length > 0 && (
              <section className={styles.section} aria-labelledby="explore">
                <div className={styles.sectionHead}>
                  <h2 id="explore" className={styles.sectionTitle}>
                    {rows.length ? 'Explore more courses' : 'Popular courses'}
                  </h2>
                  <Link href="/course-list" className={styles.seeAll}>
                    See all courses
                  </Link>
                </div>
                <div className={styles.grid}>
                  {suggestions.map((course) => (
                    <CourseCard key={course._id} course={course} headingLevel={3} />
                  ))}
                </div>
              </section>
            )}
          </>
        );
      }}
    </QueryState>
  );
}

// The page's shape while the courses load: the heading, the Continue learning card and a row of cards.
function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your learning">
      <Skeleton width="12rem" height={36} />
      <Skeleton width="18rem" height={20} className={styles.skeletonGap} />
      <Skeleton height={112} className={styles.skeletonBlock} />
      <SectionSkeleton />
    </div>
  );
}

function SectionSkeleton() {
  return (
    <div className={styles.section} aria-hidden="true">
      <Skeleton width="10rem" height={24} />
      <div className={styles.grid}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} thumb />
        ))}
      </div>
    </div>
  );
}
