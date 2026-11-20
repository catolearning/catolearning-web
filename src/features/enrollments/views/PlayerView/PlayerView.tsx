'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { useToast } from '@/shared/ui/Toast';
import { RequireRole, useAuth } from '@/features/auth';
import { LINK_REFRESH_MS, RateCourse, hasEnded, useCourse, type Course } from '@/features/courses';
import type { EmbedControls } from '@/shared/ui/LessonEmbed';
import Button from '@/shared/ui/Button';
import QueryState from '@/shared/ui/QueryState';
import Toggle from '@/shared/ui/Toggle';
import cx from '@/shared/lib/cx';
import { IconChevronLeft, IconMoon, IconSun } from '@/shared/ui/icons';
import LessonPlayer from '@/features/enrollments/components/LessonPlayer';
import CourseContents from '@/features/enrollments/components/CourseContents';
import UpNext from '@/features/enrollments/components/UpNext';
import ProgressRing from '@/features/enrollments/components/ProgressRing';
import { useMyProgress, useSetLessonComplete } from '@/features/enrollments/queries/progress';
import { useMyEnrollments } from '@/features/enrollments/queries/enrollments';
import { formatDate } from '@/shared/lib/format';
import { clock, outlineOf, secondsOf, type OutlineLesson } from '@/features/enrollments/lib/courseOutline';
import { autoplayNext, lastLesson, playerTheme, recentCourse, savedPosition, theaterMode } from '@/features/enrollments/lib/playerMemory';
import styles from './PlayerView.module.css';

/** A lesson counts as watched at 90%, so skipping the closing credits still finishes it. */
const WATCHED_SHARE = 0.9;
/** How often (in seconds of video) the resume point is written down. */
const SAVE_EVERY_SECONDS = 5;

type ChapterMarker = NonNullable<OutlineLesson['videoMeta']>['chapters'][number];

export default function PlayerView({ courseId }: { courseId: string }) {
  // The page's shape while the session loads, instead of a blank screen.
  const { isReady } = useAuth();
  if (!isReady) return <PlayerSkeleton />;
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
  const enrollmentsQuery = useMyEnrollments();

  const queries = [courseQuery, progressQuery, enrollmentsQuery] as const;
  if (queries.some((q) => q.isPending) && !queries.some((q) => q.error)) return <PlayerSkeleton />;
  return (
    <QueryState queries={[courseQuery, progressQuery, enrollmentsQuery]} spinnerSize="lg">
      {(course, progress) => {
        if (!course) return notFound();
        const enrollment = enrollmentsQuery.enrollmentIn(course._id);
        const access: Access = !enrollment ? { kind: 'none' } : hasEnded(enrollment.expiresAt) ? { kind: 'ended', on: enrollment.expiresAt! } : { kind: 'enrolled' };
        return <Player course={course} access={access} completedIds={progress.find((p) => p.courseId === courseId)?.lessonCompleted ?? []} />;
      }}
    </QueryState>
  );
}

/** Whether the student may watch every lesson: the server only sends videos they may play, so the page says why the rest are locked. */
type Access = { kind: 'enrolled' } | { kind: 'none' } | { kind: 'ended'; on: string };

