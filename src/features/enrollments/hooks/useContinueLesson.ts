'use client';

import { useAuth } from '@/features/auth';
import { hasEnded } from '@/features/courses';
import { pickContinue } from '@/features/enrollments/lib/continueLearning';
import { useMyCourses, useMyEnrollments } from '@/features/enrollments/queries/enrollments';
import { useMyProgress } from '@/features/enrollments/queries/progress';

/**
 * Where a signed-in student should pick up: the same lesson the Continue learning card offers
 * (pickContinue), as a player link. Null for anyone else, while loading, or once every course is done.
 */
export function useContinueLesson(): { href: string; courseTitle: string } | null {
  const { role } = useAuth();
  const enrollmentsQuery = useMyEnrollments();
  const coursesQuery = useMyCourses();
  const progressQuery = useMyProgress();
  if (role !== 'student' || !enrollmentsQuery.data || !coursesQuery.data || !progressQuery.data) return null;
  const enrolled = new Set(enrollmentsQuery.data.filter((e) => !hasEnded(e.expiresAt)).map((e) => e.courseId));
  const pick = pickContinue(
    coursesQuery.data.filter((c) => enrolled.has(c._id)),
    progressQuery.data,
  );
  if (!pick) return null;
  return { href: `/player/${pick.course._id}?lesson=${encodeURIComponent(pick.lesson.lessonId)}`, courseTitle: pick.course.courseTitle };
}
