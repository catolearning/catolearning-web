'use client';

import { useEffect, useState } from 'react';
import type { OutlineLesson } from '@/features/enrollments/lib/courseOutline';
import { IconPlay } from '@/shared/ui/icons';
import styles from './UpNext.module.css';

const COUNTDOWN_SECONDS = 5;

interface UpNextProps {
  /** null after the course's last lesson. */
  next: OutlineLesson | null;
  autoplay: boolean;
  onPlayNext: () => void;
  onReplay: () => void;
}

// Over the video when a lesson ends: the next lesson, counting down to it
// when autoplay is on (Cancel stops the countdown), or the end of the course.
export default function UpNext({ next, autoplay, onPlayNext, onReplay }: UpNextProps) {
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);
  const [cancelled, setCancelled] = useState(false);
  const counting = Boolean(next) && autoplay && !cancelled;

  useEffect(() => {
    if (!counting) return;
    const timer = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(timer);
  }, [counting]);

  useEffect(() => {
    if (counting && secondsLeft <= 0) onPlayNext();
  }, [counting, secondsLeft, onPlayNext]);

  if (!next) {
    return (
      <div className={styles.overlay}>
        <p className={styles.kicker}>That was the last lesson</p>
        <p className={styles.title}>You&apos;ve reached the end of the course</p>
        <div className={styles.actions}>
          <button type="button" className={styles.secondary} onClick={onReplay}>
            Watch again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.overlay} role="status">
      <p className={styles.kicker}>{counting ? `Up next in ${Math.max(secondsLeft, 0)}` : 'Up next'}</p>
      <p className={styles.title}>
        {next.number}. {next.lessonTitle}
      </p>
      {counting && (
        <div className={styles.countdown} aria-hidden="true">
          <span className={styles.countdownFill} />
        </div>
      )}
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={onPlayNext}>
          <IconPlay className={styles.playIcon} />
          {counting ? 'Play now' : 'Play next lesson'}
        </button>
        {counting ? (
          <button type="button" className={styles.secondary} onClick={() => setCancelled(true)}>
            Cancel
          </button>
        ) : (
          <button type="button" className={styles.secondary} onClick={onReplay}>
            Watch again
          </button>
        )}
      </div>
    </div>
  );
}
