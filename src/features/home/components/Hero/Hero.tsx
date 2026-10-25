import Image from 'next/image';
import Link from 'next/link';
import { assets } from '@/assets/assets';
import RotatingWord from '../RotatingWord';
import SocialProof from '../SocialProof';
import styles from './Hero.module.css';

const Hero = () => {
  return (
    <div id="hero" className={styles.hero}>
      {/* The poster is the first video frame: it paints at once (it's the
          page's largest element) and stays for visitors who prefer reduced
          motion, for whom the video is hidden. */}
      <Image src="/assets/hero-poster.webp" alt="" fill preload fetchPriority="high" sizes="100vw" className={styles.poster} />
      <video autoPlay loop muted playsInline preload="auto" poster="/assets/hero-poster.webp" className={styles.video}>
        <source src="/assets/hero-bg.mp4" type="video/mp4" />
      </video>
      <div className={styles.tint} />
      <div className={styles.content}>
        <h1 className={styles.title}>
          Courses built around Economics to crack
          <br />
          <span className={styles.wordWrap}>
            <RotatingWord />
            <Image src={assets.sketch} alt="sketch" width={214} height={30} className={styles.sketch} />
          </span>
        </h1>
        <p className={styles.introDesktop}>
          Catolearning brings together expert economics faculty, syllabus-mapped content, and a focused community to help you clear India&apos;s toughest competitive exams.
        </p>
        <p className={styles.introMobile}>
          Expert economics faculty and syllabus-mapped courses to help you clear India&apos;s toughest exams.
        </p>
        <div className={styles.actions}>
          <Link href="/course-list" className={styles.primary}>
            Explore Courses
          </Link>
          <Link href="/#trusted-by" className={styles.secondary}>
            Learn more
            <Image src={assets.arrow_icon} alt="arrow_icon" width={15} height={11} />
          </Link>
        </div>
        <div className={styles.socialProof}>
          <SocialProof />
        </div>
      </div>
    </div>
  );
};

export default Hero;
