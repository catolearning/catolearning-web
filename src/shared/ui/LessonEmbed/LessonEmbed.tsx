'use client';

import type { RefObject } from 'react';
import YouTubeEmbed from './YouTubeEmbed';
import BunnyEmbed, { type EmbedControls, type EmbedEvents } from './BunnyEmbed';

interface LessonEmbedProps extends EmbedEvents {
  lessonUrl: string | null | undefined;
  className?: string;
  autoplay?: boolean;
  allowFullscreen?: boolean;
  /** Bunny only: start this many seconds in. */
  startAt?: number;
  /** Bunny only: seek/play commands. */
  controlsRef?: RefObject<EmbedControls | null>;
}

// A lesson's video comes from one of two places depending on how it was
// added: the youtu.be sample link in the seed data, or a Bunny Stream
// upload picked from the Video Library. This picks the right iframe wrapper
// from the URL shape so callers just pass lessonUrl and don't need to know
// which provider it came from. Playback events, resuming and seeking work
// for Bunny videos (every real lesson); the seed YouTube samples just play.
export default function LessonEmbed({ lessonUrl, className, autoplay = false, allowFullscreen = true, ...bunnyOnly }: LessonEmbedProps) {
  if (!lessonUrl) return null;

  if (lessonUrl.includes('mediadelivery.net')) {
    return <BunnyEmbed src={lessonUrl} className={className} autoplay={autoplay} allowFullscreen={allowFullscreen} {...bunnyOnly} />;
  }

  return <YouTubeEmbed videoId={lessonUrl.split('/').pop() ?? ''} className={className} autoplay={autoplay} allowFullscreen={allowFullscreen} />;
}
