'use client';

import { useState, type ReactNode } from 'react';
import type { Library, Video } from '@/features/library/types';
import { useDraggable } from '@dnd-kit/core';
import SearchInput from '@/shared/ui/SearchInput';
import { IconChevronUp, IconChevronDown, IconVideo } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import VideoThumbnail from '../VideoThumbnail';
import styles from './VideoPoolPanel.module.css';

// Shared by the draggable pool card and the DragOverlay preview that
// follows the cursor while dragging — same look either way. Styled like an
// actual YouTube video card: a full-width thumbnail with the duration badge
// in its corner, title below rather than beside it. The title is never
// clamped or truncated — it wraps across as many lines as it needs so the
// full filename is always readable without hovering for a tooltip.
export function PoolVideoCard({ video, dragging = false }: { video: Video; dragging?: boolean }) {
  return (
    <div className={cx(styles.card, dragging && styles.dragging)}>
      <VideoThumbnail video={video} />
      <p className={styles.cardName}>{video.fileName}</p>
    </div>
  );
}

function DraggablePoolVideo({ video }: { video: Video }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `pool-video-${video._id}`,
    data: { type: 'pool-video', video },
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      // Hidden (not just faded) while dragging — the pool slot empties out
      // since the DragOverlay is already showing the "real" card following
      // the cursor; keeping this one visible too would look like two copies.
      // `visibility: hidden` (not unmounting) keeps its layout space reserved, so the
      // list doesn't jump when the drag ends and it reappears.
      className={cx(styles.draggable, isDragging && styles.hidden)}
    >
      <PoolVideoCard video={video} />
    </div>
  );
}

// Draggable source panel for the course editor: pick a collection, then drag
// its videos onto a submodule (appends a new lesson) or onto an existing
// lesson (fills/replaces its video) — see useCurriculum's handleDragEnd for
// where the drop actually gets applied. Deliberately one-at-a-time instead
// of an "import whole library" button, so building a course from a library
// is a selective, ordered choice rather than an all-or-nothing dump.
//
// Sticky at every breakpoint (not just desktop) and collapsible: on a long
// module list you'd otherwise have to scroll all the way back up to grab
// another video, or — on mobile, where this renders above the modules
// instead of beside them — scroll past the whole pool just to see the
// content below it. Sticky keeps it one drag away regardless of scroll
// position; collapsing it down to its header trades that for headroom
// when you don't need it.
interface VideoPoolPanelProps {
  libraries: Library[];
  videos: Video[];
  /** Pool videos already used on a lesson in this course. */
  excludeVideoIds: Set<string>;
  className?: string;
  /** Shown when there are no collections (an educator's panel says where to upload). */
  emptyHint?: ReactNode;
}

export default function VideoPoolPanel({ libraries, videos, excludeVideoIds, className, emptyHint }: VideoPoolPanelProps) {
  const [libraryId, setLibraryId] = useState(libraries[0]?._id ?? '');
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState('');
  const library = libraries.find((l) => l._id === libraryId) ?? libraries[0];
  const libraryVideos = library
    ? library.videoIds.map((id) => videos.find((v) => v._id === id)).filter((v): v is Video => v?.status === 'ready' && v.approval === 'approved')
    : [];
  // A video already placed on a lesson empties out of the pool — it's
  // "checked out" until that lesson is removed or its video replaced.
  const poolVideos = libraryVideos.filter((v) => !excludeVideoIds.has(v._id));
  const q = query.trim().toLowerCase();
  const visibleVideos = q ? poolVideos.filter((v) => v.fileName.toLowerCase().includes(q)) : poolVideos;

  const selectLibrary = (id: string) => {
    setLibraryId(id);
    setQuery('');
  };

  return (
    <div className={cx(styles.panel, className)}>
      <button type="button" onClick={() => setCollapsed((v) => !v)} className={styles.toggle}>
        <div className={styles.toggleText}>
          <p className={styles.heading}>Video pool</p>
          {collapsed && (
            <p className={styles.count}>
              {poolVideos.length} video{poolVideos.length === 1 ? '' : 's'} ready
            </p>
          )}
        </div>
        {collapsed ? <IconChevronDown className={styles.chevron} /> : <IconChevronUp className={styles.chevron} />}
      </button>

      {!collapsed && (
        <div className={styles.body}>
          <p className={styles.hint}>Drag a video onto a submodule to add it as a lesson, or onto a lesson to set its video.</p>

          {libraries.length === 0 ? (
            <p className={styles.muted}>{emptyHint ?? 'No collections yet — create one on the Video Library page.'}</p>
          ) : (
            <>
              <div className={styles.selectWrap}>
                <IconVideo className={cx(styles.selectIcon, styles.selectIconLeft)} />
                <select value={library?._id ?? ''} onChange={(e) => selectLibrary(e.target.value)} className={styles.select}>
                  {libraries.map((l) => (
                    <option key={l._id} value={l._id}>
                      {l.name}
                    </option>
                  ))}
                </select>
                <IconChevronDown className={cx(styles.selectIcon, styles.selectIconRight)} />
              </div>

              {poolVideos.length > 0 && (
                <SearchInput value={query} onChange={setQuery} size="sm" clearable placeholder="Search videos…" />
              )}

              <div className={styles.grid}>
                {visibleVideos.length === 0 && (
                  <p className={cx(styles.muted, styles.fullRow)}>
                    {libraryVideos.length === 0
                      ? 'No videos in this collection.'
                      : poolVideos.length === 0
                        ? 'All videos in this collection are already used in this course.'
                        : 'No videos match your search.'}
                  </p>
                )}
                {visibleVideos.map((video) => (
                  <DraggablePoolVideo key={video._id} video={video} />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
