'use client';

import { useEffect, useRef, useState } from 'react';

// Tracks whether `ref`'s node is currently past `threshold` visible, so a
// scroll-triggered entrance replays every time the element scrolls into
// view (not just once). Shared by TrustedByColleges and CoursesSection for
// their staggered fade/slide-up reveals.
export const useScrollEntrance = <T extends HTMLElement = HTMLDivElement>(threshold = 0.2) => {
  const ref = useRef<T>(null);
  const [hasEntered, setHasEntered] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(([entry]) => setHasEntered(entry.isIntersecting), { threshold });
    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);

  return [ref, hasEntered] as const;
};
