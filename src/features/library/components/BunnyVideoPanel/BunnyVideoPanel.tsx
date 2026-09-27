'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { MOCK_THUMBNAIL_FRAMES } from '@/features/library/lib/bunny';
import { formatFileSize, formatNumber } from '@/shared/lib/format';
import { getSignedEmbedUrl } from '@/features/library/services/videos';
import { useVideoAnalytics } from '@/features/library/queries/library';
import Drawer, { DrawerHeader, DrawerTitle, DrawerBody, DrawerFooter } from '@/shared/ui/Drawer';
import Button from '@/shared/ui/Button';
import Toggle from '@/shared/ui/Toggle';
import { IconClock, IconClosedCaptions, IconChart, IconTrash, IconPlus, type IconComponent } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import type { CaptionTrack, ChapterMarker, SignedPlayback as SignedPlaybackSettings, VideoMeta } from '@/features/library/types';
import styles from './BunnyVideoPanel.module.css';

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'Hindi' },
  { value: 'ml', label: 'Malayalam' },
  { value: 'ta', label: 'Tamil' },
  { value: 'te', label: 'Telugu' },
];

// Titled block inside the panel, with an optional leading icon and a
// trailing "+ Add" action.
interface SectionProps {
  title?: string;
  icon?: IconComponent;
  onAdd?: () => void;
  addLabel?: string;
  className?: string;
  children: ReactNode;
}

function Section({ title, icon: Icon, onAdd, addLabel, className, children }: SectionProps) {
  return (
    <div className={cx(styles.section, className)}>
      {(title || onAdd) && (
        <div className={styles.sectionHeader}>
          <p className={styles.sectionTitle}>
            {Icon && <Icon className={styles.smallIcon} />} {title}
          </p>
          {onAdd && (
            <button type="button" onClick={onAdd} aria-label={addLabel} className={styles.add}>
              <IconPlus className={styles.smallIcon} /> Add
            </button>
          )}
        </div>
      )}
      {children}
    </div>
  );
}

// A removable row of inline fields (chapter marker, caption track).
function EditableRow({ onRemove, removeLabel, children }: { onRemove: () => void; removeLabel: string; children: ReactNode }) {
  return (
    <div className={styles.row}>
      {children}
      <button type="button" onClick={onRemove} className={styles.remove} aria-label={removeLabel}>
        <IconTrash className={styles.smallIcon} />
      </button>
    </div>
  );
}

function ThumbnailPicker({ selected, onSelect }: { selected: number; onSelect: (frame: number) => void }) {
  return (
    <Section>
      <p className={styles.label}>Thumbnail</p>
      <div className={styles.frames}>
        {MOCK_THUMBNAIL_FRAMES.map((frame, i) => (
          <button
            type="button"
            key={i}
            onClick={() => onSelect(i)}
            className={cx(styles.frame, selected === i && styles.frameSelected)}
            style={{ backgroundImage: frame }}
            aria-label={`Use frame ${i + 1} as thumbnail`}
          />
        ))}
      </div>
    </Section>
  );
}

interface SignedPlaybackProps {
  videoId: string;
  settings: SignedPlaybackSettings;
  onChange: (patch: Partial<SignedPlaybackSettings>) => void;
}

function SignedPlayback({ videoId, settings, onChange }: SignedPlaybackProps) {
  const [signedUrlPreview, setSignedUrlPreview] = useState('');

  useEffect(() => {
    if (!settings.enabled) return;
    let cancelled = false;
    getSignedEmbedUrl(videoId, settings.expiresInMinutes).then((url) => {
      if (!cancelled) setSignedUrlPreview(url);
    });
    return () => {
      cancelled = true;
    };
  }, [videoId, settings.enabled, settings.expiresInMinutes]);

  return (
    <Section>
      <div className={styles.toggleRow}>
        <Toggle checked={settings.enabled} onChange={(enabled) => onChange({ enabled })} />
        <span className={styles.label}>Signed playback URL</span>
      </div>
      {settings.enabled && (
        <div className={cx(styles.section, styles.indent)}>
          <label className={styles.inlineLabel}>
            Expires in
            <input
              type="number"
              min="1"
              value={settings.expiresInMinutes}
              onChange={(e) => onChange({ expiresInMinutes: Number(e.target.value) || 1 })}
              className={cx(styles.field, styles.w20)}
            />
            minutes
          </label>
          <p className={styles.signedUrl}>{signedUrlPreview || 'Generating…'}</p>
        </div>
      )}
    </Section>
  );
}

function Analytics({ videoId }: { videoId: string }) {
  const { data: analytics } = useVideoAnalytics(videoId);
  if (!analytics) {
    return (
      <Section title="Analytics" icon={IconChart}>
        <p className={styles.muted}>Loading…</p>
      </Section>
    );
  }

  const maxDailyViews = Math.max(...analytics.dailyViews, 1);
  const stats = [
    { label: 'Views', value: formatNumber(analytics.views) },
    { label: 'Watch min', value: formatNumber(analytics.watchMinutes) },
    { label: 'Avg completion', value: `${analytics.avgCompletionPercent}%` },
  ];

  return (
    <Section title="Analytics" icon={IconChart}>
      <div className={styles.stats}>
        {stats.map((stat) => (
          <div key={stat.label} className={styles.stat}>
            <p className={styles.statValue}>{stat.value}</p>
            <p className={styles.statLabel}>{stat.label}</p>
          </div>
        ))}
      </div>
      <div className={styles.chart}>
        {analytics.dailyViews.map((v, i) => (
          <div key={i} title={`${v} views`} className={styles.bar} style={{ height: `${Math.max(8, (v / maxDailyViews) * 100)}%` }} />
        ))}
      </div>
    </Section>
  );
}

