'use client';

import { useState, type ReactNode } from 'react';
import { THUMBNAIL_FRAMES, thumbnailStyle } from '@/features/library/lib/bunny';
import { formatFileSize, formatNumber } from '@/shared/lib/format';
import { useAddCaption, useDeleteCaption, useVideoAnalytics } from '@/features/library/queries/library';
import Drawer, { DrawerHeader, DrawerTitle, DrawerBody, DrawerFooter } from '@/shared/ui/Drawer';
import Button from '@/shared/ui/Button';
import Toggle from '@/shared/ui/Toggle';
import { IconClock, IconClosedCaptions, IconChart, IconTrash, IconPlus, type IconComponent } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import type { ChapterMarker, Video } from '@/features/library/types';
import styles from './BunnyVideoPanel.module.css';
import { LAYER } from '@/shared/lib/layers';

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

// Bunny's five generated frames; picking one makes it the player's poster.
function ThumbnailPicker({ videoId, selected, onSelect }: { videoId: string; selected: number; onSelect: (frame: number) => void }) {
  return (
    <Section>
      <p className={styles.label}>Thumbnail</p>
      <div className={styles.frames}>
        {THUMBNAIL_FRAMES.map((frame) => (
          <button
            type="button"
            key={frame}
            onClick={() => onSelect(frame)}
            className={cx(styles.frame, selected === frame && styles.frameSelected)}
            style={thumbnailStyle({ videoId, thumbnailFrame: frame })}
            aria-label={`Use frame ${frame} as thumbnail`}
            aria-pressed={selected === frame}
          />
        ))}
      </div>
      {selected === 0 && <p className={styles.muted}>Using Bunny&apos;s automatic thumbnail.</p>}
    </Section>
  );
}

// Each track is a WebVTT/SRT file uploaded straight to Bunny (saved
// immediately, unlike the other settings), one per language.
function Captions({ video, onChange }: { video: Video; onChange: (captions: Video['captions']) => void }) {
  const addCaption = useAddCaption();
  const deleteCaption = useDeleteCaption();
  const [language, setLanguage] = useState(LANGUAGES[0].value);
  const [label, setLabel] = useState(LANGUAGES[0].label);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');

  const upload = () => {
    if (!file) return setError('Choose a .vtt or .srt file');
    setError('');
    addCaption.mutate(
      { id: video._id, caption: { file, language, label } },
      {
        onSuccess: (updated) => {
          onChange(updated.captions);
          setFile(null);
        },
        onError: (err) => setError(err.message),
      }
    );
  };

  const remove = (lang: string) =>
    deleteCaption.mutate({ id: video._id, language: lang }, { onSuccess: (updated) => onChange(updated.captions), onError: (err) => setError(err.message) });

  return (
    <Section title="Captions" icon={IconClosedCaptions}>
      {video.captions.length === 0 && <p className={styles.muted}>No caption tracks yet.</p>}
      {video.captions.map((c) => (
        <EditableRow key={c.language} onRemove={() => remove(c.language)} removeLabel={`Remove ${c.label} captions`}>
          <span className={styles.grow}>
            {c.label} <span className={styles.muted}>({c.language})</span>
          </span>
        </EditableRow>
      ))}
      <div className={styles.row}>
        <select
          value={language}
          onChange={(e) => {
            setLanguage(e.target.value);
            setLabel(LANGUAGES.find((l) => l.value === e.target.value)?.label ?? '');
          }}
          className={cx(styles.field, styles.w32)}
          aria-label="Caption language"
        >
          {LANGUAGES.map((lang) => (
            <option key={lang.value} value={lang.value}>
              {lang.label}
            </option>
          ))}
        </select>
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Track label" aria-label="Track label" className={cx(styles.field, styles.grow)} />
      </div>
      <div className={styles.row}>
        <input type="file" accept=".vtt,.srt,text/vtt" aria-label="Caption file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className={styles.grow} />
        <Button size="sm" variant="secondary" onClick={upload} disabled={addCaption.isPending}>
          {addCaption.isPending ? 'Uploading…' : 'Add track'}
        </Button>
      </div>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </Section>
  );
}

function Analytics({ videoId }: { videoId: string }) {
  const { data: analytics, error } = useVideoAnalytics(videoId);
  if (error) {
    return (
      <Section title="Analytics" icon={IconChart}>
        <p className={styles.muted}>Analytics unavailable: {error.message}</p>
      </Section>
    );
  }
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

// Settings for one library video — everything beyond the upload itself:
// thumbnail frame, chapters (shown on the player's timeline), captions,
// analytics and a DRM note. Playback links are always signed (server). They belong to the video,
// so they apply to every lesson using it. Edits are reported via onChange;
// VideoSettingsDrawer saves them on close (captions save immediately).
interface BunnyVideoPanelProps {
  video: Video;
  onChange: (patch: Partial<Video>) => void;
  onClose: () => void;
}

export default function BunnyVideoPanel({ video, onChange, onClose }: BunnyVideoPanelProps) {
  const chapters = video.chapters ?? [];


  const addChapterMarker = () => onChange({ chapters: [...chapters, { time: '0:00', label: '' }] });
  const updateChapterMarker = (index: number, patch: Partial<ChapterMarker>) =>
    onChange({ chapters: chapters.map((c, i) => (i === index ? { ...c, ...patch } : c)) });
  const removeChapterMarker = (index: number) => onChange({ chapters: chapters.filter((_, i) => i !== index) });


  return (
    <Drawer size="lg" zIndex={LAYER.nested} onClose={onClose}>
      <DrawerHeader onClose={onClose}>
        <DrawerTitle className={styles.title}>{video.fileName || 'Video'}</DrawerTitle>
        <p className={styles.meta}>
          <span className={styles.mono}>{video.videoId}</span>
          {video.fileSizeBytes ? ` · ${formatFileSize(video.fileSizeBytes)}` : ''}
        </p>
      </DrawerHeader>

      <DrawerBody className={styles.body}>
        <p className={styles.muted}>Changes apply to every lesson that uses this video.</p>

        <ThumbnailPicker videoId={video.videoId} selected={video.thumbnailFrame} onSelect={(frame) => onChange({ thumbnailFrame: frame })} />

        <Section title="Chapters" icon={IconClock} onAdd={addChapterMarker} addLabel="Add chapter">
          <p className={styles.muted}>Start time (m:ss) and title. Each chapter runs until the next one starts.</p>
          {chapters.map((c, i) => (
            <EditableRow key={i} onRemove={() => removeChapterMarker(i)} removeLabel="Remove chapter">
              <input
                value={c.time}
                onChange={(e) => updateChapterMarker(i, { time: e.target.value })}
                placeholder="0:00"
                className={cx(styles.field, styles.w16)}
              />
              <input
                value={c.label}
                onChange={(e) => updateChapterMarker(i, { label: e.target.value })}
                placeholder="Chapter title"
                className={cx(styles.field, styles.grow)}
              />
            </EditableRow>
          ))}
        </Section>

        <Captions video={video} onChange={(captions) => onChange({ captions })} />

        <Analytics videoId={video.videoId} />

        <Section className={styles.drm}>
          <div className={styles.toggleRow}>
            <Toggle disabled aria-label="DRM protection" />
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
