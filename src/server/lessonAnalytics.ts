import 'server-only';
import { ApiError } from '@/api/errors';
import type { CourseAnalytics, LessonAnalytics, Module } from '@/features/courses/types';
import { bunnyConfigured, bunnyHeatmap, listBunnyVideos, type BunnyVideo } from './bunny';
import { idList, prisma } from './db';

// A course's lessons side by side: Bunny's views and retention for each lesson's video, and how
// many of the course's students ticked the lesson off. Bunny's numbers are cached (the video list
// ten minutes, each heatmap an hour), so the page costs a few calls the first time only.

const LIST_MS = 10 * 60_000;
const HEATMAP_MS = 60 * 60_000;
let videosCache: { at: number; value: Promise<Map<string, BunnyVideo>> } | null = null;
const heatmaps = new Map<string, { at: number; value: Promise<number[]> }>();

function videosByGuid() {
  if (videosCache && Date.now() - videosCache.at < LIST_MS) return videosCache.value;
  const value = listBunnyVideos().then((list) => new Map(list.map((v) => [v.guid, v])));
  // A failed call isn't kept, so the next page view tries again.
  value.catch(() => (videosCache = null));
  videosCache = { at: Date.now(), value };
  return value;
}

function retentionOf(guid: string) {
  const hit = heatmaps.get(guid);
  if (hit && Date.now() - hit.at < HEATMAP_MS) return hit.value;
  const value = bunnyHeatmap(guid).then(({ heatmap }) =>
    Object.entries(heatmap ?? {})
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([, pct]) => Math.max(0, Math.min(100, Number(pct) || 0)))
  );
  value.catch(() => heatmaps.delete(guid));
  heatmaps.set(guid, { at: Date.now(), value });
  return value;
}

/** Runs the jobs a few at a time, so a long course doesn't fire dozens of calls at Bunny at once. */
async function inBatches<T, R>(items: T[], size: number, job: (item: T) => Promise<R>) {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(job))));
  return out;
}

export async function courseAnalytics(courseId: string): Promise<CourseAnalytics> {
  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { id: true, courseTitle: true, courseContent: true } });
  if (!course) throw new ApiError(404, 'Course not found');
  const [students, progress] = await Promise.all([
    prisma.enrollment.count({ where: { courseId } }),
    prisma.progress.findMany({ where: { courseId }, select: { lessonCompleted: true } }),
  ]);
  const completedBy = new Map<string, number>();
  for (const p of progress) for (const id of idList(p.lessonCompleted)) completedBy.set(id, (completedBy.get(id) ?? 0) + 1);

  const lessons = (course.courseContent as unknown as Module[]).flatMap((m) =>
    m.moduleContent.flatMap((sub) => sub.submoduleContent.map((lesson) => ({ m, sub, lesson })))
  );

  let error: string | null = null;
  let videos = new Map<string, BunnyVideo>();
  if (bunnyConfigured()) {
    try {
      videos = await videosByGuid();
    } catch (e) {
      error = e instanceof Error ? e.message : 'Couldn’t reach Bunny Stream';
    }
  }

  const rows = await inBatches(lessons, 6, async ({ m, sub, lesson }): Promise<LessonAnalytics> => {
    const videoId = lesson.videoMeta?.videoId || null;
    const video = videoId ? videos.get(videoId) : undefined;
    const retention = video && video.views > 0 ? await retentionOf(video.guid).catch(() => [] as number[]) : [];
    const completed = completedBy.get(lesson.lessonId) ?? 0;
    const below = retention.findIndex((p, i) => i > 0 && p < 50);
    return {
      lessonId: lesson.lessonId,
      moduleTitle: m.moduleTitle,
      submoduleTitle: sub.submoduleTitle,
      lessonTitle: lesson.lessonTitle,
      videoId,
      lengthSeconds: video?.length ?? lesson.videoMeta?.durationSeconds ?? lesson.lessonDuration * 60,
      views: video?.views ?? 0,
      completed,
      completionRate: students ? Math.round((completed / students) * 100) : 0,
      retention,
      averageRetention: retention.length ? Math.round(retention.reduce((s, p) => s + p, 0) / retention.length) : null,
      dropOffAt: below > 0 && retention.length > 1 ? Math.round((below / (retention.length - 1)) * 100) / 100 : null,
    };
  });

  return { courseId: course.id, courseTitle: course.courseTitle, students, lessons: rows, error };
}
