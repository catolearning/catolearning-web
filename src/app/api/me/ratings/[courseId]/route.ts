import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { forgetPublicCaches } from '@/server/publicCache';
import { ratingInput } from '@/server/schemas';

type Params = { courseId: string };

// Rate (or re-rate) a course from its player. Only enrolled students may, so
// every rating comes from someone who bought it.
export const POST = route<Params>(
  async (req, { params, caller }) => {
    const studentId = caller!.id;
    const { courseId } = params;
    if (!(await prisma.enrollment.findUnique({ where: { studentId_courseId: { studentId, courseId } } }))) {
      throw new ApiError(403, 'Not enrolled in this course');
    }
    const { rating } = await parseBody(req, ratingInput);
    await prisma.courseRating.upsert({
      where: { courseId_userId: { courseId, userId: studentId } },
      create: { courseId, userId: studentId, rating },
      update: { rating },
    });
    // The course's cached rows carry its ratings; the student should see theirs at once.
    forgetPublicCaches();
    return { courseId, rating };
  },
  { roles: ['student'] }
);
