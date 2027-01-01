import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { cachedPublic } from '@/server/publicCache';
import { homeVideosInput } from '@/server/schemas';
import { toHomeVideos } from '@/server/serializers';
import { checkYouTubeVideo } from '@/server/youtube';

// The home page's free YouTube lessons: one row holding a list, the main one first. An empty list hides the section.
const ID = 'home';
const load = () => prisma.homeVideos.findUnique({ where: { id: ID } });

export const GET = route(async () => toHomeVideos(await cachedPublic('home-videos', load)), { public: true });

// Saving clears the public cache (route() does for admin writes), so the home page shows it at once.
export const PUT = route(
  async (req) => {
    const input = await parseBody(req, homeVideosInput);
    const saved = new Set(toHomeVideos(await load()).map((v) => v.videoId));
    const videos = await Promise.all(
      input.videos.map(async ({ url: videoId, title }, i) => {
        // One that's already on the page and keeps a title needn't be checked again.
        if (title && saved.has(videoId)) return { videoId, title };
        try {
          return { videoId, title: await checkYouTubeVideo(videoId, title) };
        } catch (error) {
          throw error instanceof ApiError ? new ApiError(error.status, `Video ${i + 1}: ${error.message}`) : error;
        }
      }),
    );
    return toHomeVideos(await prisma.homeVideos.upsert({ where: { id: ID }, create: { id: ID, videos }, update: { videos } }));
  },
  { roles: ['admin'] },
);
