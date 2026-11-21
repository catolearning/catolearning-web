'use client';

import Image from 'next/image';
import { assets } from '@/assets/assets';
import { useScrollEntrance } from '@/features/home/hooks/useScrollEntrance';
import cx from '@/shared/lib/cx';
import styles from './TrustedByColleges.module.css';

// Fixed height + auto width so the row stays visually even regardless of
// each logo's native aspect ratio (one of these — MCC — is a tall portrait
// crest rather than a wide wordmark).
interface College {
  src: string;
  alt: string;
  width: number;
  height: number;
}

const COLLEGES: College[] = [
  { src: assets.college_kg, alt: 'KG', width: 194, height: 184 },
  { src: assets.college_christ, alt: 'Christ', width: 315, height: 316 },
  { src: assets.college_mcc, alt: 'MCC', width: 1416, height: 1811 },
  { src: assets.college_newman, alt: 'Newman', width: 374, height: 395 },
  { src: assets.college_cms, alt: 'CMS', width: 336, height: 303 },
];

interface CollegeLogoProps {
  college: College;
  index: number;
  entered: boolean;
  staggerMs: number;
  /** sm (mobile marquee) | lg (desktop row) */
  size: 'sm' | 'lg';
  decorative?: boolean;
}

// Rendered heights (match .sm/.lg). Image gets the displayed size, not the
// file's, so it serves a ~64-96px-tall file (2x for sharp screens) instead
// of the full-size original.
const LOGO_HEIGHT = { sm: 64, lg: 96 };

// One logo, wrapped in the staggered fade/slide-up entrance.
const CollegeLogo = ({ college, index, entered, staggerMs, size, decorative = false }: CollegeLogoProps) => (
  <div className={cx(styles.entrance, entered && styles.entered)} style={{ transitionDelay: `${index * staggerMs}ms` }}>
    <div className={styles.logoWrap} aria-hidden={decorative || undefined}>
      <Image
        src={college.src}
        alt={decorative ? '' : college.alt}
        width={Math.round((college.width * LOGO_HEIGHT[size]) / college.height)}
        height={LOGO_HEIGHT[size]}
        // Flat logos on white: 60 looks the same as 75 and saves about a third.
        quality={60}
        className={cx(styles.logo, styles[size])}
      />
    </div>
  </div>
);

const TrustedByColleges = () => {
  const [desktopRowRef, hasEntered] = useScrollEntrance(0.2);
  const [mobileRowRef, hasEnteredMobile] = useScrollEntrance(0.2);

  return (
    <div id="trusted-by" className={styles.section}>
      <h2 className={styles.heading}>Trusted by learners from</h2>
      {/* Full-bleed regardless of the page's centered content column, and
          sized to just the logo row (+ a little breathing room), not the
          heading above it. */}
      <div className={styles.band}>
        {/* Mobile: fades/slides in with the same stagger as desktop, then
            settles into a continuous scroll — track is the logo set
            duplicated once for a seamless -50% loop (.marquee-track lives
            in styles/globals.css). */}
        <div ref={mobileRowRef} className={cx('marquee-track marquee-pausable', styles.mobileTrack)}>
          {COLLEGES.map((college, i) => (
            <CollegeLogo key={college.alt} college={college} index={i} entered={hasEnteredMobile} staggerMs={100} size="sm" />
          ))}
          {COLLEGES.map((college, i) => (
            <CollegeLogo
              key={`${college.alt}-repeat`}
              college={college}
              index={i}
              entered={hasEnteredMobile}
              staggerMs={100}
              size="sm"
              decorative
            />
          ))}
        </div>
        {/* Desktop: plenty of room for one static, centered line — scrolling
            here just left them sparse across the page. Instead, each logo
            fades/slides up in a staggered sequence the first time this row
            scrolls into view. */}
        <div ref={desktopRowRef} className={styles.desktopRow}>
          {COLLEGES.map((college, i) => (
            <CollegeLogo key={college.alt} college={college} index={i} entered={hasEntered} staggerMs={120} size="lg" />
          ))}
        </div>
      </div>
    </div>
  );
};

export default TrustedByColleges;
