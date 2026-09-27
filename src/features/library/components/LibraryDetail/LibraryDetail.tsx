'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import {
  useAddVideoToLibrary,
  useDeleteLibrary,
  useDeleteVideo,
  useLibrary,
  useReorderLibrary,
  useUpdateLibrary,
  useUpdateVideo,
  useVideos,
} from '@/features/library/queries/library';
import type { UploadedVideo } from '@/features/library/services/videos';
import { useToast } from '@/shared/ui/Toast';
import { formatDuration } from '@/shared/lib/format';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import EmptyState from '@/shared/ui/EmptyState';
import QueryState from '@/shared/ui/QueryState';
import SearchInput from '@/shared/ui/SearchInput';
import Card from '@/shared/ui/Card';
import { IconTrash } from '@/shared/ui/icons';
import type { Library, Video } from '@/features/library/types';
import BunnyVideoPanel from '../BunnyVideoPanel';
import LibraryUploader from '../LibraryUploader';
import LibraryCover from '../LibraryCover';
import SortableVideoCard from '../SortableVideoCard';
import styles from './LibraryDetail.module.css';

const minutesOf = (video: Video) => Math.round((video.durationSeconds || 0) / 60);

// .../library/[id] -> .../library
const parentPath = (pathname: string) => pathname.split('/').slice(0, -1).join('/');

interface LibraryDetailProps {
  libraryId: string;
  /** Instructor panel: only this educator's libraries can be opened. */
  lockedEducatorId?: string | null;
}

// One library's own page, reached by clicking it on VideoLibrary's list (or
// landing here straight after creating it). Uploading happens here, scoped
// to this library — a lecture's own picker can only choose an already-
// uploaded video, never upload one itself, so this is the only way a video
// enters the pool. Since a video only ever belongs to the one library it was
// uploaded into (no cross-library reuse), deleting it here is a real delete,
// not just an unlink.
export default function LibraryDetail({ libraryId, lockedEducatorId }: LibraryDetailProps) {
  const pathname = usePathname();
  const libraryQuery = useLibrary(libraryId);
  const videosQuery = useVideos({ libraryId });

  return (
    <QueryState queries={[libraryQuery, videosQuery]}>
      {(library, videos) =>
        library && (!lockedEducatorId || library.educatorId === lockedEducatorId) ? (
          <LibraryPage library={library} videos={videos} />
        ) : (
          <div className={styles.notFound}>
            <EmptyState>Library not found.</EmptyState>
            <Link href={parentPath(pathname)} className={styles.back}>
              Back to Video Library
            </Link>
          </div>
        )
      }
    </QueryState>
  );
}

