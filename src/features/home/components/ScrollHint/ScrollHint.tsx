'use client';

import { useEffect, useState } from 'react';
import styles from './ScrollHint.module.css';

const START_DELAY_MS = 1500;
const HOLD_MS = 1100;

// One-shot "you can scroll" demonstration: after a short delay, scrolls down
// just far enough to reveal the full "Trusted by learners" section, holds so
// it can actually be read, then returns to the top — rather than a fixed
// pixel nudge or a purely decorative bouncing icon. Cancels the moment the
// visitor shows real scroll intent (wheel/touch/keyboard — not the 'scroll'
// events our own animation triggers).
const ScrollHint = () => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const cancel = () => {
      cancelled = true;
      setVisible(false);
    };
    window.addEventListener('wheel', cancel, { passive: true });
    window.addEventListener('touchstart', cancel, { passive: true });
    window.addEventListener('keydown', cancel);

    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    const timer = setTimeout(async () => {
      if (cancelled || window.scrollY > 10) return;
      const trustedBy = document.getElementById('trusted-by');
      if (trustedBy) {
        trustedBy.scrollIntoView({ behavior: 'smooth', block: 'end' });
      } else {
        window.scrollBy({ top: 200, behavior: 'smooth' });
      }
      await wait(HOLD_MS);
      if (cancelled) return;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      await wait(HOLD_MS);
      if (!cancelled) setVisible(false);
    }, START_DELAY_MS);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('touchstart', cancel);
      window.removeEventListener('keydown', cancel);
    };
  }, []);

  if (!visible) return null;

  return (
    <div className={styles.hint} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className={styles.arrow}>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 9l7 7 7-7" />
      </svg>
    </div>
  );
};

export default ScrollHint;
