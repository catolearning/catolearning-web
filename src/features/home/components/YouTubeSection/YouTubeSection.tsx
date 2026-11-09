'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useYouTubeChannel } from '@/features/home/queries/youtube';
import type { YouTubeVideo } from '@/features/home/types';
import cx from '@/shared/lib/cx';
import { LOCALE } from '@/shared/lib/constants';
import { IconPlay } from '@/shared/ui/icons';
import styles from './YouTubeSection.module.css';

/** Videos listed on phones before "Show more". Wide screens scroll the whole list beside the player. */
const LISTED = 5;
const LATEST = 'latest';
const FALLBACK_URL = 'https://www.youtube.com/@CATOLearning';
const EMBED_ORIGIN = 'https://www.youtube-nocookie.com';

// hqdefault exists for every video (4:3, cropped to 16:9 by object-fit); mqdefault is already 16:9 and small.
const poster = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
const thumb = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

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

const seconds = (duration: string | null) => (duration ?? '').split(':').reduce((total, part) => total * 60 + Number(part), 0);

// 22,380 seconds → "6 hr 13 min".
function totalLength(videos: YouTubeVideo[]) {
  const minutes = Math.round(videos.reduce((sum, v) => sum + seconds(v.duration), 0) / 60);
  if (!minutes) return null;
  const h = Math.floor(minutes / 60);
  return h ? `${h} hr ${minutes % 60} min` : `${minutes} min`;
}

// "1:10:03" → "1 hour 10 minutes", for screen readers.
function spokenLength(duration: string) {
  const [s = 0, m = 0, h = 0] = duration.split(':').map(Number).reverse();
  const part = (n: number, unit: string) => (n ? `${n} ${unit}${n === 1 ? '' : 's'}` : '');
  return [part(h, 'hour'), part(m, 'minute'), h || m ? '' : part(s, 'second')].filter(Boolean).join(' ');
}

const Length = ({ duration, className }: { duration: string | null; className?: string }) =>
  duration ? (
    <span className={className}>
      <span aria-hidden="true">{duration}</span>
      <span className="sr-only">{spokenLength(duration)}</span>
    </span>
  ) : null;

const YouTubeMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 28 20" width={28} height={20} className={className} aria-hidden="true">
    <rect width="28" height="20" rx="5" fill="#FF0000" />
    <path d="M11 6v8l7-4-7-4Z" fill="#fff" />
  </svg>
);

// Three bouncing bars beside the video that's playing (still under reduced motion).
const Equalizer = () => (
  <span className={styles.eq} aria-hidden="true">
    <span />
    <span />
    <span />
  </span>
);

