import type { PlatformStats } from '@/features/courses/types';
import type { Module } from '@/features/courses/types';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { cachedPublic } from '@/server/publicCache';

// Platform numbers, computed from published courses (students, courses, lesson minutes, ratings).
// Nothing shows them at the moment; the home hero's stats strip was removed.
export const GET = route(
  async (): Promise<PlatformStats> => cachedPublic('platformStats', platformStats),
  { public: true }
);

async function platformStats(): Promise<PlatformStats> {
  const where = { course: { isPublished: true } };
  const [totalStudents, courses, ratings] = await Promise.all([
    prisma.enrollment.count({ where }),
    prisma.course.findMany({ where: { isPublished: true }, select: { courseContent: true } }),
    prisma.courseRating.aggregate({ where, _avg: { rating: true }, _count: true }),
  ]);
  const totalMinutes = courses
    .flatMap((c) => c.courseContent as unknown as Module[])
    .flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent))
    .reduce((total, lesson) => total + (Number(lesson.lessonDuration) || 0), 0);
  return {
    totalStudents,
    totalCourses: courses.length,
    totalMinutes,
    ratingCount: ratings._count,
    averageRating: (ratings._avg.rating ?? 0).toFixed(1),
  };
}
