import Link from 'next/link';
import { heroBodyFont, heroFont } from '@/features/home/lib/heroFont';
import cx from '@/shared/lib/cx';
import CourseChips from '../CourseChips';
import HeroBackdrop from '../HeroBackdrop';
import ScrollHint from '../ScrollHint';
import StudentsPill from '../StudentsPill';
import styles from './Hero.module.css';

// The laptop hero: the photo with our own faculty and the site itself on its screen (HeroBackdrop), the
// text above it on narrow screens and beside it on wide ones. The text rises in, a line at a time, as
// the page opens. The navbar floats over it on the home page.
const Hero = () => {
  return (
    <section id="hero" className={cx(styles.hero, heroFont.variable, heroBodyFont.variable)}>
      <HeroBackdrop />
      <div className={styles.shade} />
      <div className={styles.content}>
        <h1 className={styles.title}>Economics, taught for the exams that matter</h1>
        <p className={styles.intro}>Video lessons and free mock tests, mapped to your exam&apos;s syllabus.</p>
        <CourseChips />
        <div className={styles.actions}>
          <Link href="/mock-tests" className={styles.secondary}>
            Free mock tests
          </Link>
          <Link href="/course-list" className={styles.primary}>
            Explore Courses
            <span aria-hidden="true">→</span>
          </Link>
        </div>
        <StudentsPill />
      </div>
      <ScrollHint />
    </section>
  );
};

export default Hero;
