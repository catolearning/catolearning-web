'use client';

import { useEffect, type ReactNode, type RefObject } from 'react';
import cx from '@/shared/lib/cx';
import LessonEmbed, { type EmbedControls } from '@/shared/ui/LessonEmbed';
import Watermark from '../Watermark';
import styles from './LessonPlayer.module.css';

type LockableOrientation = ScreenOrientation & { lock?: (to: string) => Promise<void>; unlock?: () => void };

/**
 * Fullscreen is the video player's own (Bunny's expand button). On phones
 * and tablets this turns the screen to landscape while it lasts, YouTube
 * style. Locking needs no tap of its own, only a document in fullscreen.
 * iPhone has no lock; its native fullscreen turns as the phone does.
 */
export function useLandscapeInFullscreen() {
  useEffect(() => {
    const touch = window.matchMedia('(pointer: coarse)');
    const orientation = screen.orientation as LockableOrientation | undefined;
    const onChange = () => {
      if (document.fullscreenElement && touch.matches) orientation?.lock?.('landscape').catch(() => {});
      else if (!document.fullscreenElement) orientation?.unlock?.();
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
}

interface LessonPlayerProps {
  lessonUrl: string;
  startAt?: number;
  autoplay?: boolean;
  controlsRef: RefObject<EmbedControls | null>;
  onTimeUpdate: (seconds: number, duration: number) => void;
  onEnded: () => void;
  /** Shown over the video (the Up next card). */
  overlay?: ReactNode;
  className?: string;
}

// The video with the student's watermark over it. The watermark is on this
// page, so it isn't shown inside the player's own fullscreen.
export default function LessonPlayer({ lessonUrl, startAt, autoplay, controlsRef, onTimeUpdate, onEnded, overlay, className }: LessonPlayerProps) {
  useLandscapeInFullscreen();
  return (
    <div className={cx(styles.frame, className)}>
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
      {overlay}
    </div>
  );
}
