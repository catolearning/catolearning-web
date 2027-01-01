'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useHomeVideos } from '@/features/home/queries/homeVideos';
import type { HomeVideo } from '@/features/home/types';
import { SOCIAL } from '@/features/legal';
import cx from '@/shared/lib/cx';
import { IconPlay } from '@/shared/ui/icons';
import styles from './YouTubeSection.module.css';

const poster = (id: string, size: 'maxresdefault' | 'hqdefault' | 'mqdefault') => `https://i.ytimg.com/vi/${id}/${size}.jpg`;

const YouTubeMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 28 20" width={28} height={20} className={className} aria-hidden="true">
    <rect width="28" height="20" rx="5" fill="#FF0000" />
    <path d="M11 6v8l7-4-7-4Z" fill="#fff" />
  </svg>
);

// The thumbnail until it's clicked, and only then YouTube's player (privacy-enhanced, so no cookies before playing).
// `chosen`: picked from the list, so it starts at once and takes the focus its button in the list had.
function Player({ video, chosen }: { video: HomeVideo; chosen: boolean }) {
  const [playing, setPlaying] = useState(chosen);
  // Every video has the smaller 4:3 picture (cropped by object-fit); only HD uploads have the sharp one.
  const [hasSharp, setHasSharp] = useState(true);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (playing) iframeRef.current?.focus({ preventScroll: true });
  }, [playing]);

  if (playing) {
    return (
      <iframe
        ref={iframeRef}
        src={`https://www.youtube-nocookie.com/embed/${video.videoId}?autoplay=1&rel=0`}
        title={video.title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        className={styles.iframe}
      />
    );
  }
  return (
    <button type="button" className={styles.poster} onClick={() => setPlaying(true)}>
      <Image
        src={poster(video.videoId, hasSharp ? 'maxresdefault' : 'hqdefault')}
        alt=""
        fill
        sizes="(min-width: 1024px) 760px, 100vw"
        className={styles.cover}
        onError={() => setHasSharp(false)}
      />
      <span className={styles.shade} aria-hidden="true" />
      <span className={styles.bigPlay} aria-hidden="true">
        <IconPlay />
      </span>
      <span className={styles.posterHint} aria-hidden="true">
        Play free lesson
      </span>
      <span className="sr-only">Play: {video.title}</span>
    </button>
  );
}

// "Experience our teaching, free": a few free YouTube lessons, chosen on the admin Dashboard, so visitors can see
// how we teach before enrolling. The first is the main one; picking another plays it in the same player. Nothing is
// read from the channel, so Shorts or a change at YouTube can't empty it.
const YouTubeSection = () => {
  const { data: videos = [], isPending } = useHomeVideos();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  // Hidden only once loaded and empty, so the page doesn't shift while it loads.
  if (!videos.length && !isPending) return null;

  const video: HomeVideo | undefined = videos.find((v) => v.videoId === chosenId) ?? videos[0];
  const others = videos.filter((v) => v !== video);

  const choose = (id: string) => {
    setChosenId(id);
    // On phones the player sits above the list: bring it into view.
    frameRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  return (
    <section className={styles.section} aria-labelledby="youtube-title">
      <div className={styles.inner}>
        <p className={styles.eyebrow}>
          <YouTubeMark className={styles.eyebrowMark} />
          Free on YouTube
        </p>
        <h2 id="youtube-title" className={styles.title}>
          Experience our teaching, free
        </h2>
        <p className={styles.lead}>Watch these free lessons to see how our faculty teach before you enroll. No sign-in needed.</p>

        <div className={cx(styles.stage, (isPending || others.length > 0) && styles.withList)}>
          <div className={styles.main}>
            <div ref={frameRef} className={styles.frame}>
              {video ? (
                <Player key={video.videoId} video={video} chosen={video.videoId === chosenId} />
              ) : (
                <span className={styles.skeleton} />
              )}
            </div>
            {video && (
              <div className={styles.info}>
                <h3 className={styles.videoTitle}>{video.title}</h3>
                <a href={SOCIAL.youtube} target="_blank" rel="noopener noreferrer" className={styles.ghost}>
                  <YouTubeMark className={styles.ghostMark} />
                  See more on YouTube
                  <span className="sr-only"> (opens YouTube)</span>
                </a>
              </div>
            )}
          </div>

          {others.length > 0 && (
            <div className={styles.side}>
              <h3 className={styles.sideTitle}>More free lessons</h3>
              <ul className={styles.list}>
                {others.map((v) => (
                  <li key={v.videoId}>
                    <button type="button" className={styles.item} onClick={() => choose(v.videoId)}>
                      <span className={styles.itemThumb}>
                        <Image src={poster(v.videoId, 'mqdefault')} alt="" fill sizes="160px" className={styles.cover} />
                        <span className={styles.itemPlay} aria-hidden="true">
                          <IconPlay />
                        </span>
                      </span>
                      <span className={styles.itemTitle}>
                        <span className="sr-only">Play: </span>
                        {v.title}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className={styles.cta}>
          <div>
            <p className={styles.ctaTitle}>Like the way we teach?</p>
            <p className={styles.ctaText}>Our courses go through the syllabus topic by topic, with your progress saved on every lesson.</p>
          </div>
          <Link href="/course-list" className={styles.ctaButton}>
            Browse courses
          </Link>
        </div>
      </div>
    </section>
  );
};

export default YouTubeSection;