// Manage panel for one lecture's Bunny video — everything beyond the upload
// itself: thumbnail frame, signed/token playback, chapters (in-video
// timestamp markers, distinct from the course's chapters), captions,
// analytics, and a DRM placeholder. Edits are reported as patches via
// onChange; the caller decides when to persist them.
interface BunnyVideoPanelProps {
  video: VideoMeta & { fileSizeBytes?: number };
  onChange: (patch: Partial<VideoMeta>) => void;
  onClose: () => void;
}

export default function BunnyVideoPanel({ video, onChange, onClose }: BunnyVideoPanelProps) {
  const signedPlayback = video.signedPlayback ?? { enabled: false, expiresInMinutes: 60 };
  const chapters = video.chapters ?? [];
  const captions = video.captions ?? [];

  const updateSignedPlayback = (patch: Partial<SignedPlaybackSettings>) => onChange({ signedPlayback: { ...signedPlayback, ...patch } });

  const addChapterMarker = () => onChange({ chapters: [...chapters, { time: '0:00', label: '' }] });
  const updateChapterMarker = (index: number, patch: Partial<ChapterMarker>) =>
    onChange({ chapters: chapters.map((c, i) => (i === index ? { ...c, ...patch } : c)) });
  const removeChapterMarker = (index: number) => onChange({ chapters: chapters.filter((_, i) => i !== index) });

  const addCaption = () => onChange({ captions: [...captions, { language: 'en', label: 'English' }] });
  const updateCaption = (index: number, patch: Partial<CaptionTrack>) => onChange({ captions: captions.map((c, i) => (i === index ? { ...c, ...patch } : c)) });
  const removeCaption = (index: number) => onChange({ captions: captions.filter((_, i) => i !== index) });

  return (
    <Drawer size="lg" zIndex={70} onClose={onClose}>
      <DrawerHeader onClose={onClose}>
        <DrawerTitle className={styles.title}>{video.fileName || 'Video'}</DrawerTitle>
        <p className={styles.meta}>
          <span className={styles.mono}>{video.videoId}</span>
          {video.fileSizeBytes ? ` · ${formatFileSize(video.fileSizeBytes)}` : ''}
        </p>
      </DrawerHeader>

      <DrawerBody className={styles.body}>
        <ThumbnailPicker selected={video.thumbnailFrame} onSelect={(i) => onChange({ thumbnailFrame: i })} />

        <SignedPlayback videoId={video.videoId} settings={signedPlayback} onChange={updateSignedPlayback} />

        <Section title="Chapters / moments" icon={IconClock} onAdd={addChapterMarker} addLabel="Add chapter marker">
          {chapters.length === 0 && <p className={styles.muted}>No markers yet.</p>}
          {chapters.map((c, i) => (
            <EditableRow key={i} onRemove={() => removeChapterMarker(i)} removeLabel="Remove marker">
              <input
                value={c.time}
                onChange={(e) => updateChapterMarker(i, { time: e.target.value })}
                placeholder="0:00"
                className={cx(styles.field, styles.w16)}
              />
              <input
                value={c.label}
                onChange={(e) => updateChapterMarker(i, { label: e.target.value })}
                placeholder="Marker label"
                className={cx(styles.field, styles.grow)}
              />
            </EditableRow>
          ))}
        </Section>

        <Section title="Captions" icon={IconClosedCaptions} onAdd={addCaption} addLabel="Add caption track">
          {captions.length === 0 && <p className={styles.muted}>No caption tracks yet.</p>}
          {captions.map((c, i) => (
            <EditableRow key={i} onRemove={() => removeCaption(i)} removeLabel="Remove caption track">
              <select value={c.language} onChange={(e) => updateCaption(i, { language: e.target.value })} className={cx(styles.field, styles.w32)}>
                {LANGUAGES.map((lang) => (
                  <option key={lang.value} value={lang.value}>
                    {lang.label}
                  </option>
                ))}
              </select>
              <input
                value={c.label}
                onChange={(e) => updateCaption(i, { label: e.target.value })}
                placeholder="Track label"
                className={cx(styles.field, styles.grow)}
              />
            </EditableRow>
          ))}
        </Section>

        <Analytics videoId={video.videoId} />

        <Section className={styles.drm}>
          <div className={styles.toggleRow}>
            <Toggle disabled />
            <span className={cx(styles.label, styles.labelMuted)}>DRM protection</span>
          </div>
          <p className={cx(styles.muted, styles.indent)}>Requires the Bunny DRM add-on (Widevine/PlayReady) — not enabled on this library.</p>
        </Section>
      </DrawerBody>

      <DrawerFooter>
        <Button onClick={onClose}>Done</Button>
      </DrawerFooter>
    </Drawer>
  );
}
