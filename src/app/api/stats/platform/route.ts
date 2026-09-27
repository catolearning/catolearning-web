import type { PlatformStats } from '@/features/courses/types';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';

// Homepage social-proof numbers, computed from published courses.
export const GET = route(
  async (): Promise<PlatformStats> => {
    const where = { course: { isPublished: true } };
    const [totalStudents, totalCourses, ratings] = await Promise.all([
      prisma.enrollment.count({ where }),
      prisma.course.count({ where: { isPublished: true } }),
      prisma.courseRating.aggregate({ where, _avg: { rating: true } }),
    ]);
    return { totalStudents, totalCourses, averageRating: (ratings._avg.rating ?? 0).toFixed(1) };
  },
  { public: true }
);
