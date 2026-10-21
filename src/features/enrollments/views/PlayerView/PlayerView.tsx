'use client';

import { useMemo, useState } from 'react';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import { useToast } from '@/shared/ui/Toast';
import { RequireRole } from '@/features/auth';
import { CourseSyllabus, type LessonPosition, useCourse, type Course, type Lesson } from '@/features/courses';
import LessonPlayer from '@/features/enrollments/components/LessonPlayer';
import QueryState from '@/shared/ui/QueryState';
import { useMarkLessonComplete, useMyProgress } from '@/features/enrollments/queries/progress';
import styles from './PlayerView.module.css';

// First watchable lesson in the course, in module/submodule/lesson order —
// used to auto-load the player instead of leaving it on the cover image.
type PlayingLesson = Lesson & LessonPosition & { mIndex: number; sIndex: number };

const findFirstLesson = (course: Course): PlayingLesson | null => {
  for (let mIndex = 0; mIndex < course.courseContent.length; mIndex += 1) {
    const mod = course.courseContent[mIndex];
    for (let sIndex = 0; sIndex < mod.moduleContent.length; sIndex += 1) {
      const submodule = mod.moduleContent[sIndex];
      for (let i = 0; i < submodule.submoduleContent.length; i += 1) {
        const lesson = submodule.submoduleContent[i];
        if (lesson.lessonUrl) {
          return { ...lesson, module: mIndex + 1, submodule: sIndex + 1, lesson: i + 1, mIndex, sIndex };
        }
      }
    }
  }
  return null;
};

export default function PlayerView({ courseId }: { courseId: string }) {
  return (
    <RequireRole role="student">
      <PlayerLoader courseId={courseId} />
    </RequireRole>
  );
}

// Player links expire after 2 hours; refreshing hourly (and on returning to
// the tab) means the next lesson always gets a working one. The lesson
// that's playing keeps its link, so a refresh never restarts it.
const LINK_REFRESH_MS = 60 * 60 * 1000;

function PlayerLoader({ courseId }: { courseId: string }) {
  const courseQuery = useCourse(courseId, { refreshEveryMs: LINK_REFRESH_MS });
  const progressQuery = useMyProgress();

  return (
    <QueryState queries={[courseQuery, progressQuery]} spinnerSize="lg">
      {(course, progress) =>
        course ? <Player course={course} completedLessonIds={progress.find((p) => p.courseId === courseId)?.lessonCompleted ?? []} /> : notFound()
      }
    </QueryState>
  );
}

// The lesson player for an enrolled course: module accordion (each holding
// submodules of lessons), lesson player, and "mark complete", which is
// saved to the student's progress.
function Player({ course, completedLessonIds }: { course: Course; completedLessonIds: string[] }) {
  const toast = useToast();
  const markComplete = useMarkLessonComplete();

  const firstLesson = useMemo(() => findFirstLesson(course), [course]);
  const [playerData, setPlayerData] = useState<(Lesson & LessonPosition) | null>(firstLesson);

  const markLessonAsCompleted = (lessonId: string) =>
    markComplete.mutate(
      { courseId: course._id, lessonId },
      { onSuccess: () => toast.success('Progress updated'), onError: (error) => toast.error(error.message) }
    );

  return (
    <div className={styles.page}>
      <CourseSyllabus
        course={course}
        actionLabel="Watch"
        canPlay={(lesson) => Boolean(lesson.lessonUrl)}
        onPlay={(lesson, position) => setPlayerData({ ...lesson, ...position })}
        completedLessonIds={completedLessonIds}
        collapsibleSubmodules
        defaultOpen={
          firstLesson && {
            modules: { [firstLesson.mIndex]: true },
            submodules: { [`${firstLesson.mIndex}-${firstLesson.sIndex}`]: true },
          }
        }
        className={styles.syllabus}
      />

      <div className={styles.player}>
        {playerData ? (
          <LessonPlayer
            lesson={playerData}
            completed={completedLessonIds.includes(playerData.lessonId)}
            isSaving={markComplete.isPending}
            onMarkComplete={() => markLessonAsCompleted(playerData.lessonId)}
          />
        ) : (
          <Image className={styles.cover} src={course.courseThumbnail} alt="" width={1056} height={594} />
        )}
      </div>
    </div>
  );
}
