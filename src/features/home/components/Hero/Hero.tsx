import Link from 'next/link';
import HeroBackdrop from '../HeroBackdrop';
import SocialProof from '../SocialProof';
import styles from './Hero.module.css';

// A full-screen loop of our own faculty teaching, playing on a vintage TV, with the
// headline low on a warm dark fade (the navbar floats over it on the home page). The real
// numbers sit in a slim strip just below, so the hero itself stays quiet.
const Hero = () => {
  return (
    <>
      <section id="hero" className={styles.hero}>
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
        </div>
        <p className={styles.caption}>Shony Dominic in a live session</p>
      </section>
      <div className={styles.proof}>
        <SocialProof />
      </div>
    </>
  );
};

export default Hero;
