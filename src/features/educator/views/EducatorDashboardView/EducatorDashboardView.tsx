'use client';

import Image from 'next/image';
import Link from 'next/link';
import { StatCard, StatGrid } from '@/features/dashboard';
import { useEducatorOverview } from '@/features/educator/queries/overview';
import type { EducatorOverview } from '@/features/educator/types';
import EducatorCourseRow from '@/features/educator/components/EducatorCourseRow';
import QueryState from '@/shared/ui/QueryState';
import { IconCourses, IconStudents, IconVideo } from '@/shared/ui/icons';
import styles from './EducatorDashboardView.module.css';
import { firstName } from '@/shared/lib/names';

// The educator's home: who they are on the site, their courses and how many students each has.
// Counts only, by the owner's choice: no money and no student names. With `as` (an educator's id) it's
// an admin's read-only look at that educator's panel, from the admin Educators page.
export default function EducatorDashboardView({ as }: { as?: string }) {
  const overviewQuery = useEducatorOverview(as);
  return <QueryState queries={[overviewQuery]}>{(overview) => <Dashboard overview={overview} as={as} />}</QueryState>;
}

function Dashboard({ overview, as }: { overview: EducatorOverview; as?: string }) {
  const { profile, courses } = overview;
  const students = courses.reduce((n, c) => n + c.studentCount, 0);
  const lessons = courses.reduce((n, c) => n + c.lessonCount, 0);

  return (
    <div className={styles.page}>
      {as && (
        <p className={styles.viewing}>
          {`You’re looking at ${profile.name}’s educator panel as they see it (read only). `}
          <Link href="/admin/educators">Back to Educators</Link>
        </p>
      )}
      <section className={styles.profile}>
        <Image src={profile.imageUrl} alt="" width={72} height={72} className={styles.photo} />
        <div>
          <h2 className={styles.welcome}>{`Welcome, ${firstName(profile.name)}`}</h2>
          <p className={styles.bio}>{profile.bio || 'No bio yet. It shows on your course pages: add one on your Profile page.'}</p>
          {!as && (
            <Link href="/educator/profile" className={styles.editProfile}>
              Edit your profile
            </Link>
          )}
        </div>
      </section>

      <StatGrid>
        <StatCard icon={IconCourses} label={courses.length === 1 ? 'Course' : 'Courses'} value={courses.length} />
        <StatCard icon={IconStudents} label={students === 1 ? 'Student enrolled' : 'Students enrolled'} value={students} />
        <StatCard icon={IconVideo} label={lessons === 1 ? 'Lesson' : 'Lessons'} value={lessons} />
      </StatGrid>

      <section className={styles.section} aria-labelledby="my-courses">
        <div className={styles.sectionHead}>
          <h2 id="my-courses" className={styles.sectionTitle}>
            Your courses
          </h2>
          {!as && (
            <Link href="/educator/courses/new" className={styles.newCourse}>
              + New course
            </Link>
          )}
        </div>
        {courses.length ? (
          <ul className={styles.courses}>
            {courses.map((course) => (
              <EducatorCourseRow key={course._id} course={course} adminView={Boolean(as)} />
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>No courses yet. {as ? '' : <Link href="/educator/courses/new">Start your first course</Link>}</p>
        )}
      </section>

      <p className={styles.next}>
        Upload your lesson videos and PDFs on the Videos and PDFs pages, then drag them onto lessons in your course editor. Write mock tests on the Mock
        tests page.
      </p>
    </div>
  );
}
