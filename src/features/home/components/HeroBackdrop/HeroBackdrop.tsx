'use client';

import Image from 'next/image';
import { useSyncExternalStore } from 'react';
import styles from './HeroBackdrop.module.css';

// New footage or a new grade gets a new file name: browsers and the image optimiser cache these by URL.
const CLIP = '/assets/hero-tv.mp4';
// The clip's first frame: it paints at once (the page's largest image) and is all
// phones and reduced-motion visitors get.
const POSTER = '/assets/hero-tv-poster.webp';
const PLAYS = '(min-width: 768px) and (prefers-reduced-motion: no-preference)';

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(PLAYS);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

// The hero's full-screen background: Shony Dominic teaching, playing on a vintage TV
// (public/assets/hero-tv.mp4, 1920x1080, 12s, no audio track). It's a composite: a
// stock shot of the TV with his intro video tracked onto its screen frame by frame,
// given a CRT look and the shot's focus pull. The stock shot plays forward then back,
// so the loop has no jump. The video is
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
