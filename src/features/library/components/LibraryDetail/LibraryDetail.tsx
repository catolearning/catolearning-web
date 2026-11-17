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
  useVideos,
} from '@/features/library/queries/library';
import type { UploadedVideo } from '@/features/library/services/videos';
import { useToast } from '@/shared/ui/Toast';
import { formatDuration } from '@/shared/lib/format';
import { BUNNY_LIBRARY_NAME } from '@/features/library/lib/bunny';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import EmptyState from '@/shared/ui/EmptyState';
import QueryState from '@/shared/ui/QueryState';
import FilterBar, { dateFilter, useListSearch, type ListFilter } from '@/shared/data-table/FilterBar';
import Card from '@/shared/ui/Card';
import { IconTrash } from '@/shared/ui/icons';
import type { Library, Video } from '@/features/library/types';
import VideoSettingsDrawer from '../VideoSettingsDrawer';
import LibraryUploader from '../LibraryUploader';
import LibraryCover from '../LibraryCover';
import SortableVideoCard from '../SortableVideoCard';
import styles from './LibraryDetail.module.css';
import { useUndoDelete } from '@/features/bin';
import LibrarySharing from '@/features/library/components/CollectionSharing/LibrarySharing';

const minutesOf = (video: Video) => Math.round((video.durationSeconds || 0) / 60);

// .../library/[libraryId]/[collectionId] -> .../library/[libraryId]
const parentPath = (pathname: string) => pathname.split('/').slice(0, -1).join('/');

interface LibraryDetailProps {
  libraryId: string;
}

// One collection's own page (a Library row), reached from LibraryCollections
// (or straight after creating it). Uploading happens here, into its Bunny
// collection — a lecture's own picker can only choose
// an already-uploaded video. Videos added to the collection on the bunny.net
// dashboard show up here too (the server syncs from Bunny). A video only
// belongs to one collection, so deleting it here is a real delete (also from
// Bunny), not just an unlink.
const VIDEO_FILTERS: ListFilter<Video>[] = [
  {
    id: 'status',
    label: 'Any status',
    options: [
      { value: 'ready', label: 'Ready' },
      { value: 'processing', label: 'Processing' },
      { value: 'uploading', label: 'Uploading' },
      { value: 'failed', label: 'Failed' },
    ],
    test: (v, value) => v.status === value,
  },
  {
    id: 'captions',
    label: 'Captions or not',
    options: [
      { value: 'yes', label: 'Has captions' },
      { value: 'no', label: 'No captions' },
    ],
    test: (v, value) => v.captions.length > 0 === (value === 'yes'),
  },
  {
    id: 'chapters',
    label: 'Chapters or not',
    options: [
      { value: 'yes', label: 'Has chapters' },
      { value: 'no', label: 'No chapters' },
    ],
    test: (v, value) => v.chapters.length > 0 === (value === 'yes'),
  },
  dateFilter((v) => v.createdAt, 'Uploaded any time'),
];

export default function LibraryDetail({ libraryId }: LibraryDetailProps) {
  const pathname = usePathname();
  const libraryQuery = useLibrary(libraryId);
  const videosQuery = useVideos({ libraryId });

  return (
    <QueryState queries={[libraryQuery, videosQuery]}>
      {(library, videos) =>
        library ? (
          <LibraryPage library={library} videos={videos} />
        ) : (
          <div className={styles.notFound}>
            <EmptyState>Collection not found.</EmptyState>
            <Link href={parentPath(pathname)} className={styles.back}>
              Back to {BUNNY_LIBRARY_NAME}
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
  const undoDelete = useUndoDelete();
  const addVideo = useAddVideoToLibrary();
  const updateLibrary = useUpdateLibrary();
  const reorderLibrary = useReorderLibrary();
  const deleteLibrary = useDeleteLibrary();
  const deleteVideo = useDeleteVideo();

  const [managing, setManaging] = useState<Video | null>(null);
  const [pendingDeleteVideo, setPendingDeleteVideo] = useState<Video | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const videoLibraryPath = parentPath(pathname);
  const videoById = new Map(videos.map((v) => [v._id, v]));
  const items = library.videoIds.flatMap((id) => videoById.get(id) ?? []);
  const list = useListSearch(items, { searchKeys: ['fileName'], searchText: (v) => v.chapters.map((c) => c.label).join(' '), filters: VIDEO_FILTERS });
  const visibleItems = list.filtered;
  const totalMinutes = items.reduce((sum, v) => sum + minutesOf(v), 0);

  const onError = (error: Error) => toast.error(error.message);

  const handleUploaded = (upload: UploadedVideo) =>
    addVideo.mutate({ libraryId: library._id, upload }, { onSuccess: () => toast.success('Video uploaded to collection'), onError });

  const renameLibrary = (name: string) => {
    if (name && name !== library.name) updateLibrary.mutate({ id: library._id, patch: { name } }, { onError });
  };

  // Leave first: once deleted, this page's own query resolves to "not found"
  // and unmounts it, which would drop per-call mutate() callbacks.
  const handleDeleteLibrary = () => {
    router.push(videoLibraryPath);
    deleteLibrary.mutateAsync(library._id).then((result) => undoDelete(result, 'Collection deleted'), onError);
  };

  const handleDeleteVideo = (video: Video) => {
    setPendingDeleteVideo(null);
    deleteVideo.mutate(video._id, { onSuccess: (result) => undoDelete(result, 'Video deleted'), onError });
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
        ← Back to {BUNNY_LIBRARY_NAME}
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
            <IconTrash className={styles.trash} /> Delete collection
          </button>
        </div>
        <div className={styles.uploader}>
          <LibraryUploader libraryId={library._id} onUploaded={handleUploaded} label="Upload video to this collection" />
        </div>
      </div>

      {/* Which educators see it in their panel, and whether they can upload to it. */}
      <LibrarySharing libraryId={library._id} createdByEducatorId={library.createdByEducatorId} />

      <Card as="section" padding="md" className={styles.videos}>
        <div className={styles.videosHeader}>
          <h2 className={styles.title}>Videos</h2>
        </div>
        {items.length > 0 && <FilterBar state={list} placeholder="Search videos or chapters…" />}
        {items.length === 0 && <p className={styles.empty}>No videos in this collection yet.</p>}
        {items.length > 0 && visibleItems.length === 0 && <p className={styles.empty}>No videos match. Try other words or clear the filters.</p>}
        {visibleItems.length > 0 && (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={visibleItems.map((v) => v._id)} strategy={rectSortingStrategy}>
              <div className={styles.grid}>
                {visibleItems.map((v) => (
                  <SortableVideoCard
                    key={v._id}
                    video={v}
                    index={items.indexOf(v)}
                    onManage={() => setManaging(v)}
                    onDelete={() => setPendingDeleteVideo(v)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </Card>

      {managing && <VideoSettingsDrawer video={managing} onClose={() => setManaging(null)} />}

      {pendingDeleteVideo && (
        <ConfirmDialog
          title="Delete this video?"
          message="It moves to the Bin, where you can restore it for 7 days; after that it's deleted from Bunny too. A video used by a lesson can't be deleted."
          onCancel={() => setPendingDeleteVideo(null)}
          onConfirm={() => handleDeleteVideo(pendingDeleteVideo)}
        />
      )}

      {confirmingDelete && (
        <ConfirmDialog
          title="Delete this collection?"
          message={`Its ${items.length} video${items.length === 1 ? '' : 's'} go${items.length === 1 ? 'es' : ''} with it. You can restore it all from the Bin for 7 days.`}
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={handleDeleteLibrary}
        />
      )}
    </div>
  );
}
