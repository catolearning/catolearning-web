'use client';

import { useState } from 'react';
import Link from 'next/link';
import { RequireRole, useAuth } from '@/features/auth';
import { CourseCard, useCourses, type Course } from '@/features/courses';
import QueryState from '@/shared/ui/QueryState';
import cx from '@/shared/lib/cx';
import { IconCourses } from '@/shared/ui/icons';
import ContinueLearning from '@/features/enrollments/components/ContinueLearning';
import EnrolledCourseCard, { STATUS_LABEL, type CourseStatus } from '@/features/enrollments/components/EnrolledCourseCard';
import { useMyEnrollments } from '@/features/enrollments/queries/enrollments';
import { useMyProgress } from '@/features/enrollments/queries/progress';
import { lastLesson } from '@/features/enrollments/lib/playerMemory';
import type { CourseProgress } from '@/features/enrollments/types';
import styles from './MyEnrollmentsView.module.css';
import { ReferralCard, UpdatesOptIn, WhatsAppPrompt } from '@/features/marketing';
import { MyTests, useMyTests } from '@/features/tests';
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

// The student's learning home: a greeting with their totals, the lesson to
// pick up next, their courses (filterable by where they stand), their test
// series and latest test results, their study materials, and courses they don't have yet. Someone with no courses gets a way to find one.
function MyEnrollments() {
  const { user } = useAuth();
  const enrollmentsQuery = useMyEnrollments();
  const coursesQuery = useCourses();
  const progressQuery = useMyProgress();
  // Loaded with the courses, so the test series section never pushes the page down as it arrives.
  const myTestsQuery = useMyTests();
  // Study materials they have (bought, or with a course), the same way.
  const materialsQuery = useStudyMaterials();
  const myMaterialsQuery = useMyStudyMaterials();
  const [filter, setFilter] = useState<Filter>('all');
  const first = firstName(user?.name);

  return (
    <QueryState queries={[enrollmentsQuery, coursesQuery, progressQuery, myTestsQuery, materialsQuery, myMaterialsQuery]}>
      {(enrollments, courses, progress, myTests, materials, myMaterials) => {
        const ownedMaterials = materials.filter((m) => myMaterials.materialIds.includes(m._id));
        const enrolledIds = new Set(enrollments.map((e) => e.courseId));
        const expiresOf = new Map(enrollments.map((e) => [e.courseId, e.expiresAt]));
        const rows = rowsFor(
          courses.filter((c) => enrolledIds.has(c._id)),
          progress
        );
        const suggestions = courses.filter((c) => !enrolledIds.has(c._id) && c.isPublished).slice(0, SUGGESTIONS);
        const count = (status: CourseStatus) => rows.filter((r) => r.status === status).length;
        const shown = filter === 'all' ? rows : rows.filter((r) => r.status === filter);
        const lessonsDone = rows.reduce((total, r) => total + r.doneCount, 0);
        const filters = (['all', 'progress', 'new', 'completed'] as Filter[]).filter((f) => f === 'all' || count(f) > 0);

        return (
          <>
            <header className={styles.header}>
              <h1 className={styles.title}>My Enrollments</h1>
              {rows.length > 0 && (
                <p className={styles.greeting}>
                  {first ? `Welcome back, ${first}. ` : 'Welcome back. '}
                  <span className={styles.stats}>
                    {rows.length} course{rows.length === 1 ? '' : 's'} · {lessonsDone} lesson{lessonsDone === 1 ? '' : 's'} completed
                    {count('completed') > 0 && ` · ${count('completed')} finished`}
                  </span>
                </p>
              )}
            </header>

            {/* Once, after a purchase: WhatsApp updates? (only for those who haven't answered) */}
            <WhatsAppPrompt className={styles.section} />

            {rows.length === 0 ? (
              <div className={styles.empty}>
                <span className={styles.emptyIcon} aria-hidden="true">
                  <IconCourses />
                </span>
                <h2 className={styles.emptyTitle}>Start your first course</h2>
                <p className={styles.emptyText}>Courses you enroll in show up here, with your progress and the lesson to watch next.</p>
                <Link href="/course-list" className={styles.emptyButton}>
                  Browse courses
                </Link>
              </div>
            ) : (
              <>
                <ContinueLearning className={styles.continue} />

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
              </>
            )}

            <MyTests data={myTests} courseTitles={new Map(rows.map((r) => [r.course._id, r.course.courseTitle]))} />

            {ownedMaterials.length > 0 && (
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
