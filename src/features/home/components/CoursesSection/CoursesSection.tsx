'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { assets } from '@/assets/assets';
import { CourseCard, useCourses, type Course } from '@/features/courses';
import QueryState from '@/shared/ui/QueryState';
import cx from '@/shared/lib/cx';
import SectionHeader from '../SectionHeader';
import styles from './CoursesSection.module.css';

/** The home page shows this many; "See all" has the rest. */
const SHOWN = 6;

interface Faculty {
  id: string;
  name: string;
  imageUrl: string;
  courseCount: number;
}

/** Each educator who teaches a listed course, most courses first. */
function facultyOf(courses: Course[]): Faculty[] {
  const byId = new Map<string, Faculty>();
  for (const course of courses) {
    if (!course.educator) continue;
    const entry = byId.get(course.educator._id) ?? { id: course.educator._id, name: course.educator.name, imageUrl: course.educator.imageUrl, courseCount: 0 };
    entry.courseCount += 1;
    byId.set(entry.id, entry);
  }
  return [...byId.values()].sort((a, b) => b.courseCount - a.courseCount || a.name.localeCompare(b.name));
}

// "Learn from top economics faculty": the faculty as chips (pick one to see
// their courses), then the courses in a still grid (nothing moves on its own,
// so nothing slides away mid-click), and a link to all of them.
const CoursesSection = () => {
  const coursesQuery = useCourses({ publishedOnly: true });
  const [educatorId, setEducatorId] = useState<string | null>(null);

  return (
    <section className={styles.section}>
      <SectionHeader title="Learn from top economics faculty">
        Economics courses for IES, UPSC, UGC NET/SET, and HSST, each one mapped to the exact exam syllabus. Watch a free preview before you enroll.
      </SectionHeader>

      <QueryState queries={[coursesQuery]}>
        {(courses) => {
          const faculty = facultyOf(courses);
          const selected = faculty.find((f) => f.id === educatorId);
          const filtered = selected ? courses.filter((c) => c.educator?._id === selected.id) : courses;
          return (
            <>
              {faculty.length > 1 && (
                <div className={styles.faculty} role="group" aria-label="Show courses by educator">
                  <button type="button" aria-pressed={!selected} className={cx(styles.chip, !selected && styles.chipActive)} onClick={() => setEducatorId(null)}>
                    All faculty
                  </button>
                  {faculty.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={selected?.id === f.id}
                      className={cx(styles.chip, selected?.id === f.id && styles.chipActive)}
                      onClick={() => setEducatorId(selected?.id === f.id ? null : f.id)}
                    >
                      <Image src={f.imageUrl} alt="" width={28} height={28} className={styles.avatar} />
                      <span className={styles.chipText}>
                        <span className={styles.chipName}>{f.name}</span>
                        <span className={styles.chipCount}>
                          {f.courseCount} course{f.courseCount === 1 ? '' : 's'}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div className={styles.grid} aria-live="polite">
                {filtered.slice(0, SHOWN).map((course) => (
                  <CourseCard key={course._id} course={course} />
                ))}
              </div>

              <Link href="/course-list" className={styles.showAll}>
                {courses.length > SHOWN || selected ? `See all ${courses.length} courses` : 'Browse all courses'}
                <Image src={assets.arrow_icon} alt="" width={15} height={11} className={styles.arrow} />
              </Link>
            </>
          );
        }}
      </QueryState>
    </section>
  );
};

export default CoursesSection;
