import type { CourseProgress } from '@/features/enrollments/types';
import { db, mockRequest } from '@/api/mock/db';
import { requireSession } from '@/api/mock/session';
import type { ProgressRecord } from '@/api/mock/types';

// Backend: GET /me/progress, POST /me/progress/:courseId/lessons/:lessonId.

const toProgress = ({ courseId, lessonCompleted }: ProgressRecord): CourseProgress => ({ courseId, lessonCompleted });

// The signed-in student's progress across all their courses. Courses with
// nothing watched yet simply have no entry.
export const listMyProgress = () =>
  mockRequest(() => {
    const { user } = requireSession('student');
    return db
      .all('progress')
      .filter((p) => p.studentId === user._id)
      .map(toProgress);
  });

export const markLessonComplete = (courseId: string, lessonId: string) =>
  mockRequest(() => {
    const { user } = requireSession('student');
    const existing = db.all('progress').find((p) => p.studentId === user._id && p.courseId === courseId);
    if (!existing) {
      return toProgress(db.insert('progress', { studentId: user._id, courseId, lessonCompleted: [lessonId] }));
    }
    if (!existing.lessonCompleted.includes(lessonId)) {
      db.update('progress', existing._id, { lessonCompleted: [...existing.lessonCompleted, lessonId] });
    }
    return toProgress(existing);
  });
