import type { VideoAnalytics } from '@/features/library/services/videos';
import { getBunnyStatistics, getBunnyVideo } from '@/server/bunny';
import { route } from '@/server/guard';
import { ownedVideoByGuid } from '@/server/library';

const DAYS = 7;

export const GET = route<{ guid: string }>(
  async (_req, { params, caller }): Promise<VideoAnalytics> => {
    await ownedVideoByGuid(params.guid, caller);
    const since = new Date(Date.now() - DAYS * 86_400_000);
    const [video, stats] = await Promise.all([getBunnyVideo(params.guid), getBunnyStatistics(params.guid, since)]);
    const daily = Object.entries(stats.viewsChart ?? {})
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, views]) => views);
    return {
      views: video.views,
      watchMinutes: Math.round(video.totalWatchTime / 60),
      avgCompletionPercent: video.length ? Math.min(100, Math.round((video.averageWatchTime / video.length) * 100)) : 0,
      dailyViews: [...Array(Math.max(0, DAYS - daily.length)).fill(0), ...daily].slice(-DAYS),
    };
  },
  { roles: ['instructor', 'admin'] }
);
