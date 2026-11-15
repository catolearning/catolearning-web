'use client';

import Image, { getImageProps } from 'next/image';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import cx from '@/shared/lib/cx';
import { IconPause, IconPlay } from '@/shared/ui/icons';
import styles from './HeroBackdrop.module.css';

// The background is a photo of a silver laptop; Shony Dominic's clip plays on its screen as a
// separate video, placed over the screen in percentages of the photo so it stays there at any size.
// Two versions of the photo: the original (portrait, with extra table added at the bottom) for phones and tablets, and one with only the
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
  { title: 'Look inside, then enroll', video: '/assets/how-it-works/enroll.mp4', poster: '/assets/how-it-works/enroll.webp', alt: 'Opening a course page and enrolling' },
  { title: 'Learn at your pace', video: '/assets/how-it-works/learn.mp4', poster: '/assets/how-it-works/learn.webp', alt: 'Watching the Finance Commission lesson in the course player' },
  { title: 'Practice mock tests', video: '/assets/how-it-works/practise.mp4', poster: '/assets/how-it-works/practise.webp', alt: 'Opening a test series and answering questions on the exam screen' },
];
// A horizontal drag this far across the screen counts as a swipe to the next or previous screen.
const SWIPE_PX = 40;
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
  // Which way the last change went, so the new screen slides in from that side; null before any change.
  const [direction, setDirection] = useState<'next' | 'prev' | null>(null);
  // The visitor can pause the video (it plays by itself, so it must be pausable); paused, nothing moves on.
  const [paused, setPaused] = useState(false);
  const video = useRef<HTMLVideoElement | null>(null);
  const swipeFrom = useRef<number | null>(null);
  // The laptop plays through its screens by itself, each moving on when its clip ends, until the
  // visitor picks one: from then on it stays on their choice (looping) and announces changes.
  const [manual, setManual] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const current = SCREENS[screen];

  // Pausing (or a new screen while paused) holds the video; playing again resumes it.
  useEffect(() => {
    if (paused) video.current?.pause();
    else video.current?.play().catch(() => {});
  }, [paused, screen]);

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

  const show = (to: number, dir: 'next' | 'prev' = to > screen ? 'next' : 'prev') => {
    if (to === screen) return;
    setDirection(dir);
    setScreen(to);
  };

  // The visitor's own choice: it stays on what they picked from then on.
  const choose = (to: number, dir?: 'next' | 'prev') => {
    setManual(true);
    show(to, dir);
  };
  const next = () => choose((screen + 1) % SCREENS.length, 'next');
  const previous = () => choose((screen - 1 + SCREENS.length) % SCREENS.length, 'prev');

  // Art direction: <picture> picks the photo for the screen shape, next/image still sizes and converts both.
  const shared = { alt: '', sizes: '100vw', quality: 80, preload: true, fetchPriority: 'high' as const };
  const {
    props: { srcSet: wideSrcSet },
  } = getImageProps({ ...shared, src: '/assets/hero-laptop-wide.webp', width: 1920, height: 1080 });
  const {
    props: { srcSet: tallSrcSet, ...tall },
  } = getImageProps({ ...shared, src: '/assets/hero-laptop-tall-2.webp', width: 1106, height: 1872 });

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

        {/* A soft pool of light on the wall behind the laptop. */}
        <span className={styles.glow} aria-hidden="true" />

        {/* Swipe sideways on the screen (phones) to change what it shows. */}
        <div
          className={styles.screen}
          onPointerDown={(e) => {
            swipeFrom.current = e.clientX;
          }}
          onPointerUp={(e) => {
            const from = swipeFrom.current;
            swipeFrom.current = null;
            if (from === null) return;
            if (e.clientX - from < -SWIPE_PX) next();
            else if (e.clientX - from > SWIPE_PX) previous();
          }}
        >
          {/* Wakes once the laptop is in place. Only the screen showing is mounted, so each clip
              downloads only when it's chosen; keyed, so a new one starts from its beginning. */}
          <div className={styles.picture}>
            <div key={screen} className={cx(styles.slide, direction && !still && (direction === 'next' ? styles.fromRight : styles.fromLeft))}>
              <Image src={current.poster} alt={current.alt} fill sizes="(min-width: 1024px) 32vw, 55vw" className={styles.media} />
              {plays && ready && (
                <video
                  ref={video}
                  className={styles.media}
                  src={current.video}
                  poster={current.poster}
                  autoPlay
                  loop={manual}
                  onEnded={() => show((screen + 1) % SCREENS.length, 'next')}
                  muted
                  playsInline
                  preload="auto"
                  aria-hidden="true"
                />
              )}
            </div>
          </div>
        </div>

        {/* A dot per screen, what's showing, pause, and Next. */}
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
          <button type="button" className={styles.pause} onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Play the video' : 'Pause the video'}>
            {paused ? <IconPlay className={styles.pauseIcon} /> : <IconPause className={styles.pauseIcon} />}
          </button>
          <button type="button" className={styles.next} onClick={next}>
            Next <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </div>
  );
}
