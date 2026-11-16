import type { ReactNode } from 'react';
import cx from '@/shared/lib/cx';
import styles from './PageHero.module.css';

interface PageHeroProps {
  eyebrow: string;
  title: string;
  intro: ReactNode;
  /** Under the intro: a date chip, buttons. */
  children?: ReactNode;
  /** Extra room at the bottom for a card that rises over the band's edge. */
  overlap?: boolean;
}

// The blue heading band of the policy and contact pages, in About's wall blues. The navbar
// floats over its top on these paths (BLUE_BAND_PATHS in Navbar), so it starts under it.
export default function PageHero({ eyebrow, title, intro, children, overlap }: PageHeroProps) {
  return (
    <header className={cx(styles.hero, overlap && styles.overlap)}>
      <div className={styles.glow} aria-hidden="true" />
      <div className={styles.inner}>
        <p className={styles.eyebrow}>{eyebrow}</p>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.intro}>{intro}</p>
        {children}
      </div>
    </header>
  );
}
