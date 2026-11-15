import HeroActions from '../HeroActions';
import HeroAnnouncement from '../HeroAnnouncement';
import HeroBackdrop from '../HeroBackdrop';
import HeroGreeting from '../HeroGreeting';
import ScrollHint from '../ScrollHint';
import styles from './Hero.module.css';

// The laptop hero: the photo with our own faculty and the site itself on its screen (HeroBackdrop), the
// text above it on narrow screens and beside it on wide ones. The text rises in, a line at a time, as
// the page opens. The navbar floats over it on the home page.
const Hero = () => {
  return (
    <section id="hero" className={styles.hero}>
      <HeroBackdrop />
      <div className={styles.shade} />
      <div className={styles.content}>
        {/* The announcement floats above the greeting line (which keeps its height), so it takes no
            room and nothing moves when it arrives after the page has loaded. */}
        <div className={styles.eyebrow}>
          <HeroAnnouncement />
          <HeroGreeting />
        </div>
        {/* Three set lines on phones; one flowing heading on wider screens. */}
        <h1 className={styles.title}>
          <span className={styles.line}>Crack Your</span>{' '}
          <span className={styles.line}>Competitive Exam</span>{' '}
          <span className={styles.line}>
            With <em className={styles.accent}>Confidence</em>
          </span>
        </h1>
        <p className={styles.intro}>Video lessons and mock tests, mapped to your exam&apos;s syllabus.</p>
        <HeroActions />
      </div>
      <ScrollHint />
    </section>
  );
};

export default Hero;
