import 'server-only';
import { ApiError } from '@/api/errors';
import { prisma } from './db';
import type { Caller } from './guard';

// Which educator an /api/educator/* call acts for. An educator always acts as their own profile.
// An admin may look at (GET only) any educator's panel with ?as=<educatorId>; limited admins need
// the Educators page for it (RULES in permissions.ts). Anyone else is refused.
export function educatorIdFor(caller: Caller | null, req: Request): string {
  if (caller?.role === 'educator' && caller.educatorId) return caller.educatorId;
  const as = new URL(req.url).searchParams.get('as');
  if (caller?.role === 'admin' && req.method === 'GET' && as) return as;
  throw new ApiError(403, 'Forbidden');
}

/** 404 unless the course belongs to this educator (404, so other educators' course ids aren't confirmed). */
export async function assertOwnCourse(educatorId: string, courseId: string) {
  const course = await prisma.course.findFirst({ where: { id: courseId, educatorId }, select: { id: true } });
  if (!course) throw new ApiError(404, 'Course not found');
}
