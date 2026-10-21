import { ApiError } from '@/api/errors';
import { addBunnyCaption } from '@/server/bunny';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { refreshLessonsUsing } from '@/server/library';
import { captionInput } from '@/server/schemas';
import { toVideo } from '@/server/serializers';

const MAX_BYTES = 1024 * 1024;

// Same shape as CaptionTrack; a type alias so Prisma accepts it as JSON.
type Track = { language: string; label: string };

// Adds a caption track (form data: file, language, label). One track per
// language; uploading the same language again replaces it.
export const POST = route<{ id: string }>(
  async (req, { params }) => {
    const form = await req.formData().catch(() => null);
    const file = form?.get('file');
    if (!(file instanceof File)) throw new ApiError(400, 'Choose a caption file');
    if (file.size > MAX_BYTES) throw new ApiError(413, 'Caption files can be at most 1 MB');
    const text = await file.text();
    // WebVTT starts with "WEBVTT"; SRT with a cue number and a timing line.
    if (!/^﻿?WEBVTT/.test(text) && !/^﻿?\s*\d+\s*\r?\n\d{2}:\d{2}:\d{2}[,.]\d{3} -->/.test(text)) {
      throw new ApiError(415, 'Upload a WebVTT (.vtt) or SubRip (.srt) caption file');
    }
    const { language, label } = captionInput.parse({ language: form?.get('language'), label: form?.get('label') });

    const video = await prisma.video.findUnique({ where: { id: params.id } });
    if (!video) throw new ApiError(404, 'video not found');
    await addBunnyCaption(video.videoId, language, label, text);
    const captions = (video.captions as Track[]).filter((c) => c.language !== language);
    const row = await prisma.video.update({ where: { id: video.id }, data: { captions: [...captions, { language, label }] } });
    await refreshLessonsUsing(row);
    return toVideo(row);
  },
  { roles: ['admin'] }
);
