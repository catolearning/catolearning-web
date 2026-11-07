// What the player remembers in this browser, so a student picks up exactly
// where they left off: the last lesson per course, the second reached in
// each lesson, and whether the next lesson should autoplay. Storage can be
// blocked (private mode), so every access is guarded and falls back.

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Not remembered; the player still works.
  }
};

export const lastLesson = {
  get: (courseId: string) => read(`player:last:${courseId}`),
  set: (courseId: string, lessonId: string) => write(`player:last:${courseId}`, lessonId),
};

/** Seconds into a lesson's video. Cleared when the lesson is finished, so a rewatch starts at 0. */
export const savedPosition = {
  get: (lessonId: string) => Number(read(`player:pos:${lessonId}`)) || 0,
  set: (lessonId: string, seconds: number) => write(`player:pos:${lessonId}`, String(Math.floor(seconds))),
  clear: (lessonId: string) => write(`player:pos:${lessonId}`, null),
};

export const autoplayNext = {
  get: () => read('player:autoplay') !== 'off',
  set: (on: boolean) => write('player:autoplay', on ? 'on' : 'off'),
};

/** Theater mode: the lesson list hidden for a bigger video (desktop). */
export const theaterMode = {
  get: () => read('player:theater') === 'on',
  set: (on: boolean) => write('player:theater', on ? 'on' : null),
};

/** The course watched most recently in this browser, for the Continue learning card. */
export const recentCourse = {
  get: () => read('player:recent'),
  set: (courseId: string) => write('player:recent', courseId),
};

/** The player's look: light with a dark cinema strip, unless the student switched to dark. */
export const playerTheme = {
  get: (): 'dark' | 'light' => (read('player:theme') === 'dark' ? 'dark' : 'light'),
  set: (theme: 'dark' | 'light') => write('player:theme', theme === 'dark' ? 'dark' : null),
};
