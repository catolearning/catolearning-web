'use client';

import { useCallback } from 'react';
import { LibraryUploader, thumbnailStyle, type UploadedVideo } from '@/features/library';
import MediaRow from '@/features/educator/components/MediaRow';
import { useDeleteVideo, useEducatorMedia, useRegisterVideo, useRenameVideo } from '@/features/educator/queries/media';
import { formatDurationShort, formatFileSize } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import styles from '../EducatorMediaView.module.css';

const STATUS_NOTE = { uploading: 'Uploading…', processing: 'Processing on Bunny… It can be used once it’s ready.', failed: 'Encoding failed. Delete it and upload it again.' } as const;

// The educator's own videos: upload (straight to Bunny, into their own collection), rename, delete.
// They drag them onto lessons in their course editor.
export default function EducatorVideosView() {
  const mediaQuery = useEducatorMedia();
  const register = useRegisterVideo();
  const rename = useRenameVideo();
  const remove = useDeleteVideo();
  const toast = useToast();
  const onUploaded = useCallback(
    (upload: UploadedVideo) =>
      register.mutate(upload, {
        onSuccess: () => toast.success(`“${upload.fileName}” is ready to use in your lessons`),
        onError: (e) => toast.error(e.message),
      }),
    // The mutation object changes every render; mutate itself is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [register.mutate, toast]
  );

  return (
    <QueryState queries={[mediaQuery]}>
      {({ videos, uploadsReady, team }) => (
        <div className={styles.page}>
          <p className={styles.lead}>
            Upload your lesson videos here. They go straight to our video host and only you and the admins see them. In your course editor, drag one onto a
            lesson to use it.
          </p>
          {uploadsReady ? (
            <LibraryUploader libraryId="" scope="educator" onUploaded={onUploaded} label="Upload videos" />
          ) : (
            <p className={styles.off}>Video uploads aren’t set up on this server yet.</p>
          )}
          <h2 className={styles.heading}>{`Your videos (${videos.length})`}</h2>
          {videos.length ? (
            <ul className={styles.list}>
              {videos.map((v) => (
                <MediaRow
                  key={v._id}
                  noun="video"
                  title={v.fileName}
                  meta={`${formatDurationShort(Math.round(v.durationSeconds / 60))} · ${formatFileSize(v.fileSizeBytes)}`}
                  thumbnail={thumbnailStyle(v)}
                  note={v.status === 'ready' ? undefined : STATUS_NOTE[v.status]}
                  onRename={(name) => rename.mutateAsync({ id: v._id, name })}
                  onDelete={() => remove.mutateAsync(v._id)}
                />
              ))}
            </ul>
          ) : (
            <p className={styles.lead}>No videos yet.</p>
          )}
          {team && (
            <>
              <h2 className={styles.heading}>{`From your team: ${team.name}`}</h2>
              <p className={styles.lead}>Your teammates’ videos. Use them in your lessons from the course editor; only the person who uploaded one can rename or delete it.</p>
              {team.members.some((m) => m.videos.length) ? (
                <ul className={styles.list}>
                  {team.members.flatMap((m) =>
                    m.videos.map((v) => (
                      <MediaRow
                        key={v._id}
                        noun="video"
                        title={v.fileName}
                        meta={`by ${m.educator.name} · ${formatDurationShort(Math.round(v.durationSeconds / 60))}`}
                        thumbnail={thumbnailStyle(v)}
                        note={v.status === 'ready' ? undefined : STATUS_NOTE[v.status]}
                      />
                    ))
                  )}
                </ul>
              ) : (
                <p className={styles.lead}>Your teammates haven’t uploaded videos yet.</p>
              )}
            </>
          )}
        </div>
      )}
    </QueryState>
  );
}
