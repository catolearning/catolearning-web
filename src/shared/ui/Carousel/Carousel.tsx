'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import cx from '@/shared/lib/cx';
import { IconChevronLeft, IconChevronRight, IconPause, IconPlay } from '@/shared/ui/icons';
import styles from './Carousel.module.css';

/** How long each step waits before the row moves on by one card (autoplay only). */
const STEP_MS = 4000;
/** After a touch or swipe, the row waits this long before moving again. */
const TOUCH_REST_MS = 8000;

/** Spread on the list that holds the cards (a `<ul>` or `<div>`): each of its children is one slide. */
export interface CarouselTrack {
  /** A callback ref, so it fits a <ul> or a <div> alike. */
  ref: (el: HTMLElement | null) => void;
  className: string;
}

interface CarouselProps {
  /** Names the row for screen readers ("Courses", "Test series"). */
  label: string;
  /** Moves on by itself, one card every 4s, looping. Off: still, moved only by ‹ › and swiping. */
  autoplay?: boolean;
  /** Autoplay waits while this is true (e.g. a card's window is open over the row). */
  hold?: boolean;
  /** Re-measured, and sent back to the start, when this changes (e.g. a filter). */
  resetKey?: unknown;
  /** Renders the list of cards with the track's ref and class. */
  children: (track: CarouselTrack) => ReactNode;
}

// One row of cards instead of a wrapping grid, on the home page. ‹ › show while the pointer is over
// it (or focus is inside) and move exactly one card, wrapping round at either end; phones swipe it
// (native scrolling with snap points). With `autoplay` it also moves on by itself, stopping under
// the pointer or focus, for a while after a touch, off screen or in a hidden tab, and never under
// reduced motion, and shows Pause / Play (WCAG 2.2.2). With too few cards to fill the row it's still.
export default function Carousel({ label, autoplay = false, hold = false, resetKey, children }: CarouselProps) {
  // The list element itself, from its callback ref (state, so the effects below follow it).
  const [track, setTrack] = useState<HTMLElement | null>(null);
  const [hovering, setHovering] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touchedAt, setTouchedAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [overflows, setOverflows] = useState(false);

  // One card's width plus the gap: the size of every step.
  const move = useCallback(
    (direction: 1 | -1) => {
      if (!track) return;
      const first = track.firstElementChild as HTMLElement | null;
      const step = first ? first.offsetWidth + parseFloat(getComputedStyle(track).columnGap || '0') : 0;
      const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
      const atStart = track.scrollLeft <= 4;
      // Past either end it wraps round, so the row never stops at a dead end.
      if (direction === 1 && atEnd) track.scrollTo({ left: 0, behavior: 'smooth' });
      else if (direction === -1 && atStart) track.scrollTo({ left: track.scrollWidth, behavior: 'smooth' });
      else track.scrollBy({ left: direction * step, behavior: 'smooth' });
    },
    [track]
  );

  // Whether there's more than fits (otherwise it stays still, with no buttons), kept up to date on resize.
  useEffect(() => {
    if (!track) return;
    const measure = () => setOverflows(track.scrollWidth > track.clientWidth + 4);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(track);
    return () => ro.disconnect();
  }, [track, resetKey]);

  // A new set of cards (a filter) starts from the first.
  useEffect(() => {
    track?.scrollTo({ left: 0 });
  }, [track, resetKey]);

  useEffect(() => {
    if (!autoplay || !track) return;
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { threshold: 0.4 });
    io.observe(track);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotion = () => setReducedMotion(motion.matches);
    onMotion();
    motion.addEventListener('change', onMotion);
    return () => {
      io.disconnect();
      motion.removeEventListener('change', onMotion);
    };
  }, [autoplay, track]);

  const running = autoplay && overflows && onScreen && !reducedMotion && !paused && !hold && !hovering && !focused;

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      if (document.hidden || Date.now() - touchedAt < TOUCH_REST_MS) return;
      move(1);
    }, STEP_MS);
    return () => clearInterval(id);
  }, [running, touchedAt, move]);

  return (
    <div className={styles.carousel}>
      <div
        className={cx(styles.viewport, overflows && styles.movable)}
        role="region"
        // Product cards inside become shelf cards on phones (ProductCard trims them to fit).
        data-card-shelf=""
        aria-roledescription="carousel"
        aria-label={label}
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        // Keyboard focus holds the row; a tap or click leaves focus on a card without meaning to stop it.
        onFocus={(e) => setFocused(e.target.matches(':focus-visible'))}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setFocused(false)}
        onTouchStart={() => setTouchedAt(Date.now())}
      >
        {children({ ref: setTrack, className: styles.track })}
        {overflows && (
          <>
            <button type="button" className={cx(styles.arrow, styles.previous)} onClick={() => move(-1)} aria-label="Previous">
              <IconChevronLeft />
            </button>
            <button type="button" className={cx(styles.arrow, styles.next)} onClick={() => move(1)} aria-label="Next">
              <IconChevronRight />
            </button>
          </>
        )}
      </div>
      {autoplay && overflows && !reducedMotion && (
        <button type="button" className={styles.pause} onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
          {paused ? <IconPlay className={styles.pauseIcon} /> : <IconPause className={styles.pauseIcon} />}
          {paused ? 'Play' : 'Pause'}
          <span className="sr-only">{` the moving ${label.toLowerCase()} row`}</span>
        </button>
      )}
    </div>
  );
}
