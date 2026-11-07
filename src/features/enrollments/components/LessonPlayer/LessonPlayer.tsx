'use client';

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import cx from '@/shared/lib/cx';
import LessonEmbed, { type EmbedControls } from '@/shared/ui/LessonEmbed';
import Watermark from '../Watermark';
import styles from './LessonPlayer.module.css';

/**
 * The player's own fullscreen would leave the watermark (and the Up next
 * card) behind, so where the browser can, the frame around them goes
 * fullscreen instead. iPhone Safari can't, and keeps the player's own button.
 */
export function useFrameFullscreen() {
  const frameRef = useRef<HTMLDivElement>(null);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    setCanFullscreen(document.fullscreenEnabled && typeof frameRef.current?.requestFullscreen === 'function');
    const onChange = () => setIsFullscreen(document.fullscreenElement === frameRef.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggle = () => (isFullscreen ? document.exitFullscreen() : frameRef.current?.requestFullscreen());
  return { frameRef, canFullscreen, isFullscreen, toggle };
}

interface LessonPlayerProps {
  lessonUrl: string;
  frameRef: RefObject<HTMLDivElement | null>;
  canFullscreen: boolean;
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
export default function LessonPlayer({ lessonUrl, frameRef, canFullscreen, startAt, autoplay, controlsRef, onTimeUpdate, onEnded, overlay, className }: LessonPlayerProps) {
  return (
    <div ref={frameRef} className={cx(styles.frame, className)}>
      <LessonEmbed
        className={styles.embed}
        lessonUrl={lessonUrl}
        allowFullscreen={!canFullscreen}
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
