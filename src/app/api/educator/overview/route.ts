import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { avatarOf } from '@/server/serializers';
import { educatorIdFor, taughtBy } from '@/server/educatorScope';
import type { EducatorOverview } from '@/features/educator/types';
import type { Module } from '@/features/courses/types';

// The signed-in educator's own profile and courses, with counts only (no money, no student names).
// Admins can look at any educator's with ?as=<educatorId>.
export const GET = route(
  async (req, { caller }): Promise<EducatorOverview> => {
    const educatorId = educatorIdFor(caller, req);
    const educator = await prisma.educator.findUniqueOrThrow({ where: { id: educatorId } });
    // The courses they teach, as the main educator or a co-educator.
    const courses = await prisma.course.findMany({
      where: taughtBy(educatorId),
      orderBy: { createdAt: 'asc' },
      select: {
        educatorId: true,
        id: true,
        courseTitle: true,
        slug: true,
        courseThumbnail: true,
        isPublished: true,
        isComingSoon: true,
        courseContent: true,
        review: true,
        reviewNote: true,
        reviewAt: true,
        pendingEdit: true,
        ratings: { select: { rating: true } },
        _count: { select: { enrollments: true } },
      },
    });
    return {
      profile: { _id: educator.id, name: educator.name, imageUrl: avatarOf(educator.image), bio: educator.bio ?? '' },
      courses: courses.map((c) => {
        const modules = c.courseContent as unknown as Module[];
        const ratings = c.ratings.map((r) => r.rating);
        return {
          _id: c.id,
          courseTitle: c.courseTitle,
          slug: c.slug,
          courseThumbnail: c.courseThumbnail,
          isPublished: c.isPublished,
          isComingSoon: c.isComingSoon,
          lessonCount: modules.reduce((n, m) => n + m.moduleContent.reduce((k, s) => k + s.submoduleContent.length, 0), 0),
          studentCount: c._count.enrollments,
          isCoEducator: c.educatorId !== educatorId,
          rating: ratings.length ? { average: ratings.reduce((a, b) => a + b, 0) / ratings.length, count: ratings.length } : null,
          review: {
            status: (['submitted', 'returned'].includes(c.review) ? c.review : 'none') as 'none' | 'submitted' | 'returned',
            note: c.reviewNote,
            at: c.reviewAt?.toISOString() ?? null,
            hasPendingEdit: c.pendingEdit != null,
          },
        };
      }),
    };
  },
  { roles: ['educator', 'admin'] }
);
