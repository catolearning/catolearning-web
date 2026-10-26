import 'dotenv/config';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import type { Lesson, Module } from '@/features/courses/types';
import type { CaptionTrack, ChapterMarker, VideoMeta } from '@/features/library/types';
import { PrismaClient } from '../src/generated/prisma/client';

// Puts real files behind the seeded library videos: `npm run db:seed:bunny`,
// after `npm run db:seed`. Bunny fetches openly licensed films by URL, then
// the seeded chapters and captions are pushed to it and every course lesson
// gets a video. Safe to rerun: only placeholder GUIDs are uploaded again.

const prisma = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL! }) });
const { BUNNY_LIBRARY_ID: libraryId, BUNNY_API_KEY: apiKey } = process.env;

// Blender open movies (CC BY) and 10-second test clips, used in turn.
const SOURCES = [
  'https://archive.org/download/BigBuckBunny_124/Content/big_buck_bunny_720p_surround.mp4',
  'https://archive.org/download/Sintel/sintel-2048-surround.mp4',
  'https://download.blender.org/demo/movies/ToS/tears_of_steel_720p.mov',
  'https://download.blender.org/ED/ED_1024.avi',
  'https://test-videos.co.uk/vids/jellyfish/mp4/h264/720/Jellyfish_720_10s_5MB.mp4',
  'https://download.blender.org/demo/movies/Cycles_Demoreel_2015.mov',
  'https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/720/Big_Buck_Bunny_720_10s_5MB.mp4',
  'https://test-videos.co.uk/vids/sintel/mp4/h264/720/Sintel_720_10s_5MB.mp4',
];
const PLACEHOLDER = 'seed-video-';
const POLL_MS = 15_000;
const TIMEOUT_MS = 45 * 60_000;

