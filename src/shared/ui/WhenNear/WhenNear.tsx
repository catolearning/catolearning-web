'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Height held while it waits, close to the section's own, so nothing jumps much when it arrives. */
  minHeight: number;
  /** How far ahead of the viewport it mounts. */
  margin?: string;
}

// Mounts its children only once they come near the viewport: for sections far down a page, so their
// code and data don't compete with what's on screen while the page starts. The wait is off screen, and
// a margin of a screen or two means a visitor scrolling normally never sees the placeholder.
export default function WhenNear({ children, minHeight, margin = '1200px 0px' }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: margin });
    observer.observe(el);
    return () => observer.disconnect();
  }, [near, margin]);

  if (near) return <>{children}</>;
  return <div ref={ref} style={{ minHeight, width: '100%' }} aria-hidden="true" />;
}
