'use client';

import { useState } from 'react';
import { useVideos } from '@/features/library/queries/library';
import { formatDuration } from '@/shared/lib/format';
import PickerModal from '@/shared/data-table/PickerModal';
import BunnyVideoPanel from '../BunnyVideoPanel';
import { IconTrash, IconSettings, IconVideo } from '@/shared/ui/icons';
import { snapshotVideo } from '@/features/library/lib/bunny';
import type { Video, VideoMeta } from '@/features/library/types';
import styles from './LibraryVideoField.module.css';

// Per-lecture video selector. A lecture only ever picks an already-uploaded
// video from the educator's Video Library pool — it can't upload one itself.
// Videos only enter the pool by being uploaded into a library first (see
// LibraryDetail), so if the pool is empty here, the fix is to go build
// a library, not to upload from this picker.
interface LibraryVideoFieldProps {
  video: VideoMeta | null;
  onChange: (video: VideoMeta | null) => void;
  educatorId: string;
}

export default function LibraryVideoField({ video, onChange, educatorId }: LibraryVideoFieldProps) {
  const { data: videos = [] } = useVideos({ educatorId });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  const pool = videos.filter((v) => v.status === 'ready');

  const selectFromPool = (poolVideo: Video) => {
    onChange(snapshotVideo(poolVideo));
    setPickerOpen(false);
  };

  return (
    <>
      {video?.videoId ? (
        <div className={styles.selected}>
          <span className={styles.dot} />
          <span className={styles.fileName} title={video.videoId}>
            {video.fileName || video.videoId}
          </span>
          <button type="button" onClick={() => setPanelOpen(true)} className={styles.manage} aria-label="Manage video">
            <IconSettings className={styles.icon} />
          </button>
          <button type="button" onClick={() => setPickerOpen(true)} className={styles.replace}>
            Replace
          </button>
          <button type="button" onClick={() => onChange(null)} className={styles.remove} aria-label="Remove video">
            <IconTrash className={styles.icon} />
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setPickerOpen(true)} className={styles.choose}>
          <IconVideo className={styles.icon} />
          Choose from library
        </button>
      )}

      {panelOpen && video && (
        <BunnyVideoPanel video={video} onChange={(patch) => onChange({ ...video, ...patch })} onClose={() => setPanelOpen(false)} />
      )}

      {pickerOpen && (
        <PickerModal
          title="Choose from Video Library"
          items={pool}
          searchKeys={['fileName']}
          renderItem={(v) => (
            <div className={styles.option}>
              <span className={styles.optionName}>{v.fileName}</span>
              <span className={styles.optionDuration}>{formatDuration(Math.round(v.durationSeconds / 60))}</span>
            </div>
          )}
          onSelect={selectFromPool}
          onClose={() => setPickerOpen(false)}
          emptyLabel="No videos yet — go to the Video Library, create one, and upload videos into it."
        />
      )}
    </>
  );
}
