// Stand-in for the `react-youtube` package — a plain iframe embed is all
// this app needs (no player API access is used anywhere).
interface YouTubeEmbedProps {
  videoId: string;
  className?: string;
  autoplay?: boolean;
  /** Off when the page fullscreens its own wrapper (e.g. to keep a watermark visible). */
  allowFullscreen?: boolean;
}

const YouTubeEmbed = ({ videoId, className, autoplay = false, allowFullscreen = true }: YouTubeEmbedProps) => {
  const src = `https://www.youtube.com/embed/${videoId}${autoplay ? '?autoplay=1' : ''}`;

  return (
    <iframe
      className={className}
      src={src}
      title="Lecture video player"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen={allowFullscreen}
    />
  );
};

export default YouTubeEmbed;