// A strip above the player for students without access: free previews still play, everything else is locked.
function AccessNote({ access, course }: { access: Access; course: Course }) {
  if (access.kind === 'enrolled') return null;
  const ended = access.kind === 'ended';
  return (
    <div className={styles.accessNote} role="status">
      <p>
        {ended
          ? `Your access to this course ended on ${formatDate(access.on)}. Renew it to watch every lesson again.`
          : 'You’re not enrolled in this course yet, so only its free previews play here.'}
      </p>
      <Link href={ended ? `/checkout/${course._id}` : `/course/${course.slug}`} className={styles.accessAction}>
        {ended ? 'Renew access' : 'See the course'}
      </Link>
    </div>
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
function Player({ course, access, completedIds }: { course: Course; access: Access; completedIds: string[] }) {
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
  const [theater, setTheater] = useState(theaterMode.get);
  const [theme, setTheme] = useState(playerTheme.get);
  const [activeChapter, setActiveChapter] = useState(-1);
  const controls = useRef<EmbedControls | null>(null);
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
  const chapters = useMemo(() => current?.videoMeta?.chapters ?? [], [current]);

  // Remember the lesson, and put it in the URL so a reload stays on it.
  const currentId = current?.lessonId;
  useEffect(() => {
    if (!currentId) return;
    lastLesson.set(course._id, currentId);
    recentCourse.set(course._id);
    const url = new URL(window.location.href);
    url.searchParams.set('lesson', currentId);
    window.history.replaceState(window.history.state, '', url);
  }, [course._id, currentId]);

  // The tab shows what's playing.
  const currentTitle = current?.lessonTitle;
  useEffect(() => {
    document.title = currentTitle ? `${currentTitle} · ${course.courseTitle} — catolearning` : `${course.courseTitle} — catolearning`;
  }, [currentTitle, course.courseTitle]);

  const play = useCallback(
    (lesson: OutlineLesson) => {
      // The newest copy carries a fresh signed link.
      const fresh = lessons.find((l) => l.lessonId === lesson.lessonId) ?? lesson;
      const startAt = resumePoint(fresh);
      setPlaying({ lesson: fresh, startAt, autoplay: true });
      setShowResumed(startAt > 0);
      setEnded(false);
      setActiveChapter(-1);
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
    // The chapter being watched: the last one that has started.
    setActiveChapter(chapters.findLastIndex((c) => secondsOf(c.time) <= seconds + 0.5));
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

  // A phone held sideways fills the screen with the video, but after the
  // student shrinks it from fullscreen, the page stays normal until the phone
  // has been upright again (else shrinking would seem to do nothing).
  const [autoFill, setAutoFill] = useState(true);
  useEffect(() => {
    const landscape = window.matchMedia('(orientation: landscape)');
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && landscape.matches) setAutoFill(false);
    };
    const onTurn = () => {
      if (!landscape.matches) setAutoFill(true);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    landscape.addEventListener('change', onTurn);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      landscape.removeEventListener('change', onTurn);
    };
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    playerTheme.set(nextTheme);
  };

  const toggleTheater = useCallback(() => {
    setTheater((on) => {
      theaterMode.set(!on);
      return !on;
    });
  }, []);

  const seekToChapter = (index: number) => {
    setActiveChapter(index);
    controls.current?.seek(secondsOf(chapters[index].time));
    controls.current?.play();
  };

  // Shortcuts while the page (not the video) has focus; the video keeps its own (space, arrows).
  const goPrevious = useCallback(() => previous && play(previous), [previous, play]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.ctrlKey || event.metaKey || event.altKey || target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      const key = event.key.toLowerCase();
      if (key === 'n') playNext();
      else if (key === 'p') goPrevious();
      else if (key === 't' && window.matchMedia('(min-width: 1024px)').matches) toggleTheater();
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playNext, goPrevious, toggleTheater]);

  return (
    <div className={cx(styles.shell, theme === 'dark' && styles.dark)}>
      <header className={cx(styles.topbar, theme === 'light' && styles.ink)}>
        <div className={styles.topbarInner}>
          <Link href="/my-enrollments" className={styles.back} aria-label="Back to My learning">
            <IconChevronLeft />
            <span className={styles.backText}>My learning</span>
          </Link>
          <span className={styles.divider} aria-hidden="true" />
          <p className={styles.courseTitle}>{course.courseTitle}</p>
          <div className={styles.topActions}>
            <span className={styles.progress}>
              <ProgressRing percent={percent} label={`${doneCount} of ${lessons.length} lessons done`} />
              <span className={styles.progressText} aria-hidden="true">
                {doneCount}/{lessons.length} done
              </span>
            </span>
            <button
              type="button"
              className={styles.themeButton}
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? <IconSun /> : <IconMoon />}
            </button>
            <button type="button" className={styles.theaterButton} aria-pressed={theater} onClick={toggleTheater} title="Theater mode (T)">
              {theater ? 'Show lessons' : 'Hide lessons'}
            </button>
          </div>
        </div>
      </header>

      <div className={styles.page}>
        <AccessNote access={access} course={course} />
        <div className={cx(styles.layout, theater && styles.theater)}>
          <div ref={stageRef} className={cx(styles.stage, styles.ink, autoFill && styles.autoFill)}>
            {playing ? (
              <LessonPlayer
                key={playing.lesson.lessonId}
                lessonUrl={playing.lesson.lessonUrl!}
                startAt={playing.startAt}
                autoplay={playing.autoplay}
                controlsRef={controls}
                onTimeUpdate={handleTimeUpdate}
                onEnded={handleEnded}
                overlay={
                  ended && (
                    <UpNext
                      key={playing.lesson.lessonId}
                      next={next}
                      autoplay={autoplay}
                      onPlayNext={playNext}
                      onReplay={replay}
                      onRate={() => document.getElementById('rate-course')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                      practice={course.includedSeries?.[0] ? { href: `/mock-tests/series/${course.includedSeries[0].slug}`, title: course.includedSeries[0].title } : null}
                    />
                  )
                }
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
                  <Button variant="secondary" size="sm" className={styles.prev} disabled={!previous} onClick={goPrevious} title={previous ? `Previous: ${previous.lessonTitle} (P)` : undefined}>
                    ← Previous
                  </Button>
                  <Button
                    variant={isDone ? 'secondary' : 'primary'}
                    size="sm"
                    className={cx(styles.complete, isDone && styles.doneButton)}
                    aria-pressed={isDone}
                    onClick={() => toggleComplete(current, !isDone)}
                  >
                    {isDone ? '✓ Completed' : 'Mark complete'}
                  </Button>
                  <Button variant="secondary" size="sm" className={styles.next} disabled={!next} onClick={playNext} title={next ? `Next: ${next.lessonTitle} (N)` : undefined}>
                    Next →
                  </Button>
                  <div className={styles.tools}>
                    {/* Phones and tablets: the lesson list sits below the course details, so a way straight to it. */}
                    <a href="#course-contents" className={styles.jumpToLessons}>
                      {`All lessons · ${doneCount}/${lessons.length} done`}
                    </a>
                    <span className={styles.autoplay}>
                      <span id="autoplay-label">Autoplay next</span>
                      <Toggle checked={autoplay} onChange={changeAutoplay} aria-labelledby="autoplay-label" />
                    </span>
                  </div>
                </div>

                {chapters.length > 0 && (
                  <ChapterChips chapters={chapters} active={activeChapter} onSeek={seekToChapter} />
                )}
              </>
            ) : (
              <p className={styles.empty}>
                {access.kind === 'enrolled' ? 'The lessons for this course are on their way. Check back soon.' : 'The lessons unlock once you have access to this course.'}
              </p>
            )}
          </div>

          <CourseContents
            id="course-contents"
            className={styles.contents}
            lessons={lessons}
            modules={course.courseContent.map((m) => m.moduleTitle)}
            currentId={current?.lessonId ?? null}
            completed={completed}
            onPlay={play}
            onToggleComplete={toggleComplete}
            onClose={toggleTheater}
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
              <div id="rate-course">
                <RateCourse course={course} className={styles.rate} />
              </div>
              {/* .rich-text (styles/globals.css) owns this block's type */}
              <div className={cx('rich-text', styles.description)} dangerouslySetInnerHTML={{ __html: course.courseDescription }} />
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}


// The lesson's chapters as a row of chips: wrapping on wide screens, one
// swipeable line on phones. The one being watched is highlighted (and kept
// in view) as the video plays.
function ChapterChips({ chapters, active, onSeek }: { chapters: ChapterMarker[]; active: number; onSeek: (index: number) => void }) {
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const chip = list?.children[active] as HTMLElement | undefined;
    if (!list || !chip || list.scrollWidth <= list.clientWidth) return;
    list.scrollTo({ left: chip.offsetLeft - list.offsetLeft - 16, behavior: 'smooth' });
  }, [active]);

  return (
    <section className={styles.chapters} aria-labelledby="chapters-heading">
      <h2 id="chapters-heading" className={styles.sectionTitle}>
        Chapters <span className={styles.count}>{chapters.length}</span>
      </h2>
      <ol ref={listRef} className={styles.chapterList}>
        {chapters.map((chapter, index) => (
          <li key={`${chapter.time}-${chapter.label}`}>
            <button
              type="button"
              className={cx(styles.chip, index === active && styles.chipActive)}
              aria-current={index === active ? 'time' : undefined}
              onClick={() => onSeek(index)}
            >
              <span className={styles.chipTime}>{chapter.time}</span>
              <span className={styles.chipLabel}>{chapter.label}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

// The page's layout in grey while the session and course load.
function PlayerSkeleton() {
  return (
    // The default look (light with the dark cinema strip).
    <div className={styles.shell} aria-busy="true" aria-label="Loading the course">
      <div className={cx(styles.topbar, styles.ink)}>
        <div className={styles.topbarInner}>
          <span className={cx(styles.bone, styles.boneTitle)} />
        </div>
      </div>
      <div className={styles.page}>
        <div className={styles.layout}>
          <div className={cx(styles.stage, styles.ink)}>
            <div className={cx(styles.bone, styles.boneVideo)} />
          </div>
          <div className={styles.info}>
            <span className={cx(styles.bone, styles.boneLine)} style={{ width: '30%' }} />
            <span className={cx(styles.bone, styles.boneHeading)} style={{ width: '70%' }} />
            <span className={cx(styles.bone, styles.boneLine)} style={{ width: '45%' }} />
          </div>
          <div className={cx(styles.contents, styles.bone, styles.boneList)} />
        </div>
      </div>
    </div>
  );
}
