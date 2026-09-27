'use client';

import Image from 'next/image';
import Link from 'next/link';
import { assets } from '@/assets/assets';
import { useCourses } from '@/features/courses/queries/courses';
import QueryState from '@/shared/ui/QueryState';
import FeaturedCoursesCarousel from '../FeaturedCoursesCarousel';
import SectionHeader from '../SectionHeader';
import styles from './CoursesSection.module.css';

const CoursesSection = () => {
  const coursesQuery = useCourses({ publishedOnly: true });

  return (
    <div className={styles.section}>
      <SectionHeader title="Learn from top economics faculty">
        Discover our top-rated economics courses for IES, UPSC, UGC NET/SET, and HSST — each one mapped to the exact exam syllabus.
      </SectionHeader>
      <div className={styles.carousel}>
        <QueryState queries={[coursesQuery]}>{(courses) => <FeaturedCoursesCarousel courses={courses} />}</QueryState>
      </div>
      <Link href="/course-list" className={styles.showAll}>
        Show all courses
        <Image src={assets.arrow_icon} alt="arrow_icon" width={15} height={11} className={styles.arrow} />
      </Link>
    </div>
  );
};

export default CoursesSection;