async function bunny<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`https://video.bunnycdn.com/library/${libraryId}${path}`, {
    method,
    headers: { AccessKey: apiKey!, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Bunny ${method} ${path} failed (${res.status}): ${await res.text()}`);
  return res.status === 204 ? (undefined as T) : res.json();
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const vttTime = (s: number) => `00:${mmss(s).padStart(5, '0')}.000`;

// Seeded chapter times were written for longer lectures, so they're
// respaced evenly across the real video, keeping their labels.
const fitChapters = (chapters: ChapterMarker[], duration: number): ChapterMarker[] =>
  chapters.map((c, i) => ({ label: c.label, time: mmss(Math.floor((duration * i) / chapters.length)) }));

const CAPTION_TEXT: Record<string, string> = { en: 'Test captions', ml: 'പരീക്ഷണ അടിക്കുറിപ്പുകൾ' };
const captionFile = (title: string, track: CaptionTrack, duration: number) => {
  const step = Math.max(5, Math.floor(duration / 6));
  const cues = [];
  for (let t = 0, n = 1; t + 1 < duration; t += step, n++) cues.push(`${vttTime(t)} --> ${vttTime(Math.min(t + step, duration))}\n${title}: ${CAPTION_TEXT[track.language] ?? track.label} ${n}`);
  return `WEBVTT\n\n${cues.join('\n\n')}\n`;
};

async function upload() {
  const rows = await prisma.video.findMany({ where: { videoId: { startsWith: PLACEHOLDER } }, orderBy: { id: 'asc' } });
  for (const [i, row] of rows.entries()) {
    const { id: guid } = await bunny<{ id: string }>('POST', '/videos/fetch', { url: SOURCES[i % SOURCES.length], title: row.fileName.replace(/\.[^/.]+$/, '') });
    await prisma.video.update({ where: { id: row.id }, data: { videoId: guid, status: 'processing', durationSeconds: 0, fileSizeBytes: 0 } });
    console.log(`Fetching "${row.fileName}" into Bunny (${guid})`);
  }
}

// Waits for Bunny to encode the seeded videos, then copies their real
// duration and size onto the rows.
async function waitForEncoding() {
  const started = Date.now();
  for (;;) {
    const pending = await prisma.video.findMany({ where: { id: { startsWith: 'vid_' }, status: { in: ['uploading', 'processing'] } } });
    if (!pending.length) return;
    if (Date.now() - started > TIMEOUT_MS) throw new Error(`${pending.length} video(s) still encoding; rerun the script later`);
    for (const row of pending) {
      const video = await bunny<{ status: number; length: number; storageSize: number }>('GET', `/videos/${row.videoId}`);
      const status = video.status === 3 || video.status === 4 ? 'ready' : video.status === 5 || video.status === 6 ? 'failed' : null;
      if (!status) continue;
      await prisma.video.update({ where: { id: row.id }, data: { status, durationSeconds: Math.round(video.length), fileSizeBytes: video.storageSize } });
      console.log(`${status === 'ready' ? 'Ready' : 'FAILED'}: ${row.fileName}`);
    }
    console.log(`${pending.length} still encoding…`);
    await sleep(POLL_MS);
  }
}

async function pushSettings() {
  const rows = await prisma.video.findMany({ where: { id: { startsWith: 'vid_' }, status: 'ready' } });
  for (const row of rows) {
    const chapters = fitChapters(row.chapters as unknown as ChapterMarker[], row.durationSeconds);
    if (chapters.length) {
      const starts = chapters.map((c, i) => Math.floor((row.durationSeconds * i) / chapters.length));
      await bunny('POST', `/videos/${row.videoId}`, {
        chapters: chapters.map((c, i) => ({ title: c.label, start: starts[i], end: starts[i + 1] ?? row.durationSeconds })),
      });
    }
    for (const track of row.captions as unknown as CaptionTrack[]) {
      const file = captionFile(row.fileName.replace(/\.[^/.]+$/, ''), track, row.durationSeconds);
      await bunny('POST', `/videos/${row.videoId}/captions/${track.language}`, { label: track.label, captionsFile: Buffer.from(file).toString('base64') });
    }
    if (row.thumbnailFrame) await bunny('POST', `/videos/${row.videoId}/thumbnail?thumbnailUrl=thumbnail_${row.thumbnailFrame}.jpg`);
    await prisma.video.update({ where: { id: row.id }, data: { chapters: chapters as object[] } });
  }
}

// Every lesson plays a Bunny video: the one named after it if there is one,
// otherwise the full-length films in turn.
async function linkLessons() {
  const rows = await prisma.video.findMany({ where: { id: { startsWith: 'vid_' }, status: 'ready' }, orderBy: { id: 'asc' } });
  const meta = (row: (typeof rows)[number]): VideoMeta => ({
    fileName: row.fileName,
    videoId: row.videoId,
    durationSeconds: row.durationSeconds,
    status: row.status,
    thumbnailFrame: row.thumbnailFrame,
    chapters: row.chapters as unknown as ChapterMarker[],
    captions: row.captions as unknown as CaptionTrack[],
  });
  const byTitle = new Map(rows.map((r) => [r.fileName.replace(/\.[^/.]+$/, ''), r]));
  const films = rows.filter((r) => r.durationSeconds >= 60);
  if (!films.length) throw new Error('No ready videos to link lessons to');

  // Lessons an admin pointed at another video are left alone.
  const seeded = new Set(rows.map((r) => r.videoId));
  let next = 0;
  const link = (lesson: Lesson): Lesson => {
    if (lesson.videoMeta && !seeded.has(lesson.videoMeta.videoId)) return lesson;
    const row = byTitle.get(lesson.lessonTitle) ?? films[next++ % films.length];
    return { ...lesson, lessonUrl: null, lessonDuration: Math.round(row.durationSeconds / 60) || 1, videoMeta: meta(row) };
  };
  for (const course of await prisma.course.findMany()) {
    const content = (course.courseContent as unknown as Module[]).map((mod) => ({
      ...mod,
      moduleContent: mod.moduleContent.map((sub) => ({ ...sub, submoduleContent: sub.submoduleContent.map(link) })),
    }));
    await prisma.course.update({ where: { id: course.id }, data: { courseContent: content as unknown as object[] } });
  }
  console.log(`Linked lessons in every course to ${rows.length} Bunny videos.`);
}

async function main() {
  if (!libraryId || !apiKey) throw new Error('Set BUNNY_LIBRARY_ID and BUNNY_API_KEY in .env first');
  await upload();
  await waitForEncoding();
  await pushSettings();
  await linkLessons();
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
