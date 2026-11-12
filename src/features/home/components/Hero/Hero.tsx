import Image from 'next/image';
import Link from 'next/link';
import { assets } from '@/assets/assets';
import HeroMedia from '../HeroMedia';
import SocialProof from '../SocialProof';
import styles from './Hero.module.css';

const EXAMS = ['UGC NET & SET', 'UPSC', 'IES', 'HSST'];

// Text on the left, a real teaching clip on the right (stacked on phones). Everything
// shown is real: the footage is our own faculty, and the numbers come from the platform.
const Hero = () => {
  return (
    <section id="hero" className={styles.hero}>
      <div className={styles.inner}>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>Economics for competitive exams</p>
          <h1 className={styles.title}>Economics, taught for the exams that matter</h1>
          <ul className={styles.exams} aria-label="Exams we prepare you for">
            {EXAMS.map((exam) => (
              <li key={exam}>{exam}</li>
            ))}
          </ul>
          <p className={styles.intro}>
            Syllabus-mapped video lessons from experienced economics faculty. Try lessons free, practise with full-length mock tests, and study at your own
            pace.
          </p>
          <div className={styles.actions}>
            <Link href="/course-list" className={styles.primary}>
              Explore Courses
            </Link>
            <Link href="/#how-it-works" className={styles.secondary}>
              How it works
              <Image src={assets.arrow_icon} alt="" width={15} height={11} />
            </Link>
          </div>
          <SocialProof />
        </div>
        <HeroMedia />
      </div>
    </section>
  );
};

export default Hero;
