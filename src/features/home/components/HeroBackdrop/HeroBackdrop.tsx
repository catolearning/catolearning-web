'use client';

import Image, { getImageProps } from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useCourses } from '@/features/courses';
import cx from '@/shared/lib/cx';
import styles from './HeroBackdrop.module.css';

// The background is a photo of a retro red TV; Shony Dominic's clip plays on its screen as a
// separate video, placed over the screen in percentages of the photo so it stays there at any size.
// Two versions of the photo: the original (portrait) for phones and tablets, and one with only the
// plain wall and table extended sideways for wide screens, so the TV isn't blown up and cropped.
// New footage or photos get new file names: browsers and the image optimiser cache these by URL.
const WIDE = '(min-width: 1024px) and (min-aspect-ratio: 5/4)';
const CLIP = '/assets/hero-shony.mp4';
const CLIP_POSTER = '/assets/hero-shony-poster.webp';
// The clip plays everywhere (it's 0.7 MB); visitors who ask for less motion see its first frame instead.
const PLAYS = '(prefers-reduced-motion: no-preference)';
const STILL = '(prefers-reduced-motion: reduce)';
// The other channels are real published courses: the screen shows the course and opens its page.
const COURSE_CHANNELS = 4;
// Static fills the screen for a moment while the channel changes.
const SWITCH_MS = 420;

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
  const { data: courses } = useCourses({ publishedOnly: true });
  const courseChannels = (courses ?? []).filter((course) => course.isPublished).slice(0, COURSE_CHANNELS);
  const channelCount = 1 + courseChannels.length;

  // The TV photo shows as soon as it loads; what sits on the TV waits until then (tvReady): the screen
  // switches on, and only then does Shony's clip start downloading, so the photo gets the bandwidth first.
  const [tvReady, setTvReady] = useState(false);
  const [channel, setChannel] = useState(0);
  const [switching, setSwitching] = useState(false);
  const [switched, setSwitched] = useState(false);
  const timers = useRef<number[]>([]);
  const video = useRef<HTMLVideoElement>(null);
  const course = channel > 0 ? courseChannels[channel - 1] : undefined;

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  // Shony's clip only runs while its channel is on.
  useEffect(() => {
    if (channel === 0) video.current?.play().catch(() => {});
    else video.current?.pause();
  }, [channel]);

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
  } = getImageProps({ ...shared, src: '/assets/hero-tv-wide.webp', width: 1920, height: 1080 });
  const {
    props: { srcSet: tallSrcSet, ...tall },
  } = getImageProps({ ...shared, src: '/assets/hero-tv-tall.webp', width: 1106, height: 1422 });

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
          {/* Switches on like an old set once the TV is in place. */}
          <div className={styles.picture}>
            <div className={styles.channel} hidden={channel !== 0}>
              <Image src={CLIP_POSTER} alt="Shony Dominic teaching, on the TV's screen" fill sizes="(min-width: 1024px) 20vw, 35vw" className={styles.media} />
              {plays && tvReady && <video ref={video} className={styles.media} src={CLIP} poster={CLIP_POSTER} autoPlay loop muted playsInline preload="auto" aria-hidden="true" />}
            </div>
            {course && (
              <Link href={`/course/${course.slug}`} className={styles.channel} aria-label={`Open the course ${course.courseTitle}`}>
                <Image src={course.courseThumbnail} alt="" fill sizes="(min-width: 1024px) 20vw, 35vw" className={styles.letterbox} />
              </Link>
            )}
          </div>
          <span className={cx(styles.static, switching && styles.staticOn)} aria-hidden="true" />
          {/* The set's on-screen display: the channel and what's on, fading after a moment. */}
          {/* The first one waits for the power-on to finish. */}
          {tvReady && (
            <span key={channel} className={cx(styles.osd, !switched && styles.osdIntro)} aria-live="polite">
              <span className={styles.osdNumber}>CH {channel + 1}</span>
              <span className={styles.osdTitle}>{course ? course.courseTitle : 'Live session'}</span>
            </span>
          )}
        </div>

        {channelCount > 1 && (
          <>
            <button type="button" className={styles.dial} onClick={nextChannel} aria-label="Next channel" title="Next channel" />
            <button type="button" className={styles.hint} onClick={nextChannel}>
              Change channel <span aria-hidden="true">↻</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
