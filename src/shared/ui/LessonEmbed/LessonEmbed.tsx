'use client';

import YouTubeEmbed from './YouTubeEmbed';
import BunnyEmbed from './BunnyEmbed';

interface LessonEmbedProps {
  lessonUrl: string | null | undefined;
  className?: string;
  autoplay?: boolean;
  allowFullscreen?: boolean;
}

// A lesson's video comes from one of two places depending on how it was
// added: the youtu.be sample link in the seed data, or a Bunny Stream
// upload picked from the Video Library. This picks the right iframe wrapper
// from the URL shape so callers just pass lessonUrl and don't need to know
// which provider it came from.
export default function LessonEmbed({ lessonUrl, className, autoplay = false, allowFullscreen = true }: LessonEmbedProps) {
  if (!lessonUrl) return null;

  if (lessonUrl.includes('mediadelivery.net')) {
    return <BunnyEmbed src={lessonUrl} className={className} autoplay={autoplay} allowFullscreen={allowFullscreen} />;
  }

  return <YouTubeEmbed videoId={lessonUrl.split('/').pop() ?? ''} className={className} autoplay={autoplay} allowFullscreen={allowFullscreen} />;
}
