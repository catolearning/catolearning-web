'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { useToast } from '@/shared/ui/Toast';
import { RequireRole } from '@/features/auth';
import { LINK_REFRESH_MS, RateCourse, useCourse, type Course } from '@/features/courses';
import type { EmbedControls } from '@/shared/ui/LessonEmbed';
import Button from '@/shared/ui/Button';
import ProgressBar from '@/shared/ui/ProgressBar';
import QueryState from '@/shared/ui/QueryState';
import Toggle from '@/shared/ui/Toggle';
import cx from '@/shared/lib/cx';
import LessonPlayer, { useFrameFullscreen } from '@/features/enrollments/components/LessonPlayer';
import CourseContents from '@/features/enrollments/components/CourseContents';
import UpNext from '@/features/enrollments/components/UpNext';
import { useMyProgress, useSetLessonComplete } from '@/features/enrollments/queries/progress';
import { clock, outlineOf, secondsOf, type OutlineLesson } from '@/features/enrollments/lib/courseOutline';
import { autoplayNext, lastLesson, savedPosition } from '@/features/enrollments/lib/playerMemory';
import styles from './PlayerView.module.css';

/** A lesson counts as watched at 90%, so skipping the closing credits still finishes it. */
const WATCHED_SHARE = 0.9;
/** How often (in seconds of video) the resume point is written down. */
const SAVE_EVERY_SECONDS = 5;

export default function PlayerView({ courseId }: { courseId: string }) {
  return (
    <RequireRole role="student">
      <PlayerLoader courseId={courseId} />
    </RequireRole>
  );
}

// Player links expire after 10 minutes; refreshing every 5 (and on
// returning to the tab) means the next lesson always gets a working one.
// The lesson that's playing keeps its link, so a refresh never restarts it.
function PlayerLoader({ courseId }: { courseId: string }) {
  const courseQuery = useCourse(courseId, { refreshEveryMs: LINK_REFRESH_MS });
  const progressQuery = useMyProgress();

  return (
    <QueryState queries={[courseQuery, progressQuery]} spinnerSize="lg">
      {(course, progress) =>
        course ? <Player course={course} completedIds={progress.find((p) => p.courseId === courseId)?.lessonCompleted ?? []} /> : notFound()
      }
    </QueryState>
  );
}

interface Playing {
  /** A copy taken when it started, so a link refresh doesn't reload the video. */
  lesson: OutlineLesson;
  startAt: number;
  autoplay: boolean;
}

/** Where a lesson was left, unless that's the very start or the very end. */
function resumePoint(lesson: OutlineLesson) {
  const seconds = savedPosition.get(lesson.lessonId);
  const total = lesson.videoMeta?.durationSeconds || lesson.lessonDuration * 60;
  return seconds > 5 && (!total || seconds < total - 15) ? seconds : 0;
}

// Opens on the lesson in the URL (?lesson=, a reload or a shared link), else
// the last one watched here, else the first not finished.
function firstLesson(courseId: string, playable: OutlineLesson[], completed: Set<string>) {
  const byId = (id: string | null) => (id ? playable.find((l) => l.lessonId === id) : undefined);
  const fromUrl = new URLSearchParams(window.location.search).get('lesson');
  return byId(fromUrl) ?? byId(lastLesson.get(courseId)) ?? playable.find((l) => !completed.has(l.lessonId)) ?? playable[0] ?? null;
}

