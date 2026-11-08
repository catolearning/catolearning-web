'use client';

import { useEffect, useRef, useState } from 'react';

interface Props {
  src: string;
  poster: string;
  label: string;
  width: number;
  height: number;
  className?: string;
}

// A short, silent screen recording that plays on a loop while it's on
// screen. Nothing downloads until it's near the viewport (only the poster
// shows), it pauses when scrolled away, and under prefers-reduced-motion it
// waits with play controls instead of starting by itself.
export default function LoopVideo({ src, poster, label, width, height, className }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [still, setStill] = useState(false);
  const visible = useRef(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setStill(reduced);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true);
        visible.current = entry.intersectionRatio >= 0.35;
        if (reduced) return;
        if (visible.current) video.play().catch(() => {});
        else video.pause();
      },
      { rootMargin: '300px 0px', threshold: [0, 0.35] }
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      src={near ? src : undefined}
      poster={poster}
      width={width}
      height={height}
      muted
      loop
      playsInline
      preload="none"
      controls={still}
      // The source arrives after it scrolls near, so start here if it's already in view.
      onLoadedData={(e) => visible.current && !still && e.currentTarget.play().catch(() => {})}
      aria-label={label}
      className={className}
    />
  );
}
