// Bunny Stream's iframe embed. `src` is the full mediadelivery.net embed URL
// (built by src/lib/bunny.ts from a library id + video id) — passed straight
// through, same shape as Bunny's own embed snippet.
interface BunnyEmbedProps {
  src: string;
  className?: string;
  autoplay?: boolean;
  /** Off when the page fullscreens its own wrapper (e.g. to keep a watermark visible). */
  allowFullscreen?: boolean;
}

const BunnyEmbed = ({ src, className, autoplay = false, allowFullscreen = true }: BunnyEmbedProps) => {
  const url = new URL(src);
  if (autoplay) url.searchParams.set('autoplay', 'true');

  return (
    <iframe
      className={className}
      src={url.toString()}
      title="Lecture video player"
      loading="lazy"
      allow={`accelerometer; gyroscope; encrypted-media; picture-in-picture${allowFullscreen ? '; fullscreen' : ''}`}
      allowFullScreen={allowFullscreen}
    />
  );
};

export default BunnyEmbed;
