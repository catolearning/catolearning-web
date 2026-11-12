'use client';

import Image, { getImageProps } from 'next/image';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import cx from '@/shared/lib/cx';
import CourseChips from '../CourseChips';
import styles from './HeroBackdrop.module.css';

// The background is a photo of a silver laptop; Shony Dominic's clip plays on its screen as a
// separate video, placed over the screen in percentages of the photo so it stays there at any size.
// Two versions of the photo: the original (portrait) for phones and tablets, and one with only the
// plain wall and table extended sideways for wide screens, so the laptop isn't blown up and cropped.
// New footage or photos get new file names: browsers and the image optimiser cache these by URL.
const WIDE = '(min-width: 1024px) and (min-aspect-ratio: 5/4)';
// Visitors who ask for less motion see each screen's first frame instead of its video.
const PLAYS = '(prefers-reduced-motion: no-preference)';
const STILL = '(prefers-reduced-motion: reduce)';
// What the laptop shows: Shony teaching, then the site itself, step by step. The site clips are the
// same screen recordings "How it works" plays (public/assets/how-it-works, 1280x720 like the display);
// re-record them when those pages change.
const SCREENS = [
  { title: 'Shony Dominic, live', video: '/assets/hero-shony-hd.mp4', poster: '/assets/hero-shony-hd-poster.webp', alt: 'Shony Dominic teaching a hall of students' },
  { title: 'Find your course', video: '/assets/how-it-works/find.mp4', poster: '/assets/how-it-works/find.webp', alt: 'Browsing the course list on CatoLearning' },
  { title: 'Try it, then enroll', video: '/assets/how-it-works/enroll.mp4', poster: '/assets/how-it-works/enroll.webp', alt: 'Opening a course page and enrolling' },
  { title: 'Learn at your pace', video: '/assets/how-it-works/learn.mp4', poster: '/assets/how-it-works/learn.webp', alt: 'Watching a lesson in the course player' },
];
// The display dips to black for a moment between screens.
const SWITCH_MS = 360;
// Wide screens with a mouse: the laptop leans a little toward the pointer (a few degrees at most).
const TILTS = '(pointer: fine) and (min-width: 1024px) and (min-aspect-ratio: 5/4) and (prefers-reduced-motion: no-preference)';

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
  // The photo shows as soon as it loads; what sits on the laptop waits until then (ready): the display
  // wakes, and only then does the first clip start downloading, so the photo gets the bandwidth first.
  const [ready, setReady] = useState(false);
  const [screen, setScreen] = useState(0);
  const [switching, setSwitching] = useState(false);
  // The laptop plays through its screens by itself, each moving on when its clip ends, until the
  // visitor picks one: from then on it stays on their choice (looping) and announces changes.
  const [manual, setManual] = useState(false);
  const timers = useRef<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);
  const current = SCREENS[screen];

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // The tilt: the pointer's position over the hero, from -1 to 1 each way, set as CSS variables
  // once a frame (no re-render); the CSS turns them into a small rotation.
  useEffect(() => {
    const el = stage.current;
    const area = el?.parentElement;
    if (!el || !area || !window.matchMedia(TILTS).matches) return;
    let frame = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = area.getBoundingClientRect();
        const inside = e.clientY >= r.top && e.clientY <= r.bottom;
        el.style.setProperty('--tx', inside ? String(((e.clientX - r.left) / r.width) * 2 - 1) : '0');
        el.style.setProperty('--ty', inside ? String(((e.clientY - r.top) / r.height) * 2 - 1) : '0');
      });
    };
    const reset = () => {
      el.style.setProperty('--tx', '0');
      el.style.setProperty('--ty', '0');
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', reset);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', reset);
    };
  }, []);

  const choose = (to: number) => {
    setManual(true);
    show(to);
  };

  const show = (to: number) => {
    if (to === screen) return;
    if (still) return setScreen(to);
    setSwitching(true);
    timers.current.push(
      window.setTimeout(() => setScreen(to), SWITCH_MS / 2),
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
      <div ref={stage} className={cx(styles.stage, ready && styles.ready)}>
        <picture>
          <source media={WIDE} srcSet={wideSrcSet} />
          {/* A cached photo can finish loading before this code runs, so the ref checks too. */}
          <img
            {...tall}
            srcSet={tallSrcSet}
            alt=""
            className={styles.photo}
            ref={(img) => {
              if (img?.complete && img.naturalWidth) setReady(true);
            }}
            onLoad={() => setReady(true)}
            onError={() => setReady(true)}
          />
        </picture>

        <div className={styles.screen}>
          {/* Wakes once the laptop is in place. Only the screen showing is mounted, so each clip
              downloads only when it's chosen; keyed, so a new one starts from its beginning. */}
          <div className={styles.picture}>
            <div key={screen} className={styles.slide}>
              <Image src={current.poster} alt={current.alt} fill sizes="(min-width: 1024px) 32vw, 55vw" className={styles.media} />
              {plays && ready && (
                <video
                  className={styles.media}
                  src={current.video}
                  poster={current.poster}
                  autoPlay
                  loop={manual}
                  onEnded={() => show((screen + 1) % SCREENS.length)}
                  muted
                  playsInline
                  preload="auto"
                  aria-hidden="true"
                />
              )}
            </div>
          </div>
          <span className={cx(styles.blank, switching && styles.blankOn)} aria-hidden="true" />
        </div>

        {/* A dot per screen, what's showing, and Next. */}
        <div className={styles.controls}>
          <div className={styles.dots}>
            {SCREENS.map((item, i) => (
              <button
                key={item.title}
                type="button"
                className={styles.dot}
                onClick={() => choose(i)}
                aria-label={`Show: ${item.title}`}
                aria-current={i === screen}
              />
            ))}
          </div>
          {/* Announced only when the visitor changes it, not every time it moves on by itself. */}
          <span className={styles.title} aria-live={manual ? 'polite' : 'off'}>
            {current.title}
          </span>
          <button type="button" className={styles.next} onClick={() => choose((screen + 1) % SCREENS.length)}>
            Next <span aria-hidden="true">→</span>
          </button>
        </div>

        {/* The open courses, standing on the table beside (wide screens) or in front of (phones) the laptop. */}
        <div className={styles.table}>
          <CourseChips />
        </div>
      </div>
    </div>
  );
}
