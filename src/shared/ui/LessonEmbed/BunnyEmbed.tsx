// Bunny Stream's iframe embed. `src` is the full mediadelivery.net embed URL
// (built by src/lib/bunny.ts from a library id + video id) — passed straight
// through, same shape as Bunny's own embed snippet.
interface BunnyEmbedProps {
  src: string;
  className?: string;
  autoplay?: boolean;
}

const BunnyEmbed = ({ src, className, autoplay = false }: BunnyEmbedProps) => {
  const url = new URL(src);
  if (autoplay) url.searchParams.set('autoplay', 'true');

  return (
    <iframe
      className={className}
      src={url.toString()}
      title="Lecture video player"
      loading="lazy"
      allow="accelerometer; gyroscope; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
    />
  );
};

export default BunnyEmbed;
