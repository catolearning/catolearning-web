'use client';

import { useEffect, useState } from 'react';
import cx from '@/shared/lib/cx';
import styles from './ScrollHint.module.css';

// The hero fills the screen, so nothing else shows there's more below it: a small bobbing arrow at the
// bottom does, and fades away once the visitor starts scrolling. Clicking it scrolls to the next section.
export default function ScrollHint() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const next = () => {
    const smooth = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
    document.getElementById('hero')?.nextElementSibling?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
  };

  return (
    <button type="button" className={cx(styles.hint, scrolled && styles.gone)} onClick={next} aria-label="Scroll to see more" tabIndex={scrolled ? -1 : 0}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </button>
  );
}
