'use client';

import { useEffect, useRef, useState } from 'react';
import LessonEmbed from '@/shared/ui/LessonEmbed';
import cx from '@/shared/lib/cx';
import type { Lesson, LessonPosition } from '@/features/courses';
import Watermark from '../Watermark';
import styles from './LessonPlayer.module.css';

// Video for the selected lesson, titled with its "module.submodule.lesson"
// position, plus the mark-complete toggle.
interface LessonPlayerProps {
  lesson: Lesson & LessonPosition;
  completed: boolean;
  isSaving?: boolean;
  onMarkComplete: () => void;
}

export default function LessonPlayer({ lesson, completed, isSaving = false, onMarkComplete }: LessonPlayerProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  // The player's own fullscreen would leave the watermark behind, so where
  // the browser can, we fullscreen the frame (video + watermark) instead.
  // iPhone Safari can't, and keeps the player's own button.
  const [canFullscreenFrame, setCanFullscreenFrame] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    setCanFullscreenFrame(document.fullscreenEnabled && typeof frameRef.current?.requestFullscreen === 'function');
    const onChange = () => setIsFullscreen(document.fullscreenElement === frameRef.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = () => (isFullscreen ? document.exitFullscreen() : frameRef.current?.requestFullscreen());

  return (
    <div>
      <div ref={frameRef} className={styles.frame}>
        <LessonEmbed className={styles.embed} lessonUrl={lesson.lessonUrl} allowFullscreen={!canFullscreenFrame} />
        <Watermark />
      </div>
      <div className={styles.bar}>
        <p className={styles.title}>
          {lesson.module}.{lesson.submodule}.{lesson.lesson} {lesson.lessonTitle}
        </p>
        <div className={styles.actions}>
          {canFullscreenFrame && (
            <button type="button" onClick={toggleFullscreen} className={styles.fullscreen}>
              {isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            </button>
          )}
          <button type="button" onClick={onMarkComplete} disabled={completed || isSaving} className={cx(styles.complete, completed && styles.completed)}>
            {completed ? 'Completed' : 'Mark Complete'}
          </button>
        </div>
      </div>
    </div>
  );
}
