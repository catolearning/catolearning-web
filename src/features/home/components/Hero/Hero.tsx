import { heroBodyFont, heroFont } from '@/features/home/lib/heroFont';
import cx from '@/shared/lib/cx';
import HeroActions from '../HeroActions';
import HeroAnnouncement from '../HeroAnnouncement';
import HeroBackdrop from '../HeroBackdrop';
import HeroGreeting from '../HeroGreeting';
import HeroSearch from '../HeroSearch';
import ScrollHint from '../ScrollHint';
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
        {/* The announcement floats above the greeting line (which keeps its height), so it takes no
            room and nothing moves when it arrives after the page has loaded. */}
        <div className={styles.eyebrow}>
          <HeroAnnouncement />
          <HeroGreeting />
        </div>
        <h1 className={styles.title}>
          Economics, taught for the exams that <em className={styles.accent}>matter</em>
        </h1>
        <p className={styles.intro}>Video lessons and free mock tests, mapped to your exam&apos;s syllabus.</p>
        <HeroActions />
        <HeroSearch />
      </div>
      <ScrollHint />
    </section>
  );
};

export default Hero;
