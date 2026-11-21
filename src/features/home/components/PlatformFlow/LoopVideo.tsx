'use client';

import { useEffect, useRef, useState } from 'react';

interface Props {
  src: string;
  poster: string;
  label: string;
  width: number;
  height: number;
  className?: string;
  /** Start again at the end (the default); off, it stops and calls onEnded. */
  loop?: boolean;
  /** Held still by the page (a Pause button), even while on screen. */
  paused?: boolean;
  onEnded?: () => void;
}

// A short, silent screen recording that plays on a loop while it's on
// screen. Nothing downloads until it's near the viewport, not even the poster;
// it pauses when scrolled away, and under prefers-reduced-motion it waits with
// play controls instead of starting by itself.
export default function LoopVideo({ src, poster, label, width, height, className, loop = true, paused = false, onEnded }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [still, setStill] = useState(false);
  // Phones get the poster resized by the image optimizer (a 1280px poster in a ~380px frame wasted ~50 KB).
  const [phone, setPhone] = useState(false);
  const visible = useRef(false);
  const held = useRef(paused);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setStill(reduced);
    setPhone(window.matchMedia('(max-width: 767px)').matches);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true);
        visible.current = entry.intersectionRatio >= 0.35;
        if (reduced) return;
        if (visible.current && !held.current) video.play().catch(() => {});
        else video.pause();
      },
      { rootMargin: '300px 0px', threshold: [0, 0.35] }
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  // The source is only attached once it's near, a render after the observer fires. A video already on
  // screen at that moment (a jump to the section, a new step's clip) must start here: with
  // preload="none" nothing loads, and play() called before the source existed did nothing.
  useEffect(() => {
    const video = ref.current;
    if (near && video && visible.current && !held.current && !still) video.play().catch(() => {});
  }, [near, still]);

  // The page's Pause button: stop here, and carry on from the same frame when it's let go.
  useEffect(() => {
    held.current = paused;
    const video = ref.current;
    if (!video || still) return;
    if (paused) video.pause();
    else if (visible.current) video.play().catch(() => {});
  }, [paused, still]);

  return (
    <video
      ref={ref}
      src={near ? src : undefined}
      // The poster too waits until it's near: in the page's HTML it was fetched with everything else at the start.
      poster={near ? (phone ? `/_next/image?url=${encodeURIComponent(poster)}&w=828&q=75` : poster) : undefined}
      width={width}
      height={height}
      muted
      loop={loop}
      onEnded={onEnded}
      playsInline
      preload="none"
      controls={still}
      // The source arrives after it scrolls near, so start here if it's already in view.
      onLoadedData={(e) => visible.current && !still && !held.current && e.currentTarget.play().catch(() => {})}
      aria-label={label}
      className={className}
    />
  );
}
