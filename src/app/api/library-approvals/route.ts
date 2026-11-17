import type { PendingUploads } from '@/features/library/types';
import { idList, prisma } from '@/server/db';
import { fileUsage } from '@/server/fileLibrary';
import { route } from '@/server/guard';
import { libraryFileInclude, toLibraryFile, toVideo } from '@/server/serializers';

// Educators' uploads waiting for an admin's approval, with who sent them and where.
export const GET = route(
  async (): Promise<PendingUploads> => {
    const [videos, files, libraries, usage] = await Promise.all([
      prisma.video.findMany({ where: { approval: 'pending' }, include: { uploadedBy: { select: { id: true, name: true } } }, orderBy: { createdAt: 'asc' } }),
      prisma.libraryFile.findMany({ where: { approval: 'pending' }, include: { ...libraryFileInclude, uploadedBy: { select: { id: true, name: true } } }, orderBy: { createdAt: 'asc' } }),
      prisma.library.findMany({ select: { id: true, name: true, videoIds: true } }),
      fileUsage(),
    ]);
    const collectionOf = (videoId: string) => libraries.find((l) => idList(l.videoIds).includes(videoId));
    const by = (e: { id: string; name: string } | null) => (e ? { _id: e.id, name: e.name } : null);
    return {
      videos: videos.map((v) => ({ ...toVideo(v), uploadedBy: by(v.uploadedBy), collection: collectionOf(v.id) ? { _id: collectionOf(v.id)!.id, name: collectionOf(v.id)!.name } : null })),
      files: files.map((f) => ({ ...toLibraryFile(f, usage), uploadedBy: by(f.uploadedBy) })),
    };
  },
  { roles: ['admin'] }
);
