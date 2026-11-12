'use client';

import Image from 'next/image';
import { useSyncExternalStore } from 'react';
import styles from './HeroMedia.module.css';

const CLIP = '/assets/hero-teaching.mp4';
// The clip's first frame: it paints at once (the hero's largest image) and is all
// phones and reduced-motion visitors get.
const POSTER = '/assets/hero-teaching-poster.webp';
const PLAYS = '(min-width: 768px) and (prefers-reduced-motion: no-preference)';

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(PLAYS);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

// A silent 8-second loop cut from a real session (public/assets/hero-teaching.mp4,
// 1280x720 from the 1080p original, lightly denoised and sharpened, no audio
// track). The frame shows at about 550px wide, so more pixels would only add
// weight. The video is only created where it plays, so phones on mobile data never download it.
export default function HeroMedia() {
  const plays = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PLAYS).matches,
    () => false,
  );

  return (
    <figure className={styles.figure}>
      <div className={styles.frame}>
        <Image
          src={POSTER}
          alt="Shony Dominic teaching a hall of students"
          fill
          preload
          fetchPriority="high"
          sizes="(min-width: 1024px) 600px, 100vw"
          className={styles.media}
        />
        {plays && <video className={styles.media} src={CLIP} poster={POSTER} autoPlay loop muted playsInline preload="auto" aria-hidden="true" />}
      </div>
      <figcaption className={styles.caption}>Shony Dominic in a live session</figcaption>
    </figure>
  );
}
