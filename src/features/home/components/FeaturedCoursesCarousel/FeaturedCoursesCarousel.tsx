'use client';

import { useEffect, useState } from 'react';
import CourseCard from '@/features/courses/components/CourseCard';
import cx from '@/shared/lib/cx';
import type { Course } from '@/features/courses/types';
import styles from './FeaturedCoursesCarousel.module.css';

const STEP_INTERVAL_MS = 2200;
const TRANSITION_MS = 450;

// Fixed slot height for the mobile (vertical) track — CourseCard's mobile
// row is ~140px tall (9rem thumbnail + up to 2 title lines + educator +
// rating + price), so 9.5rem (152px) leaves a little headroom. A translateY
// step needs an exact distance, unlike natural block stacking.
const MOBILE_SLOT_REM = 9.5;
const MOBILE_GAP_REM = 0.25;
const MOBILE_VISIBLE_COUNT = 3;
const MOBILE_STEP_REM = MOBILE_SLOT_REM + MOBILE_GAP_REM;
const MOBILE_CONTAINER_REM = MOBILE_VISIBLE_COUNT * MOBILE_SLOT_REM + (MOBILE_VISIBLE_COUNT - 1) * MOBILE_GAP_REM;

// Auto-rotating strip: every few seconds the first card slides out (left
// on desktop, up on mobile) while the rest shift over and a clone of that
// same first card slides in at the tail — the instant the slide finishes,
// the track snaps back to rest (transition switched off) at the same
// moment the underlying order rotates by one, so the snap is invisible.
// Same duplicate-feeds-the-next-slot idea the marquee rows use, just
// stepped (pause, then one slide) instead of continuously scrolling. Both
// tracks below share the same rotation state — only one is ever visible
// at a time (CSS breakpoint), so they always show the same current order.
const FeaturedCoursesCarousel = ({ courses }: { courses: Course[] }) => {
  const [order, setOrder] = useState(courses);
  const [isSliding, setIsSliding] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused || isSliding || order.length < 2) return;
    const id = setTimeout(() => setIsSliding(true), STEP_INTERVAL_MS);
    return () => clearTimeout(id);
  }, [order, isPaused, isSliding]);

  useEffect(() => {
    if (!isSliding) return;
    const id = setTimeout(() => {
      setOrder((prev) => [...prev.slice(1), prev[0]]);
      setIsSliding(false);
    }, TRANSITION_MS);
    return () => clearTimeout(id);
  }, [isSliding]);

  if (order.length < 2) return null;

  const track = [...order, order[0]];
  const pauseHandlers = { onMouseEnter: () => setIsPaused(true), onMouseLeave: () => setIsPaused(false) };

  return (
    <>
      {/* Mobile: same rotate-in-place technique as desktop, just vertical
          — the top card slides up and out while a clone of it slides in
          at the bottom, instead of sliding sideways. */}
      <div className={styles.mobile} style={{ height: `${MOBILE_CONTAINER_REM}rem` }} {...pauseHandlers}>
        <div
          className={cx(styles.mobileTrack, isSliding && styles.sliding)}
          style={{
            transitionDuration: isSliding ? `${TRANSITION_MS}ms` : '0ms',
            transform: isSliding ? `translateY(-${MOBILE_STEP_REM}rem)` : 'none',
          }}
        >
          {track.map((course, i) => (
            <div
              key={`${course._id}-${i}-m`}
              className={styles.mobileSlot}
              style={{ height: `${MOBILE_SLOT_REM}rem` }}
              aria-hidden={i === track.length - 1 || undefined}
            >
              <CourseCard course={course} />
            </div>
          ))}
        </div>
      </div>

      {/* 640px and up — the auto-rotating sideways carousel. */}
      <div className={styles.desktop} {...pauseHandlers}>
        <div
          className={cx(styles.desktopTrack, isSliding && styles.sliding)}
          style={{
            transitionDuration: isSliding ? `${TRANSITION_MS}ms` : '0ms',
            transform: isSliding ? 'translateX(-19rem)' : 'none',
          }}
        >
          {track.map((course, i) => (
            <div key={`${course._id}-${i}`} className={styles.desktopSlot} aria-hidden={i === track.length - 1 || undefined}>
              <CourseCard course={course} />
            </div>
          ))}
        </div>
      </div>
    </>
  );
};

export default FeaturedCoursesCarousel;
