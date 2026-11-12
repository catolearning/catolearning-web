'use client';

import Link from 'next/link';
import { useCourses } from '@/features/courses';
import styles from './CourseChips.module.css';

// Few enough to stay on one line beside the hero's text.
const MAX_CHIPS = 4;

/**
 * A course title shortened for a chip: the trailing "Economics" goes (the whole site is economics).
 * Titles typed in capitals get normal case, except short acronyms and slashed ones; words not in
 * capitals stay as written.
 * "UGC NET/JRF ECONOMICS" → "UGC NET/JRF"; "KERALA PSC VHSC NVT ECONOMICS" → "Kerala PSC VHSC NVT".
 */
export function chipLabel(title: string) {
  const words = title.trim().split(/\s+/);
  if (words.length > 1 && /^economics$/i.test(words[words.length - 1])) words.pop();
  return words
    .map((word) => {
      if (word !== word.toUpperCase() || word.length <= 4 || word.includes('/')) return word;
      return word[0] + word.slice(1).toLowerCase();
    })
    .join(' ');
}

// The hero's course chips, live: one per course open for enrolment now (published, not coming soon),
// each opening its course page, so a newly published course appears here by itself. They stand on the
// table in the laptop scene (HeroBackdrop places them), on one line that keeps its height while loading.
export default function CourseChips() {
  const { data: courses } = useCourses({ publishedOnly: true });
  const open = (courses ?? []).filter((course) => course.isPublished).slice(0, MAX_CHIPS);

  return (
    <nav className={styles.chips} aria-label="Courses open now">
      <span className={styles.label}>Open now</span>
      {open.map((course) => (
        <Link key={course._id} href={`/course/${course.slug}`} className={styles.chip} title={course.courseTitle}>
          {chipLabel(course.courseTitle)}
        </Link>
      ))}
    </nav>
  );
}