// The course player: the video (resuming where the student stopped, ticking
// the lesson off at 90% and offering the next one when it ends), the lesson's
// title, navigation and chapters, the course's lessons beside it, and the
// course details with a rating.
function Player({ course, completedIds }: { course: Course; completedIds: string[] }) {
  const toast = useToast();
  const { mutate: setLessonComplete } = useSetLessonComplete();
  const lessons = useMemo(() => outlineOf(course), [course]);
  const playable = useMemo(() => lessons.filter((l) => l.lessonUrl), [lessons]);
  const completed = useMemo(() => new Set(completedIds), [completedIds]);

  // Only rendered in the browser (RequireRole waits for the session), so reading storage here is safe.
  const [playing, setPlaying] = useState<Playing | null>(() => {
    const lesson = firstLesson(course._id, playable, completed);
    return lesson && { lesson, startAt: resumePoint(lesson), autoplay: false };
  });
  const [ended, setEnded] = useState(false);
  const [showResumed, setShowResumed] = useState(Boolean(playing?.startAt));
  const [autoplay, setAutoplay] = useState(autoplayNext.get);
  const controls = useRef<EmbedControls | null>(null);
  const fullscreen = useFrameFullscreen();
  const stageRef = useRef<HTMLDivElement>(null);
  const lastSaved = useRef(0);
  const autoMarked = useRef(new Set<string>());

  const current = playing?.lesson ?? null;
  const index = current ? playable.findIndex((l) => l.lessonId === current.lessonId) : -1;
  const previous = index > 0 ? playable[index - 1] : null;
  const next = index >= 0 && index < playable.length - 1 ? playable[index + 1] : null;
  // Every lesson counts, including any still waiting for its video, so the totals match "Lesson 3 of 9".
  const doneCount = lessons.filter((l) => completed.has(l.lessonId)).length;
  const percent = lessons.length ? Math.round((doneCount / lessons.length) * 100) : 0;
  const isDone = Boolean(current && completed.has(current.lessonId));

  // Remember the lesson, and put it in the URL so a reload stays on it.
  const currentId = current?.lessonId;
  useEffect(() => {
    if (!currentId) return;
    lastLesson.set(course._id, currentId);
    const url = new URL(window.location.href);
    url.searchParams.set('lesson', currentId);
    window.history.replaceState(window.history.state, '', url);
  }, [course._id, currentId]);

  const play = useCallback(
    (lesson: OutlineLesson) => {
      // The newest copy carries a fresh signed link.
      const fresh = lessons.find((l) => l.lessonId === lesson.lessonId) ?? lesson;
      const startAt = resumePoint(fresh);
      setPlaying({ lesson: fresh, startAt, autoplay: true });
      setShowResumed(startAt > 0);
      setEnded(false);
      lastSaved.current = startAt;
      // Picked from further down the page: bring the video back into view.
      if ((stageRef.current?.getBoundingClientRect().top ?? 0) < -80) stageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [lessons]
  );

  const toggleComplete = useCallback(
    (lesson: OutlineLesson, done: boolean) =>
      setLessonComplete({ courseId: course._id, lessonId: lesson.lessonId, done }, { onError: (error) => toast.error(error.message) }),
    [course._id, setLessonComplete, toast]
  );

  // Ticks a lesson off once per visit; if the student un-ticks it, it stays un-ticked.
  const markWatched = (lesson: OutlineLesson) => {
    if (completed.has(lesson.lessonId) || autoMarked.current.has(lesson.lessonId)) return;
    autoMarked.current.add(lesson.lessonId);
    toggleComplete(lesson, true);
  };

  const handleTimeUpdate = (seconds: number, duration: number) => {
    if (!current) return;
    if (Math.abs(seconds - lastSaved.current) >= SAVE_EVERY_SECONDS) {
      lastSaved.current = seconds;
      savedPosition.set(current.lessonId, seconds);
    }
    if (duration > 0 && seconds / duration >= WATCHED_SHARE) markWatched(current);
  };

  const handleEnded = () => {
    if (!current) return;
    markWatched(current);
    savedPosition.clear(current.lessonId);
    setEnded(true);
  };

  const playNext = useCallback(() => next && play(next), [next, play]);
  const replay = useCallback(() => {
    setEnded(false);
    controls.current?.seek(0);
    controls.current?.play();
  }, []);

  const startOver = () => {
    setShowResumed(false);
    controls.current?.seek(0);
  };

  const changeAutoplay = (on: boolean) => {
    setAutoplay(on);
    autoplayNext.set(on);
  };

  const chapters = current?.videoMeta?.chapters ?? [];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/my-enrollments" className={styles.back}>
          ← My Enrollments
        </Link>
        <div className={styles.headerMain}>
          <p className={styles.courseTitle}>{course.courseTitle}</p>
          <div className={styles.progress}>
            <ProgressBar percent={percent} className={styles.progressBar} />
            <span className={styles.progressText}>
              {doneCount} of {lessons.length} lessons done · {percent}%
            </span>
          </div>
        </div>
      </header>

      <div className={styles.layout}>
        <div ref={stageRef} className={styles.stage}>
          {playing ? (
            <LessonPlayer
              key={playing.lesson.lessonId}
              lessonUrl={playing.lesson.lessonUrl!}
              frameRef={fullscreen.frameRef}
              canFullscreen={fullscreen.canFullscreen}
              startAt={playing.startAt}
              autoplay={playing.autoplay}
              controlsRef={controls}
              onTimeUpdate={handleTimeUpdate}
              onEnded={handleEnded}
              overlay={ended && <UpNext key={playing.lesson.lessonId} next={next} autoplay={autoplay} onPlayNext={playNext} onReplay={replay} />}
            />
          ) : (
            <Image className={styles.cover} src={course.courseThumbnail} alt="" width={1056} height={594} priority />
          )}
        </div>

        <div className={styles.info}>
          {current ? (
            <>
              <p className={styles.eyebrow}>
                Lesson {current.number} of {lessons.length} · {current.moduleTitle}
              </p>
              <h1 className={styles.lessonTitle}>{current.lessonTitle}</h1>
              {showResumed && playing && (
                <p className={styles.resumed}>
                  Picked up where you left off, at {clock(playing.startAt)}.{' '}
                  <button type="button" className={styles.link} onClick={startOver}>
                    Start over
                  </button>
                </p>
              )}

              <div className={styles.toolbar}>
                <div className={styles.nav}>
                  <Button variant="secondary" size="sm" disabled={!previous} onClick={() => previous && play(previous)}>
                    ← Previous
                  </Button>
                  <Button variant="secondary" size="sm" disabled={!next} onClick={playNext}>
                    Next →
                  </Button>
                </div>
                <div className={styles.tools}>
                  <span className={styles.autoplay}>
                    <span id="autoplay-label">Autoplay</span>
                    <Toggle checked={autoplay} onChange={changeAutoplay} aria-labelledby="autoplay-label" />
                  </span>
                  {fullscreen.canFullscreen && (
                    <Button variant="ghost" size="sm" onClick={fullscreen.toggle}>
                      Fullscreen
                    </Button>
                  )}
                  <Button
                    variant={isDone ? 'secondary' : 'primary'}
                    size="sm"
                    className={cx(isDone && styles.doneButton)}
                    aria-pressed={isDone}
                    onClick={() => toggleComplete(current, !isDone)}
                  >
                    {isDone ? '✓ Completed' : 'Mark as complete'}
                  </Button>
                </div>
              </div>

              {chapters.length > 0 && (
                <section className={styles.chapters} aria-label="Chapters">
                  <h2 className={styles.sectionTitle}>Chapters</h2>
                  <ol className={styles.chapterList}>
                    {chapters.map((chapter) => (
                      <li key={`${chapter.time}-${chapter.label}`}>
                        <button type="button" className={styles.chapter} onClick={() => controls.current?.seek(secondsOf(chapter.time))}>
                          <span className={styles.chapterTime}>{chapter.time}</span>
                          <span>{chapter.label}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
            </>
          ) : (
            <p className={styles.empty}>The lessons for this course are on their way. Check back soon.</p>
          )}
        </div>

        <CourseContents
          className={styles.contents}
          lessons={lessons}
          modules={course.courseContent.map((m) => m.moduleTitle)}
          currentId={current?.lessonId ?? null}
          completed={completed}
          onPlay={play}
          onToggleComplete={toggleComplete}
        />

        <div className={styles.extras}>
          {lessons.length > 0 && doneCount === lessons.length && (
            <div className={styles.finished} role="status">
              <p className={styles.finishedTitle}>You&apos;ve completed this course. Well done!</p>
              <p>How was it? Your rating helps other students choose.</p>
            </div>
          )}
          <section className={styles.about}>
            <h2 className={styles.sectionTitle}>About this course</h2>
            <p className={styles.byline}>
              {course.courseTitle}
              {course.educator && <> · by {course.educator.name}</>}
            </p>
            <RateCourse course={course} className={styles.rate} />
            {/* .rich-text (styles/globals.css) owns this block's type */}
            <div className={cx('rich-text', styles.description)} dangerouslySetInnerHTML={{ __html: course.courseDescription }} />
          </section>
        </div>
      </div>
    </div>
  );
}