function LibraryPage({ library, videos }: { library: Library; videos: Video[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const addVideo = useAddVideoToLibrary();
  const updateLibrary = useUpdateLibrary();
  const reorderLibrary = useReorderLibrary();
  const deleteLibrary = useDeleteLibrary();
  const updateVideo = useUpdateVideo();
  const deleteVideo = useDeleteVideo();

  // The manage panel edits a local copy; it's saved once, on close, rather
  // than one request per keystroke.
  const [managing, setManaging] = useState<{ original: Video; draft: Video } | null>(null);
  const [pendingDeleteVideo, setPendingDeleteVideo] = useState<Video | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [query, setQuery] = useState('');
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const videoLibraryPath = parentPath(pathname);
  const videoById = new Map(videos.map((v) => [v._id, v]));
  const items = library.videoIds.flatMap((id) => videoById.get(id) ?? []);
  const q = query.trim().toLowerCase();
  const visibleItems = q ? items.filter((v) => v.fileName.toLowerCase().includes(q)) : items;
  const totalMinutes = items.reduce((sum, v) => sum + minutesOf(v), 0);

  const onError = (error: Error) => toast.error(error.message);

  const handleUploaded = (upload: UploadedVideo) =>
    addVideo.mutate({ libraryId: library._id, upload }, { onSuccess: () => toast.success('Video uploaded to library'), onError });

  const renameLibrary = (name: string) => {
    if (name && name !== library.name) updateLibrary.mutate({ id: library._id, patch: { name } }, { onError });
  };

  // Leave first: once deleted, this page's own query resolves to "not found"
  // and unmounts it, which would drop per-call mutate() callbacks.
  const handleDeleteLibrary = () => {
    router.push(videoLibraryPath);
    deleteLibrary.mutateAsync(library._id).then(() => toast.success('Library deleted'), onError);
  };

  const handleDeleteVideo = (video: Video) => {
    setPendingDeleteVideo(null);
    deleteVideo.mutate(video._id, { onSuccess: () => toast.success('Video deleted'), onError });
  };

  const closeManagePanel = () => {
    if (managing && managing.draft !== managing.original) {
      updateVideo.mutate({ id: managing.draft._id, patch: managing.draft }, { onSuccess: () => toast.success('Video updated'), onError });
    }
    setManaging(null);
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const oldIndex = library.videoIds.indexOf(String(active.id));
    const newIndex = library.videoIds.indexOf(String(over.id));
    reorderLibrary.mutate({ id: library._id, videoIds: arrayMove(library.videoIds, oldIndex, newIndex) }, { onError });
  };

  return (
    <div className={styles.page}>
      <Link href={videoLibraryPath} className={styles.back}>
        ← Back to Video Library
      </Link>

      {/* Playlist-style header: the same stacked-thumbnail cover as the
          library list, just bigger, with title/meta and the uploader beside
          it. Capped narrower than the page — only the video grid below
          needs the full width. */}
      <div className={styles.header}>
        <LibraryCover firstVideo={items[0]} size="lg" className={styles.cover} />
        <div className={styles.meta}>
          <input
            key={library.name}
            defaultValue={library.name}
            onBlur={(e) => renameLibrary(e.target.value.trim())}
            className={styles.name}
          />
          <p className={styles.stats}>
            {items.length} video{items.length === 1 ? '' : 's'} · {formatDuration(totalMinutes)}
          </p>
          <button type="button" onClick={() => setConfirmingDelete(true)} className={styles.deleteLibrary}>
            <IconTrash className={styles.trash} /> Delete library
          </button>
        </div>
        <div className={styles.uploader}>
          <LibraryUploader onUploaded={handleUploaded} label="Upload video to this library" />
        </div>
      </div>

      <Card as="section" padding="md" className={styles.videos}>
        <div className={styles.videosHeader}>
          <h2 className={styles.title}>Videos</h2>
          {items.length > 0 && (
            <SearchInput value={query} onChange={setQuery} size="sm" clearable placeholder="Search videos…" className={styles.search} />
          )}
        </div>
        {items.length === 0 && <p className={styles.empty}>No videos in this library yet.</p>}
        {items.length > 0 && visibleItems.length === 0 && <p className={styles.empty}>No videos match your search.</p>}
        {visibleItems.length > 0 && (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={visibleItems.map((v) => v._id)} strategy={rectSortingStrategy}>
              <div className={styles.grid}>
                {visibleItems.map((v) => (
                  <SortableVideoCard
                    key={v._id}
                    video={v}
                    index={items.indexOf(v)}
                    onManage={() => setManaging({ original: v, draft: v })}
                    onDelete={() => setPendingDeleteVideo(v)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </Card>

      {managing && (
        <BunnyVideoPanel
          video={managing.draft}
          onChange={(patch) => setManaging({ ...managing, draft: { ...managing.draft, ...patch } })}
          onClose={closeManagePanel}
        />
      )}

      {pendingDeleteVideo && (
        <ConfirmDialog
          title="Delete this video?"
          message="This can't be undone. A lecture that already picked it keeps its own copy and is unaffected."
          onCancel={() => setPendingDeleteVideo(null)}
          onConfirm={() => handleDeleteVideo(pendingDeleteVideo)}
        />
      )}

      {confirmingDelete && (
        <ConfirmDialog
          title="Delete this library?"
          message={`This deletes all ${items.length} video${items.length === 1 ? '' : 's'} in it too.`}
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={handleDeleteLibrary}
        />
      )}
    </div>
  );
}
