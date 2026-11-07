'use client';

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import cx from '@/shared/lib/cx';
import LessonEmbed, { type EmbedControls } from '@/shared/ui/LessonEmbed';
import Watermark from '../Watermark';
import styles from './LessonPlayer.module.css';

/**
 * Fullscreen, YouTube style, from the video player's own expand button: on
 * phones and tablets it also turns the screen to landscape.
 *
 * The player's own fullscreen would show the video alone, without the
 * watermark (and the Up next card), and once it has used the tap, this page
 * may not take the fullscreen over (browsers allow one fullscreen per tap).
 * So an invisible button sits exactly over the player's expand icon and
 * fullscreens the frame around video and watermark instead. iPhone Safari
 * has no page fullscreen: there the player's own (native) fullscreen applies.
 */
export function useFrameFullscreen() {
  const frameRef = useRef<HTMLDivElement>(null);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    setCanFullscreen(document.fullscreenEnabled && typeof frameRef.current?.requestFullscreen === 'function');
    const onChange = () => {
      const element = document.fullscreenElement;
      setIsFullscreen(Boolean(element) && element === frameRef.current);
      // In fullscreen by any route (even the player's own), phones go sideways.
      if (element && isTouch()) orientation()?.lock?.('landscape').catch(() => {});
      if (!element) orientation()?.unlock?.();
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggle = () => (document.fullscreenElement ? exitAll() : frameRef.current?.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}));
  return { frameRef, canFullscreen, isFullscreen, toggle, exit: exitAll };
}

type LockableOrientation = ScreenOrientation & { lock?: (to: string) => Promise<void>; unlock?: () => void };
const orientation = () => (typeof screen !== 'undefined' ? (screen.orientation as LockableOrientation | undefined) : undefined);
const isTouch = () => window.matchMedia('(pointer: coarse)').matches;

/** Leaves fullscreen completely. */
async function exitAll() {
  for (let i = 0; i < 3 && document.fullscreenElement; i += 1) await document.exitFullscreen().catch(() => {});
}

interface LessonPlayerProps {
  lessonUrl: string;
  frameRef: RefObject<HTMLDivElement | null>;
  /** Where the page can fullscreen the frame: the expand icon is taken over. */
  canFullscreen: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  startAt?: number;
  autoplay?: boolean;
  controlsRef: RefObject<EmbedControls | null>;
  onTimeUpdate: (seconds: number, duration: number) => void;
  onEnded: () => void;
  /** Shown over the video (the Up next card). */
  overlay?: ReactNode;
  className?: string;
}

// The video with the student's watermark over it. It's what goes fullscreen.
export default function LessonPlayer({ lessonUrl, frameRef, canFullscreen, isFullscreen, onToggleFullscreen, startAt, autoplay, controlsRef, onTimeUpdate, onEnded, overlay, className }: LessonPlayerProps) {
  return (
    <div ref={frameRef} className={cx(styles.frame, className)}>
      <LessonEmbed
        className={styles.embed}
        lessonUrl={lessonUrl}
        startAt={startAt}
        autoplay={autoplay}
        controlsRef={controlsRef}
        onTimeUpdate={onTimeUpdate}
        onEnded={onEnded}
      />
      <Watermark />
      {canFullscreen && (
        <button
          type="button"
          className={styles.expand}
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? 'Exit full screen' : 'Full screen'}
          title={isFullscreen ? 'Exit full screen' : 'Full screen'}
        />
      )}
      {overlay}
    </div>
  );
}
