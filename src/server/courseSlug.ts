import 'server-only';
import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { slugify } from '@/shared/lib/slug';

// Course URLs are /course/<slug>. A slug follows the title while the course
// is a draft (nobody has its link yet) and stays put once it's listed, so a
// title tweak doesn't break links people shared or Google indexed. An admin
// can still set one on purpose.

const taken = async (slug: string, exceptId?: string) =>
  !!(await prisma.course.findFirst({ where: { slug, ...(exceptId && { NOT: { id: exceptId } }) }, select: { id: true } }));

/** `base`, or `base-2`, `base-3`… whichever no other course uses. */
async function freeSlug(base: string, exceptId?: string) {
  const root = base || 'course';
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? root : `${root}-${n}`;
    if (!(await taken(candidate, exceptId))) return candidate;
  }
}

interface SlugInput {
  /** What the admin typed, already slugified; undefined when left empty. */
  slug?: string;
  courseTitle: string;
}

/** The slug to save. `current` is the course as stored (absent for a new course). */
export async function courseSlug(input: SlugInput, current?: { id: string; slug: string; isPublished: boolean; isComingSoon: boolean }) {
  if (input.slug) {
    if (input.slug === current?.slug) return input.slug;
    if (await taken(input.slug, current?.id)) throw new ApiError(409, `Another course already uses the URL /course/${input.slug}`);
    return input.slug;
  }
  if (current && (current.isPublished || current.isComingSoon)) return current.slug;
  return freeSlug(slugify(input.courseTitle), current?.id);
}

/** A course by id, or by slug (course pages use slugs; older links and the player use ids). */
export const courseWhere = async (idOrSlug: string) =>
  (await prisma.course.findUnique({ where: { id: idOrSlug }, select: { id: true } })) ? { id: idOrSlug } : { slug: idOrSlug };
