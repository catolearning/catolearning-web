import Link from 'next/link';
import { heroBodyFont, heroFont } from '@/features/home/lib/heroFont';
import cx from '@/shared/lib/cx';
import HeroBackdrop from '../HeroBackdrop';
import StudentsPill from '../StudentsPill';
import styles from './Hero.module.css';

// The retro TV hero: the photo with our own faculty teaching on its screen (HeroBackdrop), the
// headline above it on narrow screens and beside it on wide ones. The navbar floats over it on the home page.
const Hero = () => {
  return (
    <section id="hero" className={cx(styles.hero, heroFont.variable, heroBodyFont.variable)}>
      <HeroBackdrop />
      <div className={styles.shade} />
      <div className={styles.content}>
        <h1 className={styles.title}>Economics, taught for the exams that matter</h1>
        <p className={styles.intro}>Syllabus-mapped video lessons and free mock tests for UGC NET &amp; SET, UPSC, IES and HSST.</p>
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
      <p className={styles.caption}>Shony Dominic in a live session</p>
    </section>
  );
};

export default Hero;
