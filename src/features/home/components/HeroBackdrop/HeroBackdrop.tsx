'use client';

import Image, { getImageProps } from 'next/image';
import { useSyncExternalStore } from 'react';
import styles from './HeroBackdrop.module.css';

// The background is a photo of a retro red TV; Shony Dominic's clip plays on its screen as a
// separate video, placed over the screen in percentages of the photo so it stays there at any size.
// Two versions of the photo: the original (portrait) for phones and tablets, and one with only the
// plain wall and table extended sideways for wide screens, so the TV isn't blown up and cropped.
// New footage or photos get new file names: browsers and the image optimiser cache these by URL.
const WIDE = '(min-width: 1024px) and (min-aspect-ratio: 5/4)';
const CLIP = '/assets/hero-shony.mp4';
const CLIP_POSTER = '/assets/hero-shony-poster.webp';
// The clip only loads where it plays; phones and reduced-motion visitors see its first frame on the screen.
const PLAYS = '(min-width: 768px) and (prefers-reduced-motion: no-preference)';

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(PLAYS);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

export default function HeroBackdrop() {
  const plays = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PLAYS).matches,
    () => false,
  );

  // Art direction: <picture> picks the photo for the screen shape, next/image still sizes and converts both.
  const shared = { alt: '', sizes: '100vw', quality: 80, preload: true, fetchPriority: 'high' as const };
  const {
    props: { srcSet: wideSrcSet },
  } = getImageProps({ ...shared, src: '/assets/hero-tv-wide.webp', width: 1920, height: 1080 });
  const {
    props: { srcSet: tallSrcSet, ...tall },
  } = getImageProps({ ...shared, src: '/assets/hero-tv-tall.webp', width: 1106, height: 1422 });

  return (
    <div className={styles.backdrop}>
      <div className={styles.stage}>
        <picture>
          <source media={WIDE} srcSet={wideSrcSet} />
          <img {...tall} srcSet={tallSrcSet} alt="" className={styles.photo} />
        </picture>
        <div className={styles.screen}>
          <Image src={CLIP_POSTER} alt="Shony Dominic teaching, on the TV's screen" fill sizes="(min-width: 1024px) 20vw, 35vw" className={styles.media} />
          {plays && <video className={styles.media} src={CLIP} poster={CLIP_POSTER} autoPlay loop muted playsInline preload="auto" aria-hidden="true" />}
        </div>
      </div>
    </div>
  );
}
