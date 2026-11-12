import Link from 'next/link';
import { heroBodyFont, heroFont } from '@/features/home/lib/heroFont';
import cx from '@/shared/lib/cx';
import HeroBackdrop from '../HeroBackdrop';
import ScrollHint from '../ScrollHint';
import StudentsPill from '../StudentsPill';
import styles from './Hero.module.css';

// One chip per exam the catalogue actually has courses for; each opens the course list searched for it
// (/course-list/<search>), so none ever leads to an empty list. Update when courses for new exams launch.
const EXAMS = [
  { label: 'UGC NET', search: 'UGC NET' },
  { label: 'Kerala SET', search: 'Kerala SET' },
  { label: 'Kerala PSC', search: 'Kerala PSC' },
];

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
        <p className={styles.intro}>Syllabus-mapped video lessons and free mock tests for UGC NET &amp; SET, UPSC, IES and HSST.</p>
        <nav className={styles.exams} aria-label="Find courses for your exam">
          <span className={styles.examsLabel}>Preparing for</span>
          {EXAMS.map((exam) => (
            <Link key={exam.label} href={`/course-list/${encodeURIComponent(exam.search)}`} className={styles.exam}>
              {exam.label}
            </Link>
          ))}
        </nav>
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
