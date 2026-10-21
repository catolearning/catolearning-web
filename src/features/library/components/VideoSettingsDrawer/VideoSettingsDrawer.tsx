'use client';

import { useState } from 'react';
import { useUpdateVideo } from '@/features/library/queries/library';
import { useToast } from '@/shared/ui/Toast';
import BunnyVideoPanel from '../BunnyVideoPanel';
import type { Video, VideoPatch } from '@/features/library/types';

interface VideoSettingsDrawerProps {
  video: Video;
  /** Gets the latest version of the video (saved, or as edited if saving failed). */
  onClose: (video: Video) => void;
}

const patchOf = ({ fileName, chapters, thumbnailFrame }: Video): VideoPatch => ({ fileName, chapters, thumbnailFrame });

// Edits a local copy of the video and saves it once, on close, rather than
// one request per keystroke. Used from the library page and from a lesson.
export default function VideoSettingsDrawer({ video, onClose }: VideoSettingsDrawerProps) {
  const [draft, setDraft] = useState(video);
  const updateVideo = useUpdateVideo();
  const toast = useToast();

  const close = () => {
    const patch = patchOf(draft);
    if (JSON.stringify(patch) === JSON.stringify(patchOf(video))) return onClose(draft);
    updateVideo.mutate(
      { id: video._id, patch },
      {
        onSuccess: (saved) => {
          toast.success('Video updated');
          onClose(saved);
        },
        // Keep the drawer open so the admin can fix what Bunny rejected.
        onError: (error) => toast.error(error.message),
      }
    );
  };

  return <BunnyVideoPanel video={draft} onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))} onClose={close} />;
}
