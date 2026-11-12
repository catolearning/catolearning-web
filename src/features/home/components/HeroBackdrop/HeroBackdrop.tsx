'use client';

import Image from 'next/image';
import { useSyncExternalStore } from 'react';
import styles from './HeroBackdrop.module.css';

// New footage or a new grade gets a new file name: browsers and the image optimiser cache these by URL.
const CLIP = '/assets/hero-tv-still.mp4';
// The clip's first frame: it paints at once (the page's largest image) and is all
// phones and reduced-motion visitors get.
const POSTER = '/assets/hero-tv-still-poster.webp';
const PLAYS = '(min-width: 768px) and (prefers-reduced-motion: no-preference)';

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(PLAYS);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

// The hero's full-screen background: Shony Dominic teaching, playing on a vintage TV
// (public/assets/hero-tv-still.mp4, 1920x1080, 12s, no audio track). It's a composite:
// the sharpest frame of a stock shot of the TV, held still, with his intro video warped
// onto its screen and given a CRT look (faded colour, scanlines, glow, glass reflection). The video is
// only created where it plays, so phones on mobile data never download it.
export default function HeroBackdrop() {
  const plays = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PLAYS).matches,
    () => false,
  );

  return (
    <div className={styles.backdrop}>
      <Image src={POSTER} alt="" fill preload fetchPriority="high" sizes="100vw" className={styles.media} />
      {plays && <video className={styles.media} src={CLIP} poster={POSTER} autoPlay loop muted playsInline preload="auto" aria-hidden="true" />}
    </div>
  );
}
