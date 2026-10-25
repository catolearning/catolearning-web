'use client';

import Image from 'next/image';
import Link from 'next/link';
import { assets } from '@/assets/assets';
import { useCourses } from '@/features/courses/queries/courses';
import QueryState from '@/shared/ui/QueryState';
import SearchBar from '@/layouts/site/SearchBar';
import CourseCard from '@/features/courses/components/CourseCard';
import styles from './CoursesListView.module.css';

// The course catalog, optionally filtered by a search term from the URL.
const CoursesListView = ({ input }: { input?: string }) => {
  const coursesQuery = useCourses({ search: input, publishedOnly: true });

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Course List</h1>
          <p className={styles.breadcrumb}>
            <Link href="/" className={styles.crumbLink}>
              Home
            </Link>{' '}
            / <span>Course List</span>
          </p>
        </div>
        <SearchBar data={input} />
      </div>
      {input && (
        <div className={styles.filter}>
          <p>{input}</p>
          <Link href="/course-list">
            <Image className={styles.clear} src={assets.cross_icon} alt="Clear filter" width={11} height={11} />
          </Link>
        </div>
      )}
      <QueryState queries={[coursesQuery]}>
        {(courses) => (
          <div className={styles.grid}>
            {courses.map((course, i) => (
              <CourseCard key={course._id} course={course} headingLevel={2} priority={i < 4} />
            ))}
          </div>
        )}
      </QueryState>
    </div>
  );
};

export default CoursesListView;
