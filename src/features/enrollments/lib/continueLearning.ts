import type { Course } from '@/features/courses';
import type { CourseProgress } from '@/features/enrollments/types';
import { outlineOf, type OutlineLesson } from './courseOutline';
import { lastLesson, recentCourse, savedPosition } from './playerMemory';

export interface ContinuePick {
  course: Course;
  lesson: OutlineLesson;
  lessonCount: number;
  /** Share of the course's lessons done, 0–100. */
  percent: number;
  doneCount: number;
  /** Every lesson in order, for a lesson-by-lesson progress strip. */
  states: ('done' | 'current' | 'todo')[];
  /** Seconds already watched of this lesson (0 if it starts fresh). */
  watchedSeconds: number;
  /** The lesson's length in seconds. */
  totalSeconds: number;
  /** False for a course the student hasn't opened yet. */
  started: boolean;
}

/**
 * The one lesson to put in front of a student: in the course they watched
 * last (in this browser), else the enrolled course they're furthest into,
 * else one they haven't started. Within it, the lesson they stopped in, or
 * if that's done, the next unfinished one. Finished courses are skipped.
 */
export function pickContinue(courses: Course[], progress: CourseProgress[]): ContinuePick | null {
  const doneIn = (courseId: string) => new Set(progress.find((p) => p.courseId === courseId)?.lessonCompleted ?? []);
  const recent = recentCourse.get();

  const candidates = courses
    .map((course) => {
      const lessons = outlineOf(course);
      const done = doneIn(course._id);
      const doneCount = lessons.filter((l) => done.has(l.lessonId)).length;
      return { course, lessons, done, doneCount, last: lastLesson.get(course._id) };
    })
    .filter((c) => c.lessons.some((l) => l.lessonUrl && !c.done.has(l.lessonId)))
    .sort((a, b) => Number(b.course._id === recent) - Number(a.course._id === recent) || Number(Boolean(b.last)) - Number(Boolean(a.last)) || b.doneCount - a.doneCount);

  const pick = candidates[0];
  if (!pick) return null;
  const { course, lessons, done, doneCount, last } = pick;
  const playable = lessons.filter((l) => l.lessonUrl);
  const lastIndex = playable.findIndex((l) => l.lessonId === last);
  const unfinished = (l: OutlineLesson) => !done.has(l.lessonId);
  const lesson =
    (lastIndex >= 0 && unfinished(playable[lastIndex]) ? playable[lastIndex] : undefined) ??
    playable.slice(Math.max(lastIndex, 0)).find(unfinished) ??
    playable.find(unfinished)!;

  const totalSeconds = lesson.videoMeta?.durationSeconds || lesson.lessonDuration * 60;
  const watched = savedPosition.get(lesson.lessonId);
  return {
    course,
    lesson,
    lessonCount: lessons.length,
    percent: lessons.length ? Math.round((doneCount / lessons.length) * 100) : 0,
    doneCount,
    states: lessons.map((l) => (l.lessonId === lesson.lessonId ? 'current' : done.has(l.lessonId) ? 'done' : 'todo')),
    watchedSeconds: watched < totalSeconds ? watched : 0,
    totalSeconds,
    started: Boolean(last) || doneCount > 0,
  };
}
