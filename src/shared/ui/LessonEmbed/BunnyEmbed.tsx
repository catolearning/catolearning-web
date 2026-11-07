'use client';

import { useEffect, useRef, type RefObject } from 'react';

/** Commands for a playing video, filled in once the embed is on the page. */
export interface EmbedControls {
  seek: (seconds: number) => void;
  play: () => void;
}

export interface EmbedEvents {
  /** Several times a second while playing. */
  onTimeUpdate?: (seconds: number, duration: number) => void;
  onEnded?: () => void;
}

// Bunny Stream's iframe embed. `src` is the full signed mediadelivery.net
// embed URL (src/server/bunny.ts), passed straight through. `t` (start
// second) and `autoplay` are Bunny player options, outside the signed part.
interface BunnyEmbedProps extends EmbedEvents {
  src: string;
  className?: string;
  autoplay?: boolean;
  /** Start this many seconds in (resuming a lesson). */
  startAt?: number;
  /** Off when the page fullscreens its own wrapper (e.g. to keep a watermark visible). */
  allowFullscreen?: boolean;
  controlsRef?: RefObject<EmbedControls | null>;
}

// Bunny's player speaks the player.js protocol (postMessage JSON with
// context 'player.js'): it announces 'ready', then sends the events we
// subscribe to and accepts commands like setCurrentTime.
const PLAYERJS = { context: 'player.js', version: '0.0.11' };

const BunnyEmbed = ({ src, className, autoplay = false, startAt, allowFullscreen = true, controlsRef, onTimeUpdate, onEnded }: BunnyEmbedProps) => {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const url = new URL(src);
  if (autoplay) url.searchParams.set('autoplay', 'true');
  if (startAt && startAt > 0) url.searchParams.set('t', String(Math.floor(startAt)));
  const fullSrc = url.toString();

  // Latest handlers without re-subscribing (which would miss the one 'ready').
  const handlers = useRef<EmbedEvents>({});
  useEffect(() => {
    handlers.current = { onTimeUpdate, onEnded };
  });

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const origin = new URL(fullSrc).origin;
    const post = (message: object) => frame.contentWindow?.postMessage(JSON.stringify({ ...PLAYERJS, ...message }), origin);
    if (controlsRef) controlsRef.current = { seek: (seconds) => post({ method: 'setCurrentTime', value: seconds }), play: () => post({ method: 'play' }) };

    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow) return;
      let data: { context?: string; event?: string; value?: { seconds?: number; duration?: number } };
      try {
        data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      if (data?.context !== PLAYERJS.context) return;
      if (data.event === 'ready') {
        for (const name of ['timeupdate', 'ended']) post({ method: 'addEventListener', value: name, listener: name });
      } else if (data.event === 'timeupdate' && data.value?.seconds !== undefined) {
        handlers.current.onTimeUpdate?.(data.value.seconds, data.value.duration ?? 0);
      } else if (data.event === 'ended') {
        handlers.current.onEnded?.();
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      if (controlsRef) controlsRef.current = null;
    };
  }, [fullSrc, controlsRef]);

  return (
    <iframe
      ref={frameRef}
      className={className}
      src={fullSrc}
      title="Lecture video player"
      allow={`accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture${allowFullscreen ? '; fullscreen' : ''}`}
      allowFullScreen={allowFullscreen}
    />
  );
};

export default BunnyEmbed;
