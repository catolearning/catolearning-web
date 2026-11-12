'use client';

import Image, { getImageProps } from 'next/image';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import cx from '@/shared/lib/cx';
import styles from './HeroBackdrop.module.css';

// The background is a photo of a silver laptop; Shony Dominic's clip plays on its screen as a
// separate video, placed over the screen in percentages of the photo so it stays there at any size.
// Two versions of the photo: the original (portrait) for phones and tablets, and one with only the
// plain wall and table extended sideways for wide screens, so the laptop isn't blown up and cropped.
// New footage or photos get new file names: browsers and the image optimiser cache these by URL.
const WIDE = '(min-width: 1024px) and (min-aspect-ratio: 5/4)';
// Visitors who ask for less motion see each channel's first frame instead of its video.
const PLAYS = '(prefers-reduced-motion: no-preference)';
const STILL = '(prefers-reduced-motion: reduce)';
// What the laptop shows: Shony teaching, then the site itself, step by step. The site clips are the
// same screen recordings "How it works" plays (public/assets/how-it-works, 1280x720 like the display);
// re-record them when those pages change.
const CHANNELS = [
  { title: 'Live session', video: '/assets/hero-shony-hd.mp4', poster: '/assets/hero-shony-hd-poster.webp', alt: 'Shony Dominic teaching a hall of students' },
  { title: 'Find your course', video: '/assets/how-it-works/find.mp4', poster: '/assets/how-it-works/find.webp', alt: 'Browsing the course list on CatoLearning' },
  { title: 'Try it, then enroll', video: '/assets/how-it-works/enroll.mp4', poster: '/assets/how-it-works/enroll.webp', alt: 'Opening a course page and enrolling' },
  { title: 'Learn at your pace', video: '/assets/how-it-works/learn.mp4', poster: '/assets/how-it-works/learn.webp', alt: 'Watching a lesson in the course player' },
];
// The screen dips to black for a moment while the channel changes.
const SWITCH_MS = 360;

const useMedia = (query: string) =>
  useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );

export default function HeroBackdrop() {
  const plays = useMedia(PLAYS);
  const still = useMedia(STILL);
  const channelCount = CHANNELS.length;

  // The photo shows as soon as it loads; what sits on the laptop waits until then (tvReady): the screen
  // switches on, and only then does the first clip start downloading, so the photo gets the bandwidth first.
  const [tvReady, setTvReady] = useState(false);
  const [channel, setChannel] = useState(0);
  const [switching, setSwitching] = useState(false);
  const [switched, setSwitched] = useState(false);
  const timers = useRef<number[]>([]);
  const current = CHANNELS[channel];

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const nextChannel = () => {
    const to = (channel + 1) % channelCount;
    setSwitched(true);
    if (still) return setChannel(to);
    setSwitching(true);
    timers.current.push(
      window.setTimeout(() => setChannel(to), SWITCH_MS / 2),
      window.setTimeout(() => setSwitching(false), SWITCH_MS),
    );
  };

  // Art direction: <picture> picks the photo for the screen shape, next/image still sizes and converts both.
  const shared = { alt: '', sizes: '100vw', quality: 80, preload: true, fetchPriority: 'high' as const };
  const {
    props: { srcSet: wideSrcSet },
  } = getImageProps({ ...shared, src: '/assets/hero-laptop-wide.webp', width: 1920, height: 1080 });
  const {
    props: { srcSet: tallSrcSet, ...tall },
  } = getImageProps({ ...shared, src: '/assets/hero-laptop-tall.webp', width: 1106, height: 1422 });

  return (
    <div className={styles.backdrop}>
      <div className={cx(styles.stage, tvReady && styles.ready)}>
        <picture>
          <source media={WIDE} srcSet={wideSrcSet} />
          {/* A cached photo can finish loading before this code runs, so the ref checks too. */}
          <img
            {...tall}
            srcSet={tallSrcSet}
            alt=""
            className={styles.photo}
            ref={(img) => {
              if (img?.complete && img.naturalWidth) setTvReady(true);
            }}
            onLoad={() => setTvReady(true)}
            onError={() => setTvReady(true)}
          />
        </picture>

        <div className={styles.screen}>
          {/* Switches on once the laptop is in place. Only the channel on screen is mounted, so each
              clip downloads only when it's chosen; keyed, so a new channel starts from its beginning. */}
          <div className={styles.picture}>
            <div key={channel} className={styles.channel}>
              <Image src={current.poster} alt={current.alt} fill sizes="(min-width: 1024px) 32vw, 55vw" className={styles.media} />
              {plays && tvReady && (
                <video className={styles.media} src={current.video} poster={current.poster} autoPlay loop muted playsInline preload="auto" aria-hidden="true" />
              )}
            </div>
          </div>
          <span className={cx(styles.blank, switching && styles.blankOn)} aria-hidden="true" />
          {/* The set's on-screen display: the channel and what's on, fading after a moment. */}
          {/* The first one waits for the power-on to finish. */}
          {tvReady && (
            <span key={channel} className={cx(styles.osd, !switched && styles.osdIntro)} aria-live="polite">
              <span className={styles.osdNumber}>CH {channel + 1}</span>
              <span className={styles.osdTitle}>{current.title}</span>
            </span>
          )}
        </div>

        <button type="button" className={styles.hint} onClick={nextChannel}>
          Change channel <span aria-hidden="true">↻</span>
        </button>
      </div>
    </div>
  );
}
