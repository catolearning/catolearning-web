'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { useYouTubeChannel } from '@/features/home/queries/youtube';
import type { YouTubeVideo } from '@/features/home/types';
import cx from '@/shared/lib/cx';
import { LOCALE } from '@/shared/lib/constants';
import { IconPlay } from '@/shared/ui/icons';
import SectionHeader from '../SectionHeader';
import styles from './YouTubeSection.module.css';

/** The featured video plus this many more to pick from. */
const LISTED = 4;

const thumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

const views = (n: number) => `${new Intl.NumberFormat(LOCALE, { notation: 'compact' }).format(n)} ${n === 1 ? 'view' : 'views'}`;

function ago(iso: string) {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  const [unit, size] = units.find(([, s]) => Math.abs(seconds) >= s) ?? ['minute', 60];
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(Math.round(seconds / size), unit);
}

const YouTubeMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 28 20" width={28} height={20} className={className} aria-hidden="true">
    <rect width="28" height="20" rx="5" fill="#FF0000" />
    <path d="M11 6v8l7-4-7-4Z" fill="#fff" />
  </svg>
);

// "Free lessons on YouTube": the channel's latest full-length videos. The
// featured one shows its thumbnail until clicked, and only then loads
// YouTube's player (privacy-enhanced, so no cookies before playing); picking
// another from the list plays it in place.
const YouTubeSection = () => {
  const { data: channel, isSuccess } = useYouTubeChannel();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);

  const videos = (channel?.videos ?? []).filter((v) => !v.isShort).slice(0, LISTED + 1);
  // Hidden only once loaded and empty, so the page doesn't shift while it loads.
  if (isSuccess && videos.length === 0) return null;

  const featured = videos.find((v) => v.id === selectedId) ?? videos[0];
  const play = (video: YouTubeVideo) => {
    setSelectedId(video.id);
    setPlaying(true);
    // On phones the player sits above the list: bring it into view.
    frameRef.current?.scrollIntoView({ block: 'nearest' });
  };
  const facts = [channel?.subscribers && `${channel.subscribers} subscribers`, channel?.videoCount && `${channel.videoCount} videos`].filter(Boolean).join(' · ');

  return (
    <section className={styles.section} aria-labelledby="youtube-title">
      <SectionHeader title="Free lessons on YouTube" id="youtube-title">
        Exam strategy, concept explainers and study plans from our faculty, free on the CATO Learning channel. A good way to see how we teach.
      </SectionHeader>

      <div className={styles.channel}>
        <YouTubeMark className={styles.mark} />
        <div className={styles.channelText}>
          <p className={styles.channelName}>{channel?.name ?? 'CATO Learning'}</p>
          {facts && <p className={styles.channelFacts}>{facts}</p>}
        </div>
        <a href={`${channel?.url ?? 'https://www.youtube.com/@CATOLearning'}?sub_confirmation=1`} target="_blank" rel="noopener noreferrer" className={styles.subscribe}>
          Subscribe
          <span className="sr-only"> (opens YouTube)</span>
        </a>
      </div>

      <div className={styles.layout}>
        <div className={styles.featured}>
          <div ref={frameRef} className={styles.frame}>
            {!featured ? (
              <span className={styles.skeleton} />
            ) : playing ? (
              <iframe
                key={featured.id}
                src={`https://www.youtube-nocookie.com/embed/${featured.id}?autoplay=1&rel=0&modestbranding=1`}
                title={featured.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className={styles.iframe}
              />
            ) : (
              <button type="button" className={styles.poster} onClick={() => play(featured)}>
                <Image src={thumb(featured.id)} alt="" fill sizes="(min-width: 1024px) 640px, 100vw" className={styles.posterImage} />
                <span className={styles.bigPlay}>
                  <IconPlay />
                </span>
                <span className="sr-only">Play: {featured.title}</span>
              </button>
            )}
          </div>
          {featured && (
            <div className={styles.featuredText}>
              <h3 className={styles.featuredTitle}>{featured.title}</h3>
              <p className={styles.meta}>
                {views(featured.views)} · {ago(featured.publishedAt)}
              </p>
            </div>
          )}
        </div>

        {videos.length > 1 && (
          <ul className={styles.list} aria-label="More videos">
            {videos.map((video) => (
              <li key={video.id}>
                <button type="button" aria-current={video.id === featured?.id || undefined} className={cx(styles.item, video.id === featured?.id && styles.itemActive)} onClick={() => play(video)}>
                  <span className={styles.itemThumb}>
                    <Image src={thumb(video.id)} alt="" fill sizes="160px" className={styles.posterImage} />
                    {video.id === featured?.id && playing && <span className={styles.nowPlaying}>Playing</span>}
                  </span>
                  <span className={styles.itemText}>
                    <span className={styles.itemTitle}>{video.title}</span>
                    <span className={styles.meta}>
                      {views(video.views)} · {ago(video.publishedAt)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <a href={`${channel?.url ?? 'https://www.youtube.com/@CATOLearning'}/videos`} target="_blank" rel="noopener noreferrer" className={styles.more}>
        <YouTubeMark />
        Watch all videos on YouTube
        <span className="sr-only"> (opens YouTube)</span>
      </a>
    </section>
  );
};

export default YouTubeSection;
