import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { parseBody, route } from '@/server/guard';
import { joinCollegeInput } from '@/server/schemas';

const asCollege = (college: { id: string; name: string; place: string; code: string } | null) =>
  college ? { _id: college.id, name: college.name, place: college.place, code: college.code } : null;

// The college the signed-in student is grouped under, if any.
export const GET = route(async (_req, { caller }) => {
  const user = await prisma.user.findUnique({ where: { id: caller!.id }, select: { college: { select: { id: true, name: true, place: true, code: true } } } });
  return { college: asCollege(user?.college ?? null) };
});

// Joins the college of a join link (switching from another one is the student's choice, asked on the page).
export const POST = route(async (req, { caller }) => {
  const { code } = await parseBody(req, joinCollegeInput);
  const college = await prisma.college.findUnique({ where: { code: code.toUpperCase() }, select: { id: true, name: true, place: true, code: true, isOpen: true } });
  if (!college) throw new ApiError(404, 'This college link isn’t valid');
  if (!college.isOpen) throw new ApiError(409, 'This college link is no longer taking students');
  // Opening the link again keeps the date they first joined.
  // (SQL's NOT skips an empty collegeId, so "in no college" is asked for on its own.)
  await prisma.user.updateMany({
    where: { id: caller!.id, OR: [{ collegeId: null }, { collegeId: { not: college.id } }] },
    data: { collegeId: college.id, collegeJoinedAt: new Date() },
  });
  return { college: asCollege(college) };
});
