import type { Course, Lesson } from '@/features/courses';

/** A lesson with where it sits in the course, for the player. */
export interface OutlineLesson extends Lesson {
  /** 1-based position across the whole course. */
  number: number;
  moduleIndex: number;
  moduleTitle: string;
  submoduleTitle: string;
}

/** Every lesson in watching order (module > submodule > lesson). */
export function outlineOf(course: Course): OutlineLesson[] {
  const lessons: OutlineLesson[] = [];
  course.courseContent.forEach((mod, moduleIndex) =>
    mod.moduleContent.forEach((sub) =>
      sub.submoduleContent.forEach((lesson) =>
        lessons.push({ ...lesson, number: lessons.length + 1, moduleIndex, moduleTitle: mod.moduleTitle, submoduleTitle: sub.submoduleTitle })
      )
    )
  );
  return lessons;
}

/** "27m", "1h 5m". */
export function shortDuration(minutes: number) {
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  return hours ? `${hours}h${total % 60 ? ` ${total % 60}m` : ''}` : `${total}m`;
}

/** Seconds -> "4:05" or "1:02:09". */
export function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const [h, m, sec] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

/** A chapter's "mm:ss" or "h:mm:ss" -> seconds. */
export const secondsOf = (time: string) => time.split(':').reduce((total, part) => total * 60 + (Number(part) || 0), 0);