// "Experience our teaching, free": free YouTube lessons, there so visitors can
// see how we teach before enrolling. The channel's latest full-length videos, or
// one exam's playlist, laid out like YouTube's playlist view. The featured video
// shows its thumbnail until clicked, and only then loads YouTube's player
// (privacy-enhanced, so no cookies before playing). When a video ends, the next
// one in the list starts, so a playlist plays through like a course.
const YouTubeSection = () => {
  const { data: channel, isSuccess } = useYouTubeChannel();
  const [shelf, setShelf] = useState(LATEST);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const listRef = useRef<HTMLOListElement>(null);

  const latest = (channel?.videos ?? []).filter((v) => !v.isShort);
  const playlists = channel?.playlists ?? [];
  const playlist = playlists.find((p) => p.id === shelf);
  const videos = playlist?.videos ?? latest;
  // A video keeps playing while the student browses another playlist.
  const featured = [...latest, ...playlists.flatMap((p) => p.videos)].find((v) => v.id === selectedId) ?? videos[0];
  const position = videos.findIndex((v) => v.id === featured?.id);
  const next = position >= 0 ? videos[position + 1] : undefined;

  const play = (video: YouTubeVideo, scroll = true) => {
    setSelectedId(video.id);
    setPlaying(true);
    // On phones the player sits above the list: bring it into view.
    if (scroll) frameRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  // YouTube's player reports its state over postMessage once told we're
  // listening; state 0 means the video ended.
  const nextId = next?.id;
  useEffect(() => {
    if (!playing || !nextId) return;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== EMBED_ORIGIN || e.source !== iframeRef.current?.contentWindow || typeof e.data !== 'string') return;
      try {
        const data = JSON.parse(e.data);
        const ended =
          (data.event === 'onStateChange' && data.info === 0) || (data.event === 'infoDelivery' && data.info?.playerState === 0);
        if (ended) setSelectedId(nextId);
      } catch {}
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [playing, nextId]);

  // Keep the playing video visible in the scrolling list (wide screens).
  useEffect(() => {
    const list = listRef.current;
    const item = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (list && item && list.scrollHeight > list.clientHeight) list.scrollTo({ top: item.offsetTop - 8, behavior: 'smooth' });
  }, [featured?.id, shelf]);

  // Hidden only once loaded and empty, so the page doesn't shift while it loads.
  if (isSuccess && latest.length === 0 && playlists.length === 0) return null;

  const listen = () =>
    iframeRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), EMBED_ORIGIN);
  const browse = (id: string) => {
    setShelf(id);
    setShowAll(false);
    if (!playing) setSelectedId(null);
  };

  const channelUrl = channel?.url ?? FALLBACK_URL;
  const facts = [channel?.subscribers && `${channel.subscribers} subscribers`, channel?.videoCount && `${channel.videoCount} videos`]
    .filter(Boolean)
    .join(' · ');
  const shelves = [{ id: LATEST, title: 'Latest' }, ...playlists.map((p) => ({ id: p.id, title: p.title }))];
  const shelfTitle = playlist?.title ?? 'Latest videos';
  const total = totalLength(videos);
  // Folding away one or two videos would only add a click.
  const hidden = videos.length - LISTED > 2 && !showAll ? videos.length - LISTED : 0;

  return (
    <section className={styles.section} aria-labelledby="youtube-title">
      <div className={styles.inner}>
        <header className={styles.head}>
          <div className={styles.intro}>
            <p className={styles.eyebrow}>
              <YouTubeMark className={styles.eyebrowMark} />
              Free on YouTube
            </p>
            <h2 id="youtube-title" className={styles.title}>
              Experience our teaching, free
            </h2>
            <p className={styles.lead}>
              These free lessons are here so you can see how our faculty teach before you enroll. Pick your exam and press play, no sign-in
              needed.
            </p>
          </div>

          <div className={styles.channel}>
            <span className={styles.avatar} aria-hidden="true">
              <YouTubeMark />
            </span>
            <div className={styles.channelText}>
              <p className={styles.channelName}>{channel?.name ?? 'CATO Learning'}</p>
              {facts && <p className={styles.channelFacts}>{facts}</p>}
            </div>
            <a href={`${channelUrl}?sub_confirmation=1`} target="_blank" rel="noopener noreferrer" className={styles.subscribe}>
              Subscribe
              <span className="sr-only"> (opens YouTube)</span>
            </a>
          </div>
        </header>

        {playlists.length > 0 && (
          <div className={styles.shelves} role="group" aria-label="Browse videos by exam">
            {shelves.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={s.id === shelf}
                className={cx(styles.shelf, s.id === shelf && styles.shelfActive)}
                onClick={(e) => {
                  browse(s.id);
                  e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
                }}
              >
                {s.title}
              </button>
            ))}
          </div>
        )}

        <div className={styles.stage}>
          <div className={styles.main}>
            <div ref={frameRef} className={styles.frame}>
              {!featured ? (
                <span className={styles.skeleton} />
              ) : playing ? (
                <iframe
                  ref={iframeRef}
                  key={featured.id}
                  src={`${EMBED_ORIGIN}/embed/${featured.id}?autoplay=1&rel=0&modestbranding=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`}
                  title={featured.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  onLoad={listen}
                  className={styles.iframe}
                />
              ) : (
                <button type="button" className={styles.poster} onClick={() => play(featured)}>
                  <Image src={poster(featured.id)} alt="" fill sizes="(min-width: 1024px) 720px, 100vw" className={styles.cover} />
                  <span className={styles.shade} aria-hidden="true" />
                  <span className={styles.bigPlay} aria-hidden="true">
                    <IconPlay />
                  </span>
                  <span className={styles.posterHint} aria-hidden="true">
                    Play free lesson
                    {featured.duration && <span className={styles.posterLength}>{featured.duration}</span>}
                  </span>
                  <span className="sr-only">Play: {featured.title}</span>
                </button>
              )}
            </div>

            {featured && (
              <div className={styles.info}>
                {featured.series && <p className={styles.series}>{featured.series}</p>}
                <h3 className={styles.videoTitle}>{featured.title}</h3>
                <p className={styles.meta}>
                  {[featured.duration, views(featured.views), ago(featured.publishedAt)].filter(Boolean).join(' · ')}
                </p>
                <div className={styles.infoActions}>
                  {next && (
                    <button type="button" className={styles.nextButton} onClick={() => play(next)}>
                      <IconPlay className={styles.nextIcon} />
                      <span className={styles.nextText}>
                        <span className={styles.nextLabel}>Up next</span>
                        <span className={styles.nextTitle}>{next.title}</span>
                      </span>
                    </button>
                  )}
                  <a href={watchUrl(featured.id)} target="_blank" rel="noopener noreferrer" className={styles.ghost}>
                    <YouTubeMark className={styles.ghostMark} />
                    Watch on YouTube
                    <span className="sr-only"> (opens YouTube)</span>
                  </a>
                </div>
              </div>
            )}
          </div>

          <aside className={styles.panel} aria-label={shelfTitle}>
            <div className={styles.panelInner}>
              <div className={styles.panelHead}>
                <div className={styles.panelText}>
                  <p className={styles.panelTitle}>{shelfTitle}</p>
                  <p className={styles.panelSub}>
                    {position >= 0 && playing ? `${position + 1} of ${videos.length}` : `${videos.length} videos`}
                    {total && ` · ${total}`}
                  </p>
                </div>
                <a
                  href={playlist ? `https://www.youtube.com/playlist?list=${playlist.id}` : `${channelUrl}/videos`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.panelLink}
                >
                  {playlist ? 'Full playlist' : 'All videos'}
                  <span className="sr-only"> on YouTube (opens YouTube)</span>
                </a>
              </div>

              <ol ref={listRef} className={styles.list}>
                {videos.map((video, i) => {
                  const active = video.id === featured?.id;
                  return (
                    <li key={video.id} className={cx(hidden > 0 && i >= LISTED && styles.extra)}>
                      <button
                        type="button"
                        aria-current={active || undefined}
                        className={cx(styles.item, active && styles.itemActive)}
                        onClick={() => play(video)}
                      >
                        <span className={styles.index} aria-hidden="true">
                          {active && playing ? <Equalizer /> : i + 1}
                        </span>
                        <span className={styles.itemThumb}>
                          <Image src={thumb(video.id)} alt="" fill sizes="140px" className={styles.cover} />
                          <Length duration={video.duration} className={styles.length} />
                        </span>
                        <span className={styles.itemText}>
                          <span className={styles.itemTitle}>{video.title}</span>
                          <span className={styles.itemMeta}>
                            {active && playing ? (
                              <span className={styles.nowPlaying}>Now playing</span>
                            ) : (
                              `${views(video.views)} · ${ago(video.publishedAt)}`
                            )}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              {hidden > 0 && (
                <button type="button" className={styles.showAll} onClick={() => setShowAll(true)}>
                  Show {hidden} more videos
                </button>
              )}
            </div>
          </aside>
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
